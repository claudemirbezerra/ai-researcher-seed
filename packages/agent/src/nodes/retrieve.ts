import { TOP_K_PADRAO, type RetrievedDoc } from '../db/retrieve-similar.js';
import type { EmbeddingsClient } from '../embeddings/create-vertex-embeddings.js';

/**
 * Estado mínimo que o retrieve lê. O grafo completo ainda não existe;
 * quando nascer, este recorte continua válido — o nó só precisa da pergunta.
 */
export interface RetrieveState {
  question: string;
}

/**
 * Função de busca injetada no nó. Em produção é `retrieveSimilar` ligada ao
 * Postgres (corpus CVM + `documentos_web` ainda válidos); no teste é um fake.
 */
export type SearchDocuments = (embedding: number[], k: number) => Promise<RetrievedDoc[]>;

/**
 * Factory do nó `retrieve`.
 *
 * O nó não importa cliente global de embeddings nem de banco: recebe os dois
 * por parâmetro. É isso que permite testar com fake, sem Vertex e sem Postgres.
 */
export function makeRetrieveNode(
  embeddings: EmbeddingsClient,
  search: SearchDocuments,
  k: number = TOP_K_PADRAO,
) {
  return async (state: RetrieveState) => {
    const embedding = await embeddings.embedQuery(state.question);
    const documents = await search(embedding, k);
    return { documents };
  };
}
