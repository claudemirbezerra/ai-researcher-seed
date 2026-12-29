import { fakeModel } from '@langchain/core/testing';
import { describe, expect, it } from 'vitest';
import type { RetrievedDoc } from '../db/retrieve-similar.js';
import { makeGradeNode } from './grade.js';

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

describe('makeGradeNode', () => {
  it('devolve sufficient e missingAspects da saída estruturada do LLM', async () => {
    const llm = fakeModel().structuredResponse({
      sufficient: true,
      missingAspects: [],
    });

    const grade = makeGradeNode(llm);
    const resultado = await grade({
      question: 'Qual foi a receita líquida da Vale no 3T25?',
      documents: [DOCUMENTO_VALE],
    });

    expect(resultado).toEqual({
      sufficient: true,
      missingAspects: [],
      iterations: 1,
    });
  });

  it('repassa a classificação insuficiente, com os aspectos que faltam', async () => {
    const llm = fakeModel().structuredResponse({
      sufficient: false,
      missingAspects: ['motivo da queda de receita'],
    });

    const grade = makeGradeNode(llm);
    const resultado = await grade({
      question: 'Por que a receita da Vale caiu do 4T25 para o 1T26?',
      documents: [DOCUMENTO_VALE],
    });

    expect(resultado).toEqual({
      sufficient: false,
      missingAspects: ['motivo da queda de receita'],
      iterations: 1,
    });
  });
});
