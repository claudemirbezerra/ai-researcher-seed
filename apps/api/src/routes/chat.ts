import { chatRequestSchema } from '@hero/contracts';
import type { FastifyPluginAsync } from 'fastify';
import { eventoDeErro, formatarEventoSse, traduzirChunk } from './chat-event.js';

/**
 * Recorte mínimo do grafo que a rota usa. O tipo concreto do LangGraph
 * fica de fora: o teste passa um fake com o mesmo `stream`.
 */
export interface GraphLike {
  stream(
    input: { question: string },
    options: { streamMode: 'updates' },
  ): Promise<AsyncIterable<unknown>>;
}

export interface ChatRouteOptions {
  graph: GraphLike;
}

const chatRoute: FastifyPluginAsync<ChatRouteOptions> = async (app, { graph }) => {
  app.post('/chat', async (request, reply) => {
    const parsed = chatRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Envie { question } com uma pergunta não vazia.',
      });
    }

    // Hijack: a resposta SSE é escrita em reply.raw, fora do ciclo normal do Fastify.
    reply.hijack();
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });

    try {
      const stream = await graph.stream(
        { question: parsed.data.question },
        { streamMode: 'updates' },
      );

      // O update do grade traz o incremento 1; o reducer soma no estado.
      // O evento SSE expõe o acumulado, para o cliente saber em que volta está.
      let iteracoesDoGrade = 0;

      for await (const chunk of stream) {
        for (const evento of traduzirChunk(chunk)) {
          if (evento.node === 'grade') {
            iteracoesDoGrade += evento.iterations;
            reply.raw.write(formatarEventoSse({ ...evento, iterations: iteracoesDoGrade }));
            continue;
          }

          reply.raw.write(formatarEventoSse(evento));
        }
      }
    } catch (error) {
      // Erro no meio do stream vira evento SSE. O processo não cai, e a
      // conexão fecha no finally depois de o cliente receber o aviso.
      request.log.error(error);
      reply.raw.write(formatarEventoSse(eventoDeErro(error)));
    } finally {
      reply.raw.end();
    }
  });
};

export default chatRoute;
