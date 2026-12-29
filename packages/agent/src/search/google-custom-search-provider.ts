import { z } from 'zod';
import type { SearchProvider, SearchResult } from './search-provider.js';

const GOOGLE_CUSTOM_SEARCH_URL = 'https://www.googleapis.com/customsearch/v1';

/**
 * Recorte da resposta do Custom Search que o mapeamento usa.
 * `items` falta quando a busca não encontra página nenhuma.
 */
const googleCustomSearchResponseSchema = z.object({
  items: z
    .array(
      z.object({
        title: z.string(),
        snippet: z.string(),
        link: z.string(),
      }),
    )
    .optional(),
});

function mapearItems(
  items: Array<{ title: string; snippet: string; link: string }>,
): SearchResult[] {
  return items.map((item) => ({
    title: item.title,
    snippet: item.snippet,
    url: item.link,
  }));
}

/**
 * Busca web via Google Custom Search. Usa `fetch` nativo, sem SDK.
 * `key`, `cx` e `q` vão como query params do GET.
 */
export function makeGoogleCustomSearchProvider(apiKey: string, cx: string): SearchProvider {
  return {
    async search(query: string): Promise<SearchResult[]> {
      const url = new URL(GOOGLE_CUSTOM_SEARCH_URL);
      url.searchParams.set('key', apiKey);
      url.searchParams.set('cx', cx);
      url.searchParams.set('q', query);

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Google Custom Search respondeu ${response.status} ao buscar "${query}".`);
      }

      const corpo: unknown = await response.json();
      const parsed = googleCustomSearchResponseSchema.parse(corpo);
      return mapearItems(parsed.items ?? []);
    },
  };
}
