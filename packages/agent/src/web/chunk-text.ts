/** Tamanho alvo de cada chunk, em caracteres. */
export const TAMANHO_CHUNK = 1000;

/** Quantos caracteres o chunk seguinte repete do anterior, para não cortar frase no meio. */
export const SOBREPOSICAO_CHUNK = 100;

/**
 * Divide o texto em pedaços de ~1000 caracteres com sobreposição de 100.
 *
 * O passo é `tamanho - sobreposição`: o segundo chunk começa 100 caracteres
 * antes do fim do primeiro. Texto menor que o tamanho vira um único chunk.
 */
export function dividirEmChunks(
  texto: string,
  tamanho: number = TAMANHO_CHUNK,
  sobreposicao: number = SOBREPOSICAO_CHUNK,
): string[] {
  if (texto.length === 0) {
    return [];
  }

  if (texto.length <= tamanho) {
    return [texto];
  }

  const passo = tamanho - sobreposicao;
  const chunks: string[] = [];

  for (let inicio = 0; inicio < texto.length; inicio += passo) {
    chunks.push(texto.slice(inicio, inicio + tamanho));
    if (inicio + tamanho >= texto.length) {
      break;
    }
  }

  return chunks;
}
