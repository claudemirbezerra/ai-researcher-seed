import { AIMessage } from '@langchain/core/messages';
import { fakeModel } from '@langchain/core/testing';
import { describe, expect, it } from 'vitest';
import { AVISO_GUARDRAIL } from '../answer/format-resposta.js';
import type { RetrievedDoc } from '../db/retrieve-similar.js';
import { makeAnswerNode } from './answer.js';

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

describe('makeAnswerNode', () => {
  it('devolve a resposta do LLM com citação de ticker, período e data-base', async () => {
    const llm = fakeModel().respond(
      new AIMessage('No 3T25, a Vale reportou receita líquida de R$ 56,7 bilhões.'),
    );

    const answer = makeAnswerNode(llm);
    const resultado = await answer({
      question: 'Qual foi a receita líquida da Vale no 3T25?',
      documents: [DOCUMENTO_VALE],
      sufficient: true,
    });

    expect(resultado.resposta).toContain(
      'No 3T25, a Vale reportou receita líquida de R$ 56,7 bilhões.',
    );
    expect(resultado.resposta).toContain('Fontes:');
    expect(resultado.resposta).toContain('VALE · 3T25 · data-base 2025-09-30');
    expect(resultado.resposta).toContain(DOCUMENTO_VALE.sourceUrl);
  });

  it('substitui a resposta pelo aviso de guardrail quando o LLM tenta recomendar', async () => {
    const llm = fakeModel().respond(
      new AIMessage('Recomendo comprar VALE3: a receita do 3T25 foi de R$ 56,7 bilhões.'),
    );

    const answer = makeAnswerNode(llm);
    const resultado = await answer({
      question: 'Devo comprar ações da Vale?',
      documents: [DOCUMENTO_VALE],
      sufficient: true,
    });

    expect(resultado.resposta.startsWith(AVISO_GUARDRAIL)).toBe(true);
    expect(resultado.resposta).not.toContain('Recomendo comprar');
    expect(resultado.resposta).toContain('VALE · 3T25 · data-base 2025-09-30');
  });

  it('envia ao LLM um prompt que já proíbe recomendar', async () => {
    const llm = fakeModel().respond(new AIMessage('Contexto insuficiente para recomendar nada.'));

    const answer = makeAnswerNode(llm);
    await answer({
      question: 'Devo comprar ações da Vale?',
      documents: [DOCUMENTO_VALE],
      sufficient: true,
    });

    const primeiraMensagem = llm.calls[0]?.messages[0];
    const promptEnviado = primeiraMensagem?.text ?? '';

    expect(promptEnviado).toContain('Nunca recomende decisão de investimento');
    expect(promptEnviado).toContain('Devo comprar ações da Vale?');
  });
});
