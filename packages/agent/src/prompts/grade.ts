import { ehDocumentoCorpus, type RetrievedDoc } from '../db/retrieve-similar.js';

export interface GradePromptInput {
  question: string;
  documents: RetrievedDoc[];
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

/**
 * Prompt do nó `grade`.
 *
 * O classificador só pode marcar suficiente quando os parágrafos recuperados
 * já trazem o número pedido. O corpus é só indicador financeiro por empresa
 * e trimestre — motivo, notícia, fato relevante, guidance e previsão de preço
 * ficam de fora, mesmo quando o documento é da empresa certa.
 */
export function gradePrompt(input: GradePromptInput): string {
  return `Você classifica se o contexto recuperado basta para responder à pergunta.

O corpus contém apenas indicadores financeiros numéricos de empresas da B3, um parágrafo por empresa e trimestre: receita líquida, lucro bruto, lucro líquido, ativo total, patrimônio líquido, caixa operacional, e as margens e variações que o próprio parágrafo já calcula.

Regras:
- Marque sufficient=true somente quando os documentos recuperados já trazem os números pedidos, da empresa e do período certos.
- Marque sufficient=false quando a pergunta for qualitativa: motivo por trás de um número, notícia, fato relevante, guidance, previsão de preço, posicionamento de mercado, plano estratégico ou reação do mercado. Nesses casos o contexto é insuficiente mesmo que o documento seja da empresa certa.
- Marque sufficient=false quando faltar empresa, trimestre ou indicador citado na pergunta.
- missingAspects lista, em frases curtas, o que falta para responder. Se sufficient=true, missingAspects deve ser uma lista vazia.

Pergunta:
${input.question}

Documentos recuperados:
${formatarDocumentos(input.documents)}`;
}
