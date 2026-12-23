import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { lerEmpresas } from './empresas.js';

describe('lerEmpresas', () => {
  it('lê as 20 empresas do CSV versionado, com setor preenchido', () => {
    const empresas = lerEmpresas();

    expect(empresas).toHaveLength(20);
    expect(empresas.every((empresa) => empresa.setor.length > 0)).toBe(true);
    expect(empresas.find((empresa) => empresa.ticker === 'PETR')).toMatchObject({
      razaoSocial: 'Petróleo Brasileiro S.A. - Petrobras',
      cdCvm: '009512',
      setor: 'Petróleo e Gás',
    });
  });

  it('lê setor mesmo quando o CSV usa quebra de linha CRLF', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'empresas-csv-'));
    const csvPath = path.join(dir, 'empresas.csv');
    writeFileSync(
      csvPath,
      'ticker,razao_social,cd_cvm,setor\r\nVALE,Vale S.A.,4170,Extração Mineral\r\n',
    );

    const [empresa] = lerEmpresas(csvPath);

    expect(empresa).toEqual({
      ticker: 'VALE',
      razaoSocial: 'Vale S.A.',
      cdCvm: '004170',
      setor: 'Extração Mineral',
    });
  });
});
