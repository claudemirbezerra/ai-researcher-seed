import { AIMessage } from '@langchain/core/messages';
import { fakeModel } from '@langchain/core/testing';
import { describe, expect, it } from 'vitest';
import type { RetrievedDoc } from './db/retrieve-similar.js';
import type { EmbeddingsClient } from './embeddings/create-vertex-embeddings.js';
import { buildGraph, MAX_ITERATIONS, type GraphDeps } from './graph.js';
import type { SearchProvider } from './search/search-provider.js';

const DOCUMENTO_VALE: RetrievedDoc = {
  ticker: 'VALE',
  companyName: 'Vale S.A.',
  setor: 'Extração Mineral',
  period: '3T25',
  periodEnd: '2025-09-30',
  sourceUrl: 'https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/ITR/DADOS/itr_cia_aberta_2025.zip',
  fetchedAt: '2026-08-07T00:00:00.000Z',
  paragraph: 'No 3T25, a Vale S.A. reportou receita líquida de R$ 56,7 bilhões.',
};

function embeddingsFake(): EmbeddingsClient {
  return {
    embedQuery: async () => [0.1, 0.2, 0.3],
    embedDocuments: async (textos) => textos.map(() => [0.1, 0.2, 0.3]),
  };
}

function searchProviderFake(): SearchProvider {
  return {
    search: async () => [
      {
        title: 'Vale revisa produção',
        snippet: 'A produção caiu.',
        url: 'https://exemplo.com/vale',
      },
    ],
  };
}

function llmAnswerFake(): GraphDeps['llmAnswer'] {
  return fakeModel().respond(
    new AIMessage('No 3T25, a Vale reportou receita líquida de R$ 56,7 bilhões.'),
  );
}

function depsFake(llm: GraphDeps['llm']): GraphDeps {
  return {
    embeddings: embeddingsFake(),
    buscar: async () => [DOCUMENTO_VALE],
    llm,
    llmAnswer: llmAnswerFake(),
    searchProvider: searchProviderFake(),
    buscarHtml: async () =>
      '<html><body><p>A Vale reduziu a produção em Carajás.</p></body></html>',
    inserirDocumentoWeb: async () => undefined,
  };
}

async function nosVisitados(
  app: ReturnType<typeof buildGraph>,
  question: string,
): Promise<string[]> {
  const nos: string[] = [];
  const stream = await app.stream({ question }, { streamMode: 'updates' });

  for await (const chunk of stream) {
    nos.push(...Object.keys(chunk));
  }

  return nos;
}

describe('buildGraph', () => {
  it('encerra em retrieve → grade → answer quando o contexto já é suficiente', async () => {
    const llm = fakeModel().structuredResponse({
      sufficient: true,
      missingAspects: [],
    });
    const app = buildGraph(depsFake(llm));

    const nos = await nosVisitados(app, 'Qual foi a receita líquida da Vale no 3T25?');

    expect(nos).toEqual(['retrieve', 'grade', 'answer']);
  });

  it('faz o loop retrieve → grade → webSearch → retrieve → grade → answer quando insuficiente', async () => {
    const llm = fakeModel().structuredResponse({
      sufficient: false,
      missingAspects: ['motivo da queda de receita'],
    });
    const app = buildGraph(depsFake(llm));

    const nos = await nosVisitados(app, 'Por que a receita da Vale caiu?');

    expect(nos).toEqual(['retrieve', 'grade', 'webSearch', 'retrieve', 'grade', 'answer']);
  });

  it('corta o loop em MAX_ITERATIONS passagens pelo grade, mesmo com LLM sempre insuficiente', async () => {
    const llm = fakeModel().structuredResponse({
      sufficient: false,
      missingAspects: ['notícia recente'],
    });
    const app = buildGraph(depsFake(llm));

    const nos = await nosVisitados(app, 'Por que a receita da Vale caiu?');
    const passagensNoGrade = nos.filter((no) => no === 'grade').length;

    expect(passagensNoGrade).toBe(MAX_ITERATIONS);
    expect(nos).toEqual(['retrieve', 'grade', 'webSearch', 'retrieve', 'grade', 'answer']);
  });
});
