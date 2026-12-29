import { ehDocumentoCorpus, type RetrievedDoc } from '../db/retrieve-similar.js';

/**
 * Texto fixo que substitui a resposta inteira quando o filtro encontra
 * linguagem recomendatória. As citações seguem no bloco de fontes.
 */
export const AVISO_GUARDRAIL =
  'Este sistema informa dados financeiros e não recomenda compra, venda ou manutenção de posição. Consulte um profissional habilitado pela CVM para decisões de investimento.';

/**
 * Padrões que o filtro determinístico reconhece.
 *
 * A lista é fechada de propósito: o prompt já instrui o modelo, e este
 * filtro é a rede que pega o caso em que o LLM desobedece. Verbos em
 * primeira pessoa e construções do tipo "vale a pena comprar".
 */
const LINGUAGEM_RECOMENDATORIA: RegExp[] = [
  /\b(recomendo|recomendamos|sugiro|sugerimos|aconselho|aconselhamos)\b/i,
  /vale a pena (comprar|vender|investir|manter)/i,
];

export function contemLinguagemRecomendatoria(texto: string): boolean {
  return LINGUAGEM_RECOMENDATORIA.some((padrao) => padrao.test(texto));
}

/**
 * Chave de deduplicação do bloco de fontes.
 *
 * Na web, vários chunks da mesma página compartilham `sourceUrl` — um item
 * basta. No corpus CVM o `sourceUrl` é o ZIP anual do formulário, igual para
 * todas as empresas e trimestres daquele arquivo; deduplicar só pela URL
 * apagaria citações distintas. Por isso o corpus usa ticker + período.
 */
function chaveDaFonte(documento: RetrievedDoc): string {
  if (ehDocumentoCorpus(documento)) {
    return `corpus:${documento.ticker}:${documento.period}`;
  }

  return `web:${documento.sourceUrl}`;
}

function linhaDaFonte(documento: RetrievedDoc): string {
  if (ehDocumentoCorpus(documento)) {
    return `- ${documento.ticker} · ${documento.period} · data-base ${documento.periodEnd} · ${documento.sourceUrl}`;
  }

  return `- ${documento.title} · ${documento.sourceUrl}`;
}

/**
 * Um item por fonte, na ordem em que o retrieve devolveu os documentos.
 * Chunks web da mesma URL viram uma linha só; cada parágrafo CVM permanece.
 */
export function montarBlocoDeFontes(documents: RetrievedDoc[]): string {
  if (documents.length === 0) {
    return 'Fontes:\n- (nenhuma fonte recuperada)';
  }

  const vistas = new Set<string>();
  const linhas: string[] = [];

  for (const documento of documents) {
    const chave = chaveDaFonte(documento);
    if (vistas.has(chave)) {
      continue;
    }

    vistas.add(chave);
    linhas.push(linhaDaFonte(documento));
  }

  return `Fontes:\n${linhas.join('\n')}`;
}

/**
 * Aplica o filtro de guardrail e anexa o bloco de fontes.
 *
 * Se o texto do LLM tiver linguagem recomendatória, a resposta inteira
 * vira o aviso fixo. As citações permanecem: a recusa continua informando
 * de onde veio o contexto.
 */
export function formatarResposta(textoLlm: string, documents: RetrievedDoc[]): string {
  const corpo = contemLinguagemRecomendatoria(textoLlm) ? AVISO_GUARDRAIL : textoLlm.trim();
  return `${corpo}\n\n${montarBlocoDeFontes(documents)}`;
}
