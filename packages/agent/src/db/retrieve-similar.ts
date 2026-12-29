import { cosineDistance, gt } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { documentos, documentosWeb } from '../schema.js';

/** Quantos parágrafos o retrieve devolve quando ninguém pede outro k. */
export const TOP_K_PADRAO = 5;

/**
 * Documento do corpus CVM: o parágrafo e os metadados que a citação exige.
 * O embedding fica de fora — o grafo raciocina sobre o texto, não sobre o vetor.
 */
export interface RetrievedCorpusDoc {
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
 * Chunk vindo da busca web. Não tem ticker nem trimestre: a citação usa
 * o título da página, a URL e a data em que o HTML foi baixado.
 */
export interface RetrievedWebDoc {
  title: string;
  query: string;
  content: string;
  sourceUrl: string;
  fetchedAt: string;
}

export type RetrievedDoc = RetrievedCorpusDoc | RetrievedWebDoc;

export function ehDocumentoCorpus(documento: RetrievedDoc): documento is RetrievedCorpusDoc {
  return 'ticker' in documento;
}

/** Candidato ainda com a distância, para o merge entre as duas tabelas. */
export interface CandidatoSimilar {
  documento: RetrievedDoc;
  distancia: number;
}

export interface CandidatoWebSimilar extends CandidatoSimilar {
  documento: RetrievedWebDoc;
  expiresAt: string;
}

/**
 * Fontes da busca por similaridade. Em produção vêm do Postgres;
 * no teste são fakes, sem banco.
 */
export interface FontesRetrieveSimilar {
  buscarCorpus(embedding: number[], k: number): Promise<CandidatoSimilar[]>;
  buscarWeb(embedding: number[], k: number): Promise<CandidatoWebSimilar[]>;
}

export function documentoWebAindaVale(expiresAt: string, agora: Date): boolean {
  return new Date(expiresAt).getTime() > agora.getTime();
}

/**
 * Junta corpus e web e ranqueia só pela distância.
 * Distância menor = mais parecido, então a ordem crescente já é o ranking.
 */
export function combinarPorDistancia(candidatos: CandidatoSimilar[], k: number): RetrievedDoc[] {
  return [...candidatos]
    .sort((a, b) => a.distancia - b.distancia)
    .slice(0, k)
    .map((candidato) => candidato.documento);
}

/**
 * Liga as duas tabelas ao Postgres.
 *
 * `cosineDistance` é o operador `<=>` do pgvector. Cada fonte devolve no máximo
 * k candidatos; o merge escolhe os k mais próximos no conjunto. A web já sai
 * filtrada por `expires_at`, e o retrieve ainda descarta expirado se a fonte
 * de teste mandar um.
 */
export function criarFontesRetrieveSimilar(
  db: NodePgDatabase,
  agora: Date = new Date(),
): FontesRetrieveSimilar {
  return {
    async buscarCorpus(embedding, k) {
      const distancia = cosineDistance(documentos.embedding, embedding);
      const linhas = await db
        .select({
          ticker: documentos.ticker,
          companyName: documentos.companyName,
          setor: documentos.setor,
          period: documentos.period,
          periodEnd: documentos.periodEnd,
          sourceUrl: documentos.sourceUrl,
          fetchedAt: documentos.fetchedAt,
          paragraph: documentos.paragraph,
          distancia,
        })
        .from(documentos)
        .orderBy(distancia)
        .limit(k);

      return linhas.map((linha) => ({
        distancia: Number(linha.distancia),
        documento: {
          ticker: linha.ticker,
          companyName: linha.companyName,
          setor: linha.setor,
          period: linha.period,
          periodEnd: linha.periodEnd,
          sourceUrl: linha.sourceUrl,
          fetchedAt: linha.fetchedAt,
          paragraph: linha.paragraph,
        },
      }));
    },

    async buscarWeb(embedding, k) {
      const distancia = cosineDistance(documentosWeb.embedding, embedding);
      const linhas = await db
        .select({
          title: documentosWeb.title,
          query: documentosWeb.query,
          content: documentosWeb.content,
          sourceUrl: documentosWeb.sourceUrl,
          fetchedAt: documentosWeb.fetchedAt,
          expiresAt: documentosWeb.expiresAt,
          distancia,
        })
        .from(documentosWeb)
        .where(gt(documentosWeb.expiresAt, agora.toISOString()))
        .orderBy(distancia)
        .limit(k);

      return linhas.map((linha) => ({
        distancia: Number(linha.distancia),
        expiresAt: linha.expiresAt,
        documento: {
          title: linha.title,
          query: linha.query,
          content: linha.content,
          sourceUrl: linha.sourceUrl,
          fetchedAt: linha.fetchedAt,
        },
      }));
    },
  };
}

/**
 * Busca os k documentos mais próximos do embedding da pergunta,
 * misturando o corpus CVM e os chunks web ainda válidos.
 */
export async function retrieveSimilar(
  fontes: FontesRetrieveSimilar,
  embedding: number[],
  k: number = TOP_K_PADRAO,
  agora: Date = new Date(),
): Promise<RetrievedDoc[]> {
  const [corpus, web] = await Promise.all([
    fontes.buscarCorpus(embedding, k),
    fontes.buscarWeb(embedding, k),
  ]);

  const webValidos = web.filter((candidato) => documentoWebAindaVale(candidato.expiresAt, agora));
  return combinarPorDistancia([...corpus, ...webValidos], k);
}
