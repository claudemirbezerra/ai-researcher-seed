import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import type { Empresa } from './types.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EMPRESAS_CSV = path.join(HERE, '../data/empresas.csv');

export function lerEmpresas(csvPath: string = EMPRESAS_CSV): Empresa[] {
  const conteudo = readFileSync(csvPath, 'utf-8');
  // Aceita LF e CRLF: no Windows o checkout costuma gravar `\r\n`, e um split só em
  // `\n` deixa `\r` no último cabeçalho (`setor\r`), o que apaga o campo no JSON.
  const [linhaHeader, ...linhas] = conteudo.trim().split(/\r?\n/);
  const header = linhaHeader.split(',').map((chave) => chave.trim());

  return linhas
    .filter((linha) => linha.trim().length > 0)
    .map((linha) => {
      const campos = linha.split(',').map((campo) => campo.trim());
      const registro = Object.fromEntries(header.map((chave, i) => [chave, campos[i]]));
      return {
        ticker: registro.ticker,
        razaoSocial: registro.razao_social,
        cdCvm: registro.cd_cvm.padStart(6, '0'),
        setor: registro.setor,
      };
    });
}
