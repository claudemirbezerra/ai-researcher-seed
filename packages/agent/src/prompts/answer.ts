import { ehDocumentoCorpus, type RetrievedDoc } from '../db/retrieve-similar.js';

export interface AnswerPromptInput {
  question: string;
  documents: RetrievedDoc[];
  sufficient: boolean;
}

function formatarDocumentos(documents: RetrievedDoc[]): string {
  if (documents.length === 0) {
    return '(nenhum documento recuperado)';
  }

  return documents
    .map((documento, indice) => {
      if (ehDocumentoCorpus(documento)) {
        const cabecalho = `[${indice + 1}] ${documento.ticker} · ${documento.companyName} · ${documento.period} (encerrado em ${documento.periodEnd})`;
        return `${cabecalho}\nFonte: ${documento.sourceUrl}\n${documento.paragraph}`;
      }

      const cabecalho = `[${indice + 1}] Web · ${documento.title}`;
      return `${cabecalho}\nFonte: ${documento.sourceUrl}\n${documento.content}`;
    })
    .join('\n\n');
}

function avisoDeContexto(sufficient: boolean): string {
  if (sufficient) {
    return 'O classificador marcou o contexto como suficiente. Responda com os números e fatos que os documentos sustentam.';
  }

  return 'O classificador marcou o contexto como INCOMPLETO. Avise explicitamente que o contexto recuperado não basta para responder por inteiro, e responda só o que os documentos sustentam.';
}

/**
 * Prompt do nó `answer`.
 *
 * A consultoria de valores mobiliários é atividade regulada: o sistema informa,
 * nunca recomenda. O prompt proíbe sugestão de compra, venda ou manutenção de
 * posição mesmo quando a pergunta pede isso diretamente.
 */
export function answerPrompt(input: AnswerPromptInput): string {
  return `Você é um assistente informativo de indicadores financeiros de empresas da B3. O sistema informa, nunca recomenda.

Regras:
- Nunca recomende decisão de investimento. Não sugira compra, venda ou manutenção de posição, mesmo se a pergunta pedir diretamente ("devo comprar?", "vale a pena investir?", "é hora de vender?").
- Não use linguagem recomendatória, inclusive verbos em primeira pessoa como "recomendo", "sugiro" ou "aconselho", nem construções como "vale a pena comprar".
- Responda só com base no contexto recuperado. Não invente número, data, fato ou indicador que não esteja nos documentos.
- Se um dado pedido não estiver no contexto, diga que ele não aparece nos documentos recuperados. Não complete com conhecimento externo.
- ${avisoDeContexto(input.sufficient)}
- Cite a fonte e o período (ou a data-base) de cada dado que usar.

Pergunta:
${input.question}

Documentos recuperados:
${formatarDocumentos(input.documents)}`;
}
