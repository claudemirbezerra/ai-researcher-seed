import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { END, ReducedValue, START, StateGraph, StateSchema } from '@langchain/langgraph';
import { z } from 'zod';
import type { InserirDocumentosWeb } from './db/inserir-documentos-web.js';
import type { EmbeddingsClient } from './embeddings/create-vertex-embeddings.js';
import { makeAnswerNode } from './nodes/answer.js';
import { makeGradeNode } from './nodes/grade.js';
import { makeRetrieveNode, type SearchDocuments } from './nodes/retrieve.js';
import { makeWebSearchNode } from './nodes/web-search.js';
import type { SearchProvider } from './search/search-provider.js';
import type { BuscarHtml } from './web/fetch-html.js';

/** Quantas vezes o `grade` pode rodar antes do grafo desistir do loop. */
export const MAX_ITERATIONS = 2;

const retrievedCorpusDocSchema = z.object({
  ticker: z.string(),
  companyName: z.string(),
  setor: z.string(),
  period: z.string(),
  periodEnd: z.string(),
  sourceUrl: z.string(),
  fetchedAt: z.string(),
  paragraph: z.string(),
});

const retrievedWebDocSchema = z.object({
  title: z.string(),
  query: z.string(),
  content: z.string(),
  sourceUrl: z.string(),
  fetchedAt: z.string(),
});

const retrievedDocSchema = z.union([retrievedCorpusDocSchema, retrievedWebDocSchema]);

/**
 * Estado compartilhado do grafo.
 *
 * A skill do repositório ainda mostra `Annotation.Root`; o LangGraph.js atual
 * recomenda `StateSchema`. O reducer de `iterations` continua o mesmo: cada
 * passagem pelo `grade` devolve 1, e o estado soma.
 */
export const ResearchState = new StateSchema({
  question: z.string(),
  documents: z.array(retrievedDocSchema).default(() => []),
  sufficient: z.boolean().default(false),
  missingAspects: z.array(z.string()).default(() => []),
  iterations: new ReducedValue(z.number().default(0), {
    reducer: (atual, incremento) => atual + incremento,
  }),
  // O nome do nó é `answer`; LangGraph não aceita canal com o mesmo nome do nó.
  resposta: z.string().default(''),
});

export type ResearchStateType = typeof ResearchState.State;

/**
 * Dependências dos nós, já em função. O grafo não recebe cliente de banco:
 * `buscar` e `inserirDocumentoWeb` escondem o Postgres, e o teste passa fake.
 */
export interface GraphDeps {
  embeddings: EmbeddingsClient;
  buscar: SearchDocuments;
  llm: BaseChatModel;
  llmAnswer: BaseChatModel;
  searchProvider: SearchProvider;
  buscarHtml: BuscarHtml;
  inserirDocumentoWeb: InserirDocumentosWeb;
}

/**
 * Aresta depois do `grade`. O nó só classifica; quem decide a rota é daqui.
 *
 * Suficiente segue para o answer. Insuficiente com o teto de iterações também
 * segue para o answer — o contexto fica parcial, mas o loop não é infinito.
 * Senão, busca na web.
 */
export function decidirDepoisDoGrade(state: {
  sufficient: boolean;
  iterations: number;
}): 'answer' | 'webSearch' {
  if (state.sufficient) {
    return 'answer';
  }

  if (state.iterations >= MAX_ITERATIONS) {
    return 'answer';
  }

  return 'webSearch';
}

/**
 * Monta o Corrective RAG: retrieve → grade → (webSearch → retrieve)* → answer.
 *
 * `llm` classifica no grade; `llmAnswer` redige a resposta. Os dois papéis
 * usam modelos diferentes, cada um vindo da própria variável de ambiente.
 */
export function buildGraph(deps: GraphDeps) {
  const retrieve = makeRetrieveNode(deps.embeddings, deps.buscar);
  const grade = makeGradeNode(deps.llm);
  const webSearch = makeWebSearchNode({
    searchProvider: deps.searchProvider,
    embeddings: deps.embeddings,
    buscarHtml: deps.buscarHtml,
    inserirDocumentosWeb: deps.inserirDocumentoWeb,
  });
  const answer = makeAnswerNode(deps.llmAnswer);

  return new StateGraph(ResearchState)
    .addNode('retrieve', retrieve)
    .addNode('grade', grade)
    .addNode('webSearch', webSearch)
    .addNode('answer', answer)
    .addEdge(START, 'retrieve')
    .addEdge('retrieve', 'grade')
    .addConditionalEdges('grade', decidirDepoisDoGrade)
    .addEdge('webSearch', 'retrieve')
    .addEdge('answer', END)
    .compile();
}
