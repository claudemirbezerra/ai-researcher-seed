import { describe, expect, it } from 'vitest';
import {
  retrieveSimilar,
  type CandidatoSimilar,
  type CandidatoWebSimilar,
  type FontesRetrieveSimilar,
  type RetrievedCorpusDoc,
  type RetrievedWebDoc,
} from './retrieve-similar.js';

const DOCUMENTO_VALE: RetrievedCorpusDoc = {
  ticker: 'VALE',
  companyName: 'Vale S.A.',
  setor: 'Extração Mineral',
  period: '3T25',
  periodEnd: '2025-09-30',
  sourceUrl: 'https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/ITR/DADOS/itr_cia_aberta_2025.zip',
  fetchedAt: '2026-08-07T00:00:00.000Z',
  paragraph: 'No 3T25, a Vale S.A. reportou receita líquida de R$ 56,7 bilhões.',
};

const DOCUMENTO_WEB: RetrievedWebDoc = {
  title: 'Vale revisa produção',
  query: 'Por que a receita da Vale caiu motivo da queda',
  content: 'A Vale atribuiu a queda à menor produção em Carajás.',
  sourceUrl: 'https://exemplo.com/vale-producao',
  fetchedAt: '2026-12-01T00:00:00.000Z',
};

const DOCUMENTO_WEB_EXPIRADO: RetrievedWebDoc = {
  title: 'Nota antiga',
  query: 'Vale notícia antiga',
  content: 'Texto vencido que não deve voltar no retrieve.',
  sourceUrl: 'https://exemplo.com/vale-antiga',
  fetchedAt: '2026-01-01T00:00:00.000Z',
};

function fontesFake(corpus: CandidatoSimilar[], web: CandidatoWebSimilar[]): FontesRetrieveSimilar {
  return {
    buscarCorpus: async () => corpus,
    buscarWeb: async () => web,
  };
}

describe('retrieveSimilar', () => {
  it('combina corpus e web e ordena só pela distância', async () => {
    const fontes = fontesFake(
      [{ documento: DOCUMENTO_VALE, distancia: 0.4 }],
      [
        {
          documento: DOCUMENTO_WEB,
          distancia: 0.1,
          expiresAt: '2026-12-20T00:00:00.000Z',
        },
      ],
    );

    const resultados = await retrieveSimilar(
      fontes,
      [0.1, 0.2],
      5,
      new Date('2026-12-10T00:00:00.000Z'),
    );

    expect(resultados).toEqual([DOCUMENTO_WEB, DOCUMENTO_VALE]);
  });

  it('descarta chunk web expirado mesmo que a distância seja menor', async () => {
    const fontes = fontesFake(
      [{ documento: DOCUMENTO_VALE, distancia: 0.3 }],
      [
        {
          documento: DOCUMENTO_WEB_EXPIRADO,
          distancia: 0.01,
          expiresAt: '2026-12-01T00:00:00.000Z',
        },
        {
          documento: DOCUMENTO_WEB,
          distancia: 0.2,
          expiresAt: '2026-12-20T00:00:00.000Z',
        },
      ],
    );

    const resultados = await retrieveSimilar(
      fontes,
      [0.1, 0.2],
      5,
      new Date('2026-12-10T00:00:00.000Z'),
    );

    expect(resultados).toEqual([DOCUMENTO_WEB, DOCUMENTO_VALE]);
  });

  it('respeita o k depois de misturar as duas fontes', async () => {
    const fontes = fontesFake(
      [
        { documento: DOCUMENTO_VALE, distancia: 0.2 },
        {
          documento: { ...DOCUMENTO_VALE, period: '2T25', paragraph: 'outro trimestre' },
          distancia: 0.5,
        },
      ],
      [
        {
          documento: DOCUMENTO_WEB,
          distancia: 0.1,
          expiresAt: '2026-12-20T00:00:00.000Z',
        },
      ],
    );

    const resultados = await retrieveSimilar(
      fontes,
      [0.1, 0.2],
      2,
      new Date('2026-12-10T00:00:00.000Z'),
    );

    expect(resultados).toHaveLength(2);
    expect(resultados[0]).toEqual(DOCUMENTO_WEB);
    expect(resultados[1]).toEqual(DOCUMENTO_VALE);
  });
});
