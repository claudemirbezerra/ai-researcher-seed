import { makeGoogleCustomSearchProvider } from './google-custom-search-provider.js';
import { makeSerperProvider } from './serper-provider.js';
import type { SearchProvider } from './search-provider.js';

export type { SearchProvider, SearchResult } from './search-provider.js';
export { makeGoogleCustomSearchProvider } from './google-custom-search-provider.js';
export { makeSerperProvider } from './serper-provider.js';

function exigirVariavel(nome: string): string {
  const valor = process.env[nome];
  if (!valor) {
    throw new Error(`${nome} não definida.`);
  }
  return valor;
}

/**
 * Monta o provedor de busca a partir do ambiente.
 *
 * `SEARCH_PROVIDER` escolhe a implementação (`serper` por padrão, ou `google`).
 * A chave — e o `cx`, no caso do Google — precisa existir; senão a fábrica
 * falha cedo, com o nome da variável que falta.
 */
export function criarSearchProvider(): SearchProvider {
  const nome = process.env.SEARCH_PROVIDER ?? 'serper';

  if (nome === 'serper') {
    return makeSerperProvider(exigirVariavel('SERPER_API_KEY'));
  }

  if (nome === 'google') {
    const apiKey = exigirVariavel('GOOGLE_CUSTOM_SEARCH_API_KEY');
    const cx = exigirVariavel('GOOGLE_CUSTOM_SEARCH_CX');
    return makeGoogleCustomSearchProvider(apiKey, cx);
  }

  throw new Error(`SEARCH_PROVIDER desconhecido: "${nome}". Use serper ou google.`);
}
