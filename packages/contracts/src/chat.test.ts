import { describe, expect, it } from 'vitest';
import { chatRequestSchema } from './chat.js';

describe('chatRequestSchema', () => {
  it('aceita uma pergunta não vazia', () => {
    expect(chatRequestSchema.parse({ question: 'Qual foi a receita da Vale no 3T25?' })).toEqual({
      question: 'Qual foi a receita da Vale no 3T25?',
    });
  });

  it('rejeita pergunta vazia ou só com espaço', () => {
    expect(() => chatRequestSchema.parse({ question: '' })).toThrow();
    expect(() => chatRequestSchema.parse({ question: '   ' })).toThrow();
  });

  it('rejeita corpo sem question', () => {
    expect(() => chatRequestSchema.parse({})).toThrow();
  });
});
