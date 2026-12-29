import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarSearchProvider } from './index.js';

beforeEach(() => {
  vi.stubEnv('SEARCH_PROVIDER', undefined);
  vi.stubEnv('SERPER_API_KEY', undefined);
  vi.stubEnv('GOOGLE_CUSTOM_SEARCH_API_KEY', undefined);
  vi.stubEnv('GOOGLE_CUSTOM_SEARCH_CX', undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('criarSearchProvider', () => {
  it('usa Serper quando SEARCH_PROVIDER não está definida', async () => {
    vi.stubEnv('SERPER_API_KEY', 'chave-serper');

    const fetchFake = vi.fn(async () => {
      return new Response(JSON.stringify({ organic: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchFake);

    const provider = criarSearchProvider();
    await provider.search('Vale');

    expect(fetchFake).toHaveBeenCalledWith(
      'https://google.serper.dev/search',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('usa Google Custom Search quando SEARCH_PROVIDER é google', async () => {
    vi.stubEnv('SEARCH_PROVIDER', 'google');
    vi.stubEnv('GOOGLE_CUSTOM_SEARCH_API_KEY', 'chave-google');
    vi.stubEnv('GOOGLE_CUSTOM_SEARCH_CX', 'cx-do-motor');

    const fetchFake = vi.fn(async () => {
      return new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchFake);

    const provider = criarSearchProvider();
    await provider.search('Petrobras');

    const urlChamada = fetchFake.mock.calls[0]?.[0];
    expect(urlChamada).toBeInstanceOf(URL);
    expect(`${(urlChamada as URL).origin}${(urlChamada as URL).pathname}`).toBe(
      'https://www.googleapis.com/customsearch/v1',
    );
  });

  it('lança erro claro quando a chave do Serper não existe', () => {
    expect(() => criarSearchProvider()).toThrow('SERPER_API_KEY não definida.');
  });

  it('lança erro claro quando a chave do Google não existe', () => {
    vi.stubEnv('SEARCH_PROVIDER', 'google');
    vi.stubEnv('GOOGLE_CUSTOM_SEARCH_CX', 'cx-do-motor');

    expect(() => criarSearchProvider()).toThrow('GOOGLE_CUSTOM_SEARCH_API_KEY não definida.');
  });

  it('lança erro claro quando o cx do Google não existe', () => {
    vi.stubEnv('SEARCH_PROVIDER', 'google');
    vi.stubEnv('GOOGLE_CUSTOM_SEARCH_API_KEY', 'chave-google');

    expect(() => criarSearchProvider()).toThrow('GOOGLE_CUSTOM_SEARCH_CX não definida.');
  });

  it('lança erro claro quando o provider é desconhecido', () => {
    vi.stubEnv('SEARCH_PROVIDER', 'bing');

    expect(() => criarSearchProvider()).toThrow(
      'SEARCH_PROVIDER desconhecido: "bing". Use serper ou google.',
    );
  });
});
