import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { formatarResposta } from '../answer/format-resposta.js';
import type { RetrievedDoc } from '../db/retrieve-similar.js';
import { answerPrompt } from '../prompts/answer.js';

/**
 * Estado mínimo que o answer lê. `sufficient` vem do grade: quando é falso,
 * o prompt manda avisar que o contexto está incompleto.
 */
export interface AnswerState {
  question: string;
  documents: RetrievedDoc[];
  sufficient: boolean;
}

/**
 * O invoke devolve `content` que, neste nó, precisa ser texto. Blocos
 * multimodais não entram no answer — se aparecerem, o erro é explícito.
 */
function textoDaMensagem(content: unknown): string {
  if (typeof content === 'string') {
    return content;
  }

  throw new Error('O modelo devolveu conteúdo que não é texto.');
}

/**
 * Factory do nó `answer`.
 *
 * O nó não importa cliente global de LLM: recebe o modelo por parâmetro.
 * Depois da geração, o texto passa pelo filtro determinístico de guardrail
 * e ganha o bloco de fontes — a citação não depende do LLM lembrar de citar.
 */
export function makeAnswerNode(llm: BaseChatModel) {
  return async (state: AnswerState) => {
    const prompt = answerPrompt({
      question: state.question,
      documents: state.documents,
      sufficient: state.sufficient,
    });

    const mensagem = await llm.invoke(prompt);
    const texto = textoDaMensagem(mensagem.content);
    const resposta = formatarResposta(texto, state.documents);

    return { resposta };
  };
}
