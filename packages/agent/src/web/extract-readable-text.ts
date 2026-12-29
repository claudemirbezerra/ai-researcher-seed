/**
 * Tira o HTML e devolve só o texto que uma pessoa leria.
 *
 * Não é um parser de DOM: remove script/style, troca tag por espaço e
 * decodifica as entidades mais comuns. Serve para indexar o miolo da página,
 * não para reproduzir o layout.
 */
export function extrairTextoLegivel(html: string): string {
  const semBlocosInuteis = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ');

  const semTags = semBlocosInuteis.replace(/<[^>]+>/g, ' ');
  return decodificarEntidades(semTags).replace(/\s+/g, ' ').trim();
}

function decodificarEntidades(texto: string): string {
  return texto
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}
