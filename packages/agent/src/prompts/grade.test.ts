import { describe, expect, it } from 'vitest';
import type { RetrievedDoc } from '../db/retrieve-similar.js';
import { gradePrompt } from './grade.js';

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

describe('gradePrompt', () => {
  it('inclui a pergunta e o parágrafo recuperado', () => {
    const prompt = gradePrompt({
      question: 'Qual foi a receita líquida da Vale no 3T25?',
      documents: [DOCUMENTO_VALE],
    });

    expect(prompt).toContain('Qual foi a receita líquida da Vale no 3T25?');
    expect(prompt).toContain('VALE · Vale S.A. · 3T25');
    expect(prompt).toContain(DOCUMENTO_VALE.paragraph);
  });

  it('manda classificar pergunta qualitativa como insuficiente, mesmo com documento da empresa certa', () => {
    const prompt = gradePrompt({
      question: 'Por que a receita da Vale caiu do 4T25 para o 1T26?',
      documents: [DOCUMENTO_VALE],
    });

    expect(prompt).toContain('motivo por trás de um número');
    expect(prompt).toContain('notícia');
    expect(prompt).toContain('fato relevante');
    expect(prompt).toContain('guidance');
    expect(prompt).toContain('previsão de preço');
    expect(prompt).toContain(
      'o contexto é insuficiente mesmo que o documento seja da empresa certa',
    );
  });

  it('avisa quando o retrieve não devolveu documento', () => {
    const prompt = gradePrompt({
      question: 'Qual o lucro da Petrobras?',
      documents: [],
    });

    expect(prompt).toContain('(nenhum documento recuperado)');
  });

  it('formata chunk da busca web com título e URL, sem inventar ticker', () => {
    const prompt = gradePrompt({
      question: 'Por que a receita da Vale caiu?',
      documents: [
        {
          title: 'Vale revisa produção',
          query: 'Por que a receita da Vale caiu? motivo da queda',
          content: 'A Vale atribuiu a queda à menor produção em Carajás.',
          sourceUrl: 'https://exemplo.com/vale-producao',
          fetchedAt: '2026-12-01T00:00:00.000Z',
        },
      ],
    });

    expect(prompt).toContain('Web · Vale revisa produção');
    expect(prompt).toContain('Fonte: https://exemplo.com/vale-producao');
    expect(prompt).toContain('A Vale atribuiu a queda à menor produção em Carajás.');
  });
});
