import type { DocumentoWebNovo, InserirDocumentosWeb } from '../db/inserir-documentos-web.js';
import type { EmbeddingsClient } from '../embeddings/create-vertex-embeddings.js';
import type { SearchProvider, SearchResult } from '../search/search-provider.js';
import { dividirEmChunks } from '../web/chunk-text.js';
import { extrairTextoLegivel } from '../web/extract-readable-text.js';
import type { BuscarHtml } from '../web/fetch-html.js';

/** Quantos resultados da busca entram no enriquecimento, por query. */
export const RESULTADOS_POR_QUERY = 3;

/** Validade padrão do chunk web, em dias. */
export const TTL_DIAS_PADRAO = 7;

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/**
 * Estado mínimo que o webSearch lê. `missingAspects` vem do grade;
 * lista vazia faz a busca usar só a pergunta.
 */
export interface WebSearchState {
  question: string;
  missingAspects: string[];
}

export interface WebSearchDeps {
  searchProvider: SearchProvider;
  embeddings: EmbeddingsClient;
  buscarHtml: BuscarHtml;
  inserirDocumentosWeb: InserirDocumentosWeb;
  ttlDias?: number;
  agora?: () => Date;
}

/**
 * Uma query por aspecto faltante. Sem aspecto, a própria pergunta basta.
 */
export function montarQueries(question: string, missingAspects: string[]): string[] {
  if (missingAspects.length === 0) {
    return [question];
  }

  return missingAspects.map((aspecto) => `${question} ${aspecto}`);
}

export function calcularExpiresAt(fetchedAt: Date, ttlDias: number): Date {
  return new Date(fetchedAt.getTime() + ttlDias * MS_POR_DIA);
}

async function documentosDaPagina(
  query: string,
  resultado: SearchResult,
  html: string,
  embeddings: EmbeddingsClient,
  fetchedAt: Date,
  ttlDias: number,
): Promise<DocumentoWebNovo[]> {
  const texto = extrairTextoLegivel(html);
  const chunks = dividirEmChunks(texto);
  if (chunks.length === 0) {
    return [];
  }

  const vetores = await embeddings.embedDocuments(chunks);
  if (vetores.length !== chunks.length) {
    throw new Error(
      `Pedi ${chunks.length} embedding(s) para ${resultado.url} e recebi ${vetores.length}.`,
    );
  }

  const fetchedAtIso = fetchedAt.toISOString();
  const expiresAtIso = calcularExpiresAt(fetchedAt, ttlDias).toISOString();

  return chunks.map((content, indice) => {
    const embedding = vetores[indice];
    if (!embedding) {
      throw new Error(`Embedding ausente no chunk ${indice} de ${resultado.url}.`);
    }

    return {
      query,
      title: resultado.title,
      content,
      sourceUrl: resultado.url,
      fetchedAt: fetchedAtIso,
      expiresAt: expiresAtIso,
      embedding,
    };
  });
}

/**
 * Factory do nó `webSearch`.
 *
 * Busca, baixa HTML, extrai texto, parte em chunks, gera embedding e grava.
 * Página fora do ar ou timeout não derruba o nó: aquele resultado some e o
 * restante segue. As dependências entram por parâmetro para o teste usar fakes.
 */
export function makeWebSearchNode(deps: WebSearchDeps) {
  const ttlDias = deps.ttlDias ?? TTL_DIAS_PADRAO;
  const agora = deps.agora ?? (() => new Date());

  return async (state: WebSearchState) => {
    const queries = montarQueries(state.question, state.missingAspects);

    for (const query of queries) {
      const resultados = await deps.searchProvider.search(query);
      const primeiros = resultados.slice(0, RESULTADOS_POR_QUERY);

      for (const resultado of primeiros) {
        let html: string;
        try {
          html = await deps.buscarHtml(resultado.url);
        } catch {
          // Página fora do ar ou timeout: ignora este resultado e segue.
          continue;
        }

        const fetchedAt = agora();
        const documentos = await documentosDaPagina(
          query,
          resultado,
          html,
          deps.embeddings,
          fetchedAt,
          ttlDias,
        );
        await deps.inserirDocumentosWeb(documentos);
      }
    }

    return {};
  };
}
