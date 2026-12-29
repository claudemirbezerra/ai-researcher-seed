import { z } from 'zod';
import type { SearchProvider, SearchResult } from './search-provider.js';

const SERPER_SEARCH_URL = 'https://google.serper.dev/search';

/**
 * Recorte da resposta do Serper que o mapeamento usa.
 * `organic` pode faltar quando a busca não devolve resultado orgânico.
 */
const serperResponseSchema = z.object({
  organic: z
    .array(
      z.object({
        title: z.string(),
        snippet: z.string(),
        link: z.string(),
      }),
    )
    .optional(),
});

function mapearOrganicos(
  organic: Array<{ title: string; snippet: string; link: string }>,
): SearchResult[] {
  return organic.map((item) => ({
    title: item.title,
    snippet: item.snippet,
    url: item.link,
  }));
}

/**
 * Busca web via Serper. Usa `fetch` nativo, sem SDK.
 * A chave vai no header `X-API-KEY`; a query vai no corpo `{ q }`.
 */
export function makeSerperProvider(apiKey: string): SearchProvider {
  return {
    async search(query: string): Promise<SearchResult[]> {
      const response = await fetch(SERPER_SEARCH_URL, {
        method: 'POST',
        headers: {
          'X-API-KEY': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ q: query }),
      });

      if (!response.ok) {
        throw new Error(`Serper respondeu ${response.status} ao buscar "${query}".`);
      }

      const corpo: unknown = await response.json();
      const parsed = serperResponseSchema.parse(corpo);
      return mapearOrganicos(parsed.organic ?? []);
    },
  };
}
