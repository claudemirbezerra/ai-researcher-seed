import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { z } from 'zod';
import type { RetrievedDoc } from '../db/retrieve-similar.js';
import { gradePrompt } from '../prompts/grade.js';

/**
 * Saída estruturada do classificador. A aresta condicional lê `sufficient`;
 * o nó só produz o dado, sem decidir a rota.
 */
export const gradeResultSchema = z.object({
  sufficient: z.boolean(),
  missingAspects: z.array(z.string()),
});

export type GradeResult = z.infer<typeof gradeResultSchema>;

/**
 * Estado mínimo que o grade lê. O grafo completo ainda não existe;
 * quando nascer, este recorte continua válido.
 */
export interface GradeState {
  question: string;
  documents: RetrievedDoc[];
}

/**
 * Factory do nó `grade`.
 *
 * O nó não importa cliente global de LLM: recebe o modelo por parâmetro.
 * É isso que permite testar com fake, sem Vertex.
 */
export function makeGradeNode(llm: BaseChatModel) {
  return async (state: GradeState) => {
    const structured = llm.withStructuredOutput(gradeResultSchema);

    const result = await structured.invoke(
      gradePrompt({ question: state.question, documents: state.documents }),
    );

    return {
      sufficient: result.sufficient,
      missingAspects: result.missingAspects,
      // O nó incrementa; a aresta é quem compara com o máximo.
      iterations: 1,
    };
  };
}
