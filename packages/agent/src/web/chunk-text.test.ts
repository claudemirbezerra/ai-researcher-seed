import { describe, expect, it } from 'vitest';
import { dividirEmChunks } from './chunk-text.js';

describe('dividirEmChunks', () => {
  it('devolve lista vazia para texto vazio', () => {
    expect(dividirEmChunks('')).toEqual([]);
  });

  it('não parte texto menor ou igual a 1000 caracteres', () => {
    const texto = 'a'.repeat(1000);
    expect(dividirEmChunks(texto)).toEqual([texto]);
  });

  it('parte com sobreposição de 100 caracteres', () => {
    const texto = 'a'.repeat(1000) + 'b'.repeat(50);
    const chunks = dividirEmChunks(texto);

    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toBe('a'.repeat(1000));
    expect(chunks[1]).toBe('a'.repeat(100) + 'b'.repeat(50));
    expect(chunks[0]?.slice(-100)).toBe(chunks[1]?.slice(0, 100));
  });
});
