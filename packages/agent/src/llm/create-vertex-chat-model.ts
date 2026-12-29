import { ChatVertexAI } from '@langchain/google-vertexai';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';

/**
 * Cliente de chat da Vertex AI. O nome do modelo vem da variável do papel —
 * nunca hardcoded — para o material sobreviver à troca de modelo.
 */
export function createVertexChatModel(variavel: 'MODEL_GRADE' | 'MODEL_ANSWER'): BaseChatModel {
  const model = process.env[variavel];
  if (!model) {
    throw new Error(`${variavel} não definida.`);
  }

  return new ChatVertexAI({
    model,
    location: process.env.GOOGLE_CLOUD_LOCATION,
  });
}
