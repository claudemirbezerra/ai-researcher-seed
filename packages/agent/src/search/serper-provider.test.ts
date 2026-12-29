import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeSerperProvider } from './serper-provider.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('makeSerperProvider', () => {
  it('chama o Serper com a chave no header e mapeia organic para SearchResult', async () => {
    const fetchFake = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          organic: [
            {
              title: 'Vale S.A.',
              snippet: 'Resultados do 3T25.',
              link: 'https://www.vale.com/resultados',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetchFake);

    const provider = makeSerperProvider('chave-serper');
    const resultados = await provider.search('receita da Vale no 3T25');

    expect(fetchFake).toHaveBeenCalledTimes(1);
    expect(fetchFake).toHaveBeenCalledWith('https://google.serper.dev/search', {
      method: 'POST',
      headers: {
        'X-API-KEY': 'chave-serper',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ q: 'receita da Vale no 3T25' }),
    });
    expect(resultados).toEqual([
      {
        title: 'Vale S.A.',
        snippet: 'Resultados do 3T25.',
        url: 'https://www.vale.com/resultados',
      },
    ]);
  });

  it('devolve lista vazia quando a resposta não traz organic', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        return new Response(JSON.stringify({}), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );

    const provider = makeSerperProvider('chave-serper');
    await expect(provider.search('consulta sem resultado')).resolves.toEqual([]);
  });
});
