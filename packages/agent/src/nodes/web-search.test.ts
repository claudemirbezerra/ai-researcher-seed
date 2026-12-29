import { describe, expect, it } from 'vitest';
import type { DocumentoWebNovo } from '../db/inserir-documentos-web.js';
import type { EmbeddingsClient } from '../embeddings/create-vertex-embeddings.js';
import type { SearchProvider, SearchResult } from '../search/search-provider.js';
import { makeWebSearchNode, montarQueries } from './web-search.js';

const HTML_VALE =
  '<html><body><h1>Vale</h1><p>A produção em Carajás caiu no trimestre.</p></body></html>';

function embeddingsFake(): EmbeddingsClient {
  return {
    embedQuery: async () => {
      throw new Error('webSearch deve chamar embedDocuments, não embedQuery');
    },
    embedDocuments: async (textos) => textos.map((_, indice) => [indice, 0.5, 0.25]),
  };
}

function resultado(url: string, title: string): SearchResult {
  return { title, snippet: 'trecho', url };
}

describe('montarQueries', () => {
  it('usa só a pergunta quando não há aspecto faltante', () => {
    expect(montarQueries('Qual o lucro da Vale?', [])).toEqual(['Qual o lucro da Vale?']);
  });

  it('monta uma query por aspecto, com a pergunta na frente', () => {
    expect(
      montarQueries('Por que a receita da Vale caiu?', ['motivo da queda', 'produção em Carajás']),
    ).toEqual([
      'Por que a receita da Vale caiu? motivo da queda',
      'Por que a receita da Vale caiu? produção em Carajás',
    ]);
  });
});

describe('makeWebSearchNode', () => {
  it('busca, extrai, parte em chunks, gera embedding e grava com TTL de 7 dias', async () => {
    const queries: string[] = [];
    const inseridos: DocumentoWebNovo[] = [];
    const agora = new Date('2026-12-10T12:00:00.000Z');

    const searchProvider: SearchProvider = {
      search: async (query) => {
        queries.push(query);
        return [resultado('https://exemplo.com/vale', 'Vale revisa produção')];
      },
    };

    const webSearch = makeWebSearchNode({
      searchProvider,
      embeddings: embeddingsFake(),
      buscarHtml: async () => HTML_VALE,
      inserirDocumentosWeb: async (documentos) => {
        inseridos.push(...documentos);
      },
      agora: () => agora,
    });

    await webSearch({
      question: 'Por que a receita da Vale caiu?',
      missingAspects: ['motivo da queda'],
    });

    expect(queries).toEqual(['Por que a receita da Vale caiu? motivo da queda']);
    expect(inseridos).toHaveLength(1);
    expect(inseridos[0]).toMatchObject({
      query: 'Por que a receita da Vale caiu? motivo da queda',
      title: 'Vale revisa produção',
      content: 'Vale A produção em Carajás caiu no trimestre.',
      sourceUrl: 'https://exemplo.com/vale',
      fetchedAt: '2026-12-10T12:00:00.000Z',
      expiresAt: '2026-12-17T12:00:00.000Z',
      embedding: [0, 0.5, 0.25],
    });
  });

  it('usa só os 3 primeiros resultados de cada query', async () => {
    const urlsBaixadas: string[] = [];

    const searchProvider: SearchProvider = {
      search: async () => [
        resultado('https://exemplo.com/1', 'um'),
        resultado('https://exemplo.com/2', 'dois'),
        resultado('https://exemplo.com/3', 'tres'),
        resultado('https://exemplo.com/4', 'quatro'),
      ],
    };

    const webSearch = makeWebSearchNode({
      searchProvider,
      embeddings: embeddingsFake(),
      buscarHtml: async (url) => {
        urlsBaixadas.push(url);
        return `<p>${url}</p>`;
      },
      inserirDocumentosWeb: async () => undefined,
    });

    await webSearch({ question: 'notícia da Petrobras', missingAspects: [] });

    expect(urlsBaixadas).toEqual([
      'https://exemplo.com/1',
      'https://exemplo.com/2',
      'https://exemplo.com/3',
    ]);
  });

  it('ignora página que falha e segue com os outros resultados', async () => {
    const inseridos: DocumentoWebNovo[] = [];

    const searchProvider: SearchProvider = {
      search: async () => [
        resultado('https://exemplo.com/fora', 'fora do ar'),
        resultado('https://exemplo.com/ok', 'página ok'),
      ],
    };

    const webSearch = makeWebSearchNode({
      searchProvider,
      embeddings: embeddingsFake(),
      buscarHtml: async (url) => {
        if (url.endsWith('/fora')) {
          throw new Error('timeout');
        }
        return '<p>Petrobras divulgou o lucro do trimestre.</p>';
      },
      inserirDocumentosWeb: async (documentos) => {
        inseridos.push(...documentos);
      },
      agora: () => new Date('2026-12-10T12:00:00.000Z'),
    });

    await expect(
      webSearch({ question: 'Qual o lucro da Petrobras?', missingAspects: [] }),
    ).resolves.toEqual({});

    expect(inseridos).toHaveLength(1);
    expect(inseridos[0]?.sourceUrl).toBe('https://exemplo.com/ok');
    expect(inseridos[0]?.content).toBe('Petrobras divulgou o lucro do trimestre.');
  });
});
