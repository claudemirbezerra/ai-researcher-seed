import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeGoogleCustomSearchProvider } from './google-custom-search-provider.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('makeGoogleCustomSearchProvider', () => {
  it('chama o Custom Search com key, cx e q e mapeia items para SearchResult', async () => {
    const fetchFake = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          items: [
            {
              title: 'Petrobras',
              snippet: 'Lucro líquido do trimestre.',
              link: 'https://www.investidorpetrobras.com.br/',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetchFake);

    const provider = makeGoogleCustomSearchProvider('chave-google', 'cx-do-motor');
    const resultados = await provider.search('lucro da Petrobras');

    expect(fetchFake).toHaveBeenCalledTimes(1);
    const urlChamada = fetchFake.mock.calls[0]?.[0];
    expect(urlChamada).toBeInstanceOf(URL);
    const url = urlChamada as URL;
    expect(`${url.origin}${url.pathname}`).toBe('https://www.googleapis.com/customsearch/v1');
    expect(url.searchParams.get('key')).toBe('chave-google');
    expect(url.searchParams.get('cx')).toBe('cx-do-motor');
    expect(url.searchParams.get('q')).toBe('lucro da Petrobras');
    expect(resultados).toEqual([
      {
        title: 'Petrobras',
        snippet: 'Lucro líquido do trimestre.',
        url: 'https://www.investidorpetrobras.com.br/',
      },
    ]);
  });

  it('devolve lista vazia quando a resposta não traz items', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        return new Response(JSON.stringify({}), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );

    const provider = makeGoogleCustomSearchProvider('chave-google', 'cx-do-motor');
    await expect(provider.search('consulta sem resultado')).resolves.toEqual([]);
  });
});
