import { cosineDistance } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { documentos } from '../schema.js';

/** Quantos parágrafos o retrieve devolve quando ninguém pede outro k. */
export const TOP_K_PADRAO = 5;

/**
 * Documento recuperado: o parágrafo e os metadados que a citação exige.
 * O embedding fica de fora — o grafo raciocina sobre o texto, não sobre o vetor.
 */
export interface RetrievedDoc {
  ticker: string;
  companyName: string;
  setor: string;
  period: string;
  periodEnd: string;
  sourceUrl: string;
  fetchedAt: string;
  paragraph: string;
}

/**
 * Busca os k parágrafos mais próximos do embedding da pergunta.
 *
 * `cosineDistance` é o operador `<=>` do pgvector. Distância menor = mais
 * parecido, então o `orderBy` crescente já ranqueia do mais relevante ao menos.
 * O índice HNSW da tabela usa `vector_cosine_ops`, a mesma métrica.
 */
export async function retrieveSimilar(
  db: NodePgDatabase,
  embedding: number[],
  k: number = TOP_K_PADRAO,
): Promise<RetrievedDoc[]> {
  return db
    .select({
      ticker: documentos.ticker,
      companyName: documentos.companyName,
      setor: documentos.setor,
      period: documentos.period,
      periodEnd: documentos.periodEnd,
      sourceUrl: documentos.sourceUrl,
      fetchedAt: documentos.fetchedAt,
      paragraph: documentos.paragraph,
    })
    .from(documentos)
    .orderBy(cosineDistance(documentos.embedding, embedding))
    .limit(k);
}
