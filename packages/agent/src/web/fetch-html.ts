/** Tempo máximo para baixar o HTML de um resultado. Página lenta não segura o nó. */
export const TIMEOUT_HTML_MS = 10_000;

export type BuscarHtml = (url: string) => Promise<string>;

/**
 * Baixa o HTML com `fetch` nativo e timeout de 10s.
 *
 * Resposta fora de 2xx vira erro: quem chama decide ignorar aquele resultado.
 */
export async function buscarHtml(url: string): Promise<string> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_HTML_MS),
  });

  if (!response.ok) {
    throw new Error(`A página ${url} respondeu ${response.status}.`);
  }

  return response.text();
}
