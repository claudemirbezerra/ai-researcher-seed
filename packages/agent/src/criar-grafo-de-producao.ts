import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { criarFontesRetrieveSimilar, retrieveSimilar } from './db/retrieve-similar.js';
import { inserirDocumentosWeb } from './db/inserir-documentos-web.js';
import { createVertexEmbeddings } from './embeddings/create-vertex-embeddings.js';
import { buildGraph } from './graph.js';
import { createVertexChatModel } from './llm/create-vertex-chat-model.js';
import { criarSearchProvider } from './search/index.js';
import { buscarHtml } from './web/fetch-html.js';

/**
 * Monta o grafo com as dependências reais: Postgres, Vertex e o provedor de busca.
 *
 * A API chama isto na primeira pergunta, não no boot: `/health` continua de pé
 * mesmo quando faltar variável de modelo ou de busca.
 */
export function criarGrafoDeProducao() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL não definida.');
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool);
  const embeddings = createVertexEmbeddings();
  const fontes = criarFontesRetrieveSimilar(db);

  return buildGraph({
    embeddings,
    buscar: (embedding, k) => retrieveSimilar(fontes, embedding, k),
    llm: createVertexChatModel('MODEL_GRADE'),
    llmAnswer: createVertexChatModel('MODEL_ANSWER'),
    searchProvider: criarSearchProvider(),
    buscarHtml,
    inserirDocumentoWeb: (documentos) => inserirDocumentosWeb(db, documentos),
  });
}
