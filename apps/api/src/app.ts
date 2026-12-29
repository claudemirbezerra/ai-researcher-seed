import { criarGrafoDeProducao } from '@hero/agent';
import Fastify from 'fastify';
import healthRoute from './routes/health.js';
import chatRoute, { type GraphLike } from './routes/chat.js';
import { checkDatabase as defaultCheckDatabase } from './db.js';

export interface BuildOptions {
  checkDatabase?: () => Promise<boolean>;
  graph?: GraphLike;
}

/**
 * Adia a montagem do grafo real até a primeira pergunta.
 * Assim o `/health` sobe mesmo quando faltar variável de modelo ou de busca.
 */
function criarGrafoPreguicoso(): GraphLike {
  let grafo: GraphLike | undefined;

  return {
    async stream(input, options) {
      grafo ??= criarGrafoDeProducao();
      return grafo.stream(input, options);
    },
  };
}

export function build({
  checkDatabase = defaultCheckDatabase,
  graph = criarGrafoPreguicoso(),
}: BuildOptions = {}) {
  const app = Fastify({ logger: true });

  app.register(
    async (api) => {
      api.register(healthRoute, { checkDatabase });
      api.register(chatRoute, { graph });
    },
    { prefix: '/api' },
  );

  return app;
}
