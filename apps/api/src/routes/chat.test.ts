import { describe, expect, it } from 'vitest';
import { build } from '../app.js';
import type { GraphLike } from './chat.js';

function grafoFake(chunks: unknown[]): GraphLike {
  return {
    async stream() {
      return {
        async *[Symbol.asyncIterator]() {
          for (const chunk of chunks) {
            yield chunk;
          }
        },
      };
    },
  };
}

function grafoQueFalhaNoMeio(): GraphLike {
  return {
    async stream() {
      return {
        async *[Symbol.asyncIterator]() {
          yield {
            retrieve: {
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
          };
          throw new Error('Vertex indisponível');
        },
      };
    },
  };
}

function lerEventos(payload: string): unknown[] {
  return payload
    .split('\n\n')
    .filter((bloco) => bloco.startsWith('data: '))
    .map((bloco) => JSON.parse(bloco.slice('data: '.length)));
}

describe('POST /api/chat', () => {
  it('transmite um evento SSE por nó concluído, com os headers de streaming', async () => {
    const app = build({
      checkDatabase: async () => true,
      graph: grafoFake([
        {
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
        },
        {
          grade: { sufficient: true, missingAspects: [], iterations: 1 },
        },
        {
          answer: {
            resposta: 'No 3T25, a Vale reportou receita líquida de R$ 56,7 bilhões.',
          },
        },
      ]),
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/chat',
      payload: { question: 'Qual foi a receita líquida da Vale no 3T25?' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('text/event-stream');
    expect(response.headers['cache-control']).toBe('no-cache, no-transform');
    expect(response.headers['connection']).toBe('keep-alive');
    expect(lerEventos(response.payload)).toEqual([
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
      {
        node: 'grade',
        sufficient: true,
        missingAspects: [],
        iterations: 1,
      },
      {
        node: 'answer',
        resposta: 'No 3T25, a Vale reportou receita líquida de R$ 56,7 bilhões.',
      },
    ]);
  });

  it('acumula iterations do grade a cada passagem pelo nó', async () => {
    const app = build({
      checkDatabase: async () => true,
      graph: grafoFake([
        { grade: { sufficient: false, missingAspects: ['motivo'], iterations: 1 } },
        { webSearch: {} },
        { grade: { sufficient: false, missingAspects: ['motivo'], iterations: 1 } },
      ]),
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/chat',
      payload: { question: 'Por que a receita da Vale caiu?' },
    });

    expect(lerEventos(response.payload)).toEqual([
      {
        node: 'grade',
        sufficient: false,
        missingAspects: ['motivo'],
        iterations: 1,
      },
      { node: 'webSearch' },
      {
        node: 'grade',
        sufficient: false,
        missingAspects: ['motivo'],
        iterations: 2,
      },
    ]);
  });

  it('emite o webSearch só com o nome do nó', async () => {
    const app = build({
      checkDatabase: async () => true,
      graph: grafoFake([{ webSearch: {} }]),
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/chat',
      payload: { question: 'Por que a receita da Vale caiu?' },
    });

    expect(lerEventos(response.payload)).toEqual([{ node: 'webSearch' }]);
  });

  it('recusa corpo inválido sem abrir o stream', async () => {
    const app = build({
      checkDatabase: async () => true,
      graph: grafoFake([]),
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/chat',
      payload: { question: '' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain('application/json');
  });

  it('escreve evento SSE de erro e encerra quando o grafo falha no meio do stream', async () => {
    const app = build({
      checkDatabase: async () => true,
      graph: grafoQueFalhaNoMeio(),
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/chat',
      payload: { question: 'Qual foi a receita da Vale?' },
    });

    expect(response.statusCode).toBe(200);
    expect(lerEventos(response.payload)).toEqual([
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
      { node: 'error', message: 'Vertex indisponível' },
    ]);
  });
});
