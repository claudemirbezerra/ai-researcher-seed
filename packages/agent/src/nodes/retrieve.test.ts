import { describe, expect, it } from 'vitest';
import type { RetrievedDoc } from '../db/retrieve-similar.js';
import type { EmbeddingsClient } from '../embeddings/create-vertex-embeddings.js';
import { makeRetrieveNode } from './retrieve.js';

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

function embeddingsFake(vetor: number[]): EmbeddingsClient {
  return {
    embedDocuments: async () => {
      throw new Error('retrieve deve chamar embedQuery, não embedDocuments');
    },
    embedQuery: async () => vetor,
  };
}

describe('makeRetrieveNode', () => {
  it('gera o embedding da pergunta e devolve os documentos da busca', async () => {
    const vetorDaPergunta = [0.1, 0.2, 0.3];
    const perguntas: string[] = [];
    const buscas: Array<{ embedding: number[]; k: number }> = [];

    const embeddings: EmbeddingsClient = {
      ...embeddingsFake(vetorDaPergunta),
      embedQuery: async (pergunta) => {
        perguntas.push(pergunta);
        return vetorDaPergunta;
      },
    };

    const retrieve = makeRetrieveNode(embeddings, async (embedding, k) => {
      buscas.push({ embedding, k });
      return [DOCUMENTO_VALE];
    });

    const resultado = await retrieve({
      question: 'Qual foi a receita da Vale no 3T25?',
    });

    expect(perguntas).toEqual(['Qual foi a receita da Vale no 3T25?']);
    expect(buscas).toEqual([{ embedding: vetorDaPergunta, k: 5 }]);
    expect(resultado).toEqual({ documents: [DOCUMENTO_VALE] });
  });

  it('repassa o k informado para a busca', async () => {
    const ks: number[] = [];

    const retrieve = makeRetrieveNode(
      embeddingsFake([1, 0, 0]),
      async (_embedding, k) => {
        ks.push(k);
        return [];
      },
      3,
    );

    await retrieve({ question: 'Qual o lucro da Petrobras?' });

    expect(ks).toEqual([3]);
  });
});
