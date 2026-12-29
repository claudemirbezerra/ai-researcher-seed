import { VertexAIEmbeddings } from '@langchain/google-vertexai';

/** Dimensão gravada em `documentos.embedding`. Precisa bater com o schema Drizzle. */
export const EMBEDDING_DIMENSIONS = 768;

/**
 * Cliente mínimo que o seed e o retrieve usam para gerar vetores.
 * O modo DEMO da aula futura troca a implementação sem mudar quem chama.
 *
 * `embedQuery` existe porque a pergunta e o parágrafo podem, no provedor,
 * seguir estratégias diferentes. No cliente Vertex atual os dois caminhos
 * coincidem; o retrieve mesmo assim chama `embedQuery`, que é o papel da pergunta.
 */
export interface EmbeddingsClient {
  embedDocuments(textos: string[]): Promise<number[][]>;
  embedQuery(pergunta: string): Promise<number[]>;
}

/**
 * Cliente real da Vertex AI. O nome do modelo vem de `MODEL_EMBEDDING` —
 * nunca hardcoded — e o recorte de 768 dimensões é o que o índice espera.
 */
export function createVertexEmbeddings(): EmbeddingsClient {
  const model = process.env.MODEL_EMBEDDING;
  if (!model) {
    throw new Error('MODEL_EMBEDDING não definida. Ex.: gemini-embedding-001');
  }

  return new VertexAIEmbeddings({
    model,
    dimensions: EMBEDDING_DIMENSIONS,
    location: process.env.GOOGLE_CLOUD_LOCATION,
  });
}
