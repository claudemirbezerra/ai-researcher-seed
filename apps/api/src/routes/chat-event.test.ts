import { describe, expect, it } from 'vitest';
import { eventoDeErro, formatarEventoSse, traduzirChunk } from './chat-event.js';

describe('traduzirChunk', () => {
  it('resume documentos do retrieve, sem o parágrafo completo', () => {
    const eventos = traduzirChunk({
      retrieve: {
        documents: [
          {
            ticker: 'VALE',
            companyName: 'Vale S.A.',
            setor: 'Extração Mineral',
            period: '3T25',
            periodEnd: '2025-09-30',
            sourceUrl: 'https://dados.cvm.gov.br/itr.zip',
            fetchedAt: '2026-08-07T00:00:00.000Z',
            paragraph: 'No 3T25, a Vale S.A. reportou receita líquida de R$ 56,7 bilhões.',
          },
        ],
      },
    });

    expect(eventos).toEqual([
      {
        node: 'retrieve',
        documents: [
          {
            ticker: 'VALE',
            companyName: 'Vale S.A.',
            period: '3T25',
            periodEnd: '2025-09-30',
            sourceUrl: 'https://dados.cvm.gov.br/itr.zip',
          },
        ],
      },
    ]);
  });

  it('repassa sufficient, missingAspects e iterations do grade', () => {
    expect(
      traduzirChunk({
        grade: {
          sufficient: false,
          missingAspects: ['motivo da queda'],
          iterations: 1,
        },
      }),
    ).toEqual([
      {
        node: 'grade',
        sufficient: false,
        missingAspects: ['motivo da queda'],
        iterations: 1,
      },
    ]);
  });

  it('emite só o nome do webSearch', () => {
    expect(traduzirChunk({ webSearch: {} })).toEqual([{ node: 'webSearch' }]);
  });

  it('emite o texto final do answer', () => {
    expect(
      traduzirChunk({
        answer: { resposta: 'No 3T25, a Vale reportou receita líquida de R$ 56,7 bilhões.' },
      }),
    ).toEqual([
      {
        node: 'answer',
        resposta: 'No 3T25, a Vale reportou receita líquida de R$ 56,7 bilhões.',
      },
    ]);
  });
});

describe('eventoDeErro', () => {
  it('usa a mensagem do Error', () => {
    expect(eventoDeErro(new Error('modelo indisponível'))).toEqual({
      node: 'error',
      message: 'modelo indisponível',
    });
  });
});

describe('formatarEventoSse', () => {
  it('envolve o JSON no formato data: ...\\n\\n', () => {
    expect(formatarEventoSse({ node: 'webSearch' })).toBe('data: {"node":"webSearch"}\n\n');
  });
});
