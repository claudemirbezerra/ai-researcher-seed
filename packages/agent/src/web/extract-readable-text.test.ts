import { describe, expect, it } from 'vitest';
import { extrairTextoLegivel } from './extract-readable-text.js';

describe('extrairTextoLegivel', () => {
  it('remove tags, script e style e devolve o texto corrido', () => {
    const html = `
      <html>
        <head>
          <style>body { color: red; }</style>
          <script>alert('nao indexar')</script>
        </head>
        <body>
          <h1>Vale no 3T25</h1>
          <p>A receita caiu&nbsp;depois do trimestre.</p>
        </body>
      </html>
    `;

    expect(extrairTextoLegivel(html)).toBe('Vale no 3T25 A receita caiu depois do trimestre.');
  });

  it('decodifica entidades comuns', () => {
    expect(extrairTextoLegivel('<p>Lucro &amp; caixa &lt;esperado&gt;</p>')).toBe(
      'Lucro & caixa <esperado>',
    );
  });
});
