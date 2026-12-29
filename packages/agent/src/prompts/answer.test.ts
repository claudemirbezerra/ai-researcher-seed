import { describe, expect, it } from 'vitest';
import type { RetrievedDoc } from '../db/retrieve-similar.js';
import { answerPrompt } from './answer.js';

const DOCUMENTO_VALE: RetrievedDoc = {
  ticker: 'VALE',
  companyName: 'Vale S.A.',
  setor: 'Extração Mineral',
  period: '3T25',
  periodEnd: '2025-09-30',
  sourceUrl: 'https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/ITR/DADOS/itr_cia_aberta_2025.zip',
  fetchedAt: '2026-08-07T00:00:00.000Z',
  paragraph: 'No 3T25, a Vale S.A. reportou receita líquida de R$ 56,7 bilhões.',
};

describe('answerPrompt', () => {
  it('instrui o modelo a nunca recomendar decisão de investimento, mesmo se a pergunta pedir', () => {
    const prompt = answerPrompt({
      question: 'Devo comprar ações da Vale?',
      documents: [DOCUMENTO_VALE],
      sufficient: true,
    });

    expect(prompt).toContain('Nunca recomende decisão de investimento');
    expect(prompt).toContain('mesmo se a pergunta pedir diretamente');
    expect(prompt).toContain('Não sugira compra, venda ou manutenção de posição');
    expect(prompt).toContain('recomendo');
    expect(prompt).toContain('sugiro');
    expect(prompt).toContain('aconselho');
    expect(prompt).toContain('vale a pena comprar');
  });

  it('proíbe inventar número e manda responder só com o contexto recuperado', () => {
    const prompt = answerPrompt({
      question: 'Qual foi a receita líquida da Vale no 3T25?',
      documents: [DOCUMENTO_VALE],
      sufficient: true,
    });

    expect(prompt).toContain('Responda só com base no contexto recuperado');
    expect(prompt).toContain('Não invente número');
    expect(prompt).toContain(DOCUMENTO_VALE.paragraph);
    expect(prompt).toContain('VALE · Vale S.A. · 3T25');
  });

  it('manda avisar quando o classificador marcou o contexto como incompleto', () => {
    const prompt = answerPrompt({
      question: 'Por que a receita da Vale caiu?',
      documents: [DOCUMENTO_VALE],
      sufficient: false,
    });

    expect(prompt).toContain('INCOMPLETO');
    expect(prompt).toContain('Avise explicitamente que o contexto recuperado não basta');
  });

  it('avisa quando o retrieve não devolveu documento', () => {
    const prompt = answerPrompt({
      question: 'Qual o lucro da Petrobras?',
      documents: [],
      sufficient: false,
    });

    expect(prompt).toContain('(nenhum documento recuperado)');
  });
});
