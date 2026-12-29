/**
 * Resultado mínimo que o grafo consome depois da busca web.
 * `url` é o endereço da página, independente de o provedor chamar o campo de `link`.
 */
export interface SearchResult {
  title: string;
  snippet: string;
  url: string;
}

/**
 * Contrato único da busca web. O nó `webSearch` depende desta interface,
 * não do Serper nem do Google Custom Search — a troca é variável de ambiente.
 */
export interface SearchProvider {
  search(query: string): Promise<SearchResult[]>;
}
