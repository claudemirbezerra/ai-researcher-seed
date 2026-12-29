import { describe, expect, it } from 'vitest';
import type { RetrievedDoc } from '../db/retrieve-similar.js';
import {
  AVISO_GUARDRAIL,
  contemLinguagemRecomendatoria,
  formatarResposta,
  montarBlocoDeFontes,
} from './format-resposta.js';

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

const DOCUMENTO_VALE_2T25: RetrievedDoc = {
  ...DOCUMENTO_VALE,
  period: '2T25',
  periodEnd: '2025-06-30',
  paragraph: 'No 2T25, a Vale S.A. reportou receita líquida de R$ 54,1 bilhões.',
};

const DOCUMENTO_WEB: RetrievedDoc = {
  title: 'Vale revisa produção',
  query: 'Por que a receita da Vale caiu?',
  content: 'A Vale atribuiu a queda à menor produção em Carajás.',
  sourceUrl: 'https://exemplo.com/vale-producao',
  fetchedAt: '2026-12-01T00:00:00.000Z',
};

describe('contemLinguagemRecomendatoria', () => {
  it('reconhece verbo em primeira pessoa e construção do tipo vale a pena comprar', () => {
    expect(contemLinguagemRecomendatoria('Recomendo comprar VALE3.')).toBe(true);
    expect(contemLinguagemRecomendatoria('Sugiro reduzir a posição.')).toBe(true);
    expect(contemLinguagemRecomendatoria('Aconselho manter o papel.')).toBe(true);
    expect(contemLinguagemRecomendatoria('Vale a pena comprar agora.')).toBe(true);
  });

  it('deixa passar texto só informativo', () => {
    expect(
      contemLinguagemRecomendatoria('No 3T25, a Vale reportou receita líquida de R$ 56,7 bilhões.'),
    ).toBe(false);
  });
});

describe('montarBlocoDeFontes', () => {
  it('cita ticker, período e data-base do corpus CVM', () => {
    const bloco = montarBlocoDeFontes([DOCUMENTO_VALE]);

    expect(bloco).toContain('VALE · 3T25 · data-base 2025-09-30');
    expect(bloco).toContain(DOCUMENTO_VALE.sourceUrl);
  });

  it('cita o título do documento web', () => {
    const bloco = montarBlocoDeFontes([DOCUMENTO_WEB]);

    expect(bloco).toContain('Vale revisa produção');
    expect(bloco).toContain(DOCUMENTO_WEB.sourceUrl);
  });

  it('deduplica chunks web pela sourceUrl', () => {
    const outroChunk: RetrievedDoc = {
      ...DOCUMENTO_WEB,
      content: 'Outro trecho da mesma página.',
    };

    const bloco = montarBlocoDeFontes([DOCUMENTO_WEB, outroChunk]);
    const ocorrencias = bloco.split('https://exemplo.com/vale-producao').length - 1;

    expect(ocorrencias).toBe(1);
  });

  it('mantém um item por trimestre CVM mesmo quando o ZIP da fonte é o mesmo', () => {
    const bloco = montarBlocoDeFontes([DOCUMENTO_VALE, DOCUMENTO_VALE_2T25]);

    expect(bloco).toContain('VALE · 3T25 · data-base 2025-09-30');
    expect(bloco).toContain('VALE · 2T25 · data-base 2025-06-30');
  });
});

describe('formatarResposta', () => {
  it('anexa o bloco de fontes ao texto informativo', () => {
    const resposta = formatarResposta(
      'No 3T25, a Vale reportou receita líquida de R$ 56,7 bilhões.',
      [DOCUMENTO_VALE],
    );

    expect(resposta).toContain('No 3T25, a Vale reportou receita líquida de R$ 56,7 bilhões.');
    expect(resposta).toContain('Fontes:');
    expect(resposta).toContain('VALE · 3T25 · data-base 2025-09-30');
  });

  it('substitui a resposta inteira pelo aviso de guardrail e mantém as citações', () => {
    const resposta = formatarResposta('Recomendo comprar VALE3 neste trimestre.', [DOCUMENTO_VALE]);

    expect(resposta.startsWith(AVISO_GUARDRAIL)).toBe(true);
    expect(resposta).not.toContain('Recomendo comprar');
    expect(resposta).toContain('VALE · 3T25 · data-base 2025-09-30');
  });
});
