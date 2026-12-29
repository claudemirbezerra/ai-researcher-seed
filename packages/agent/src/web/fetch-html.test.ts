import { afterEach, describe, expect, it, vi } from 'vitest';
import { buscarHtml, TIMEOUT_HTML_MS } from './fetch-html.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('buscarHtml', () => {
  it('baixa o HTML com fetch nativo e timeout', async () => {
    const fetchFake = vi.fn(async () => {
      return new Response('<html><p>ok</p></html>', { status: 200 });
    });
    vi.stubGlobal('fetch', fetchFake);

    await expect(buscarHtml('https://exemplo.com/vale')).resolves.toBe('<html><p>ok</p></html>');

    expect(fetchFake).toHaveBeenCalledTimes(1);
    const chamada = fetchFake.mock.calls[0];
    expect(chamada?.[0]).toBe('https://exemplo.com/vale');
    const init = chamada?.[1] as RequestInit | undefined;
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(TIMEOUT_HTML_MS).toBe(10_000);
  });

  it('falha quando a página responde erro', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('sumiu', { status: 503 })),
    );

    await expect(buscarHtml('https://exemplo.com/fora')).rejects.toThrow(
      'A página https://exemplo.com/fora respondeu 503.',
    );
  });
});
