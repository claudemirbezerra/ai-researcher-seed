/**
 * Evento SSE de um nó concluído. Um evento por nó, não por token.
 *
 * O painel do grafo no front lê este formato: o retrieve manda documentos
 * resumidos, o grade manda a classificação, o answer manda o texto final,
 * e o webSearch manda só o nome — ele não produz campo de estado novo.
 */
export type ChatEvent =
  | { node: 'retrieve'; documents: DocumentoResumido[] }
  | {
      node: 'grade';
      sufficient: boolean;
      missingAspects: string[];
      iterations: number;
    }
  | { node: 'webSearch' }
  | { node: 'answer'; resposta: string }
  | { node: 'error'; message: string };

export type DocumentoResumido = DocumentoCorpusResumido | DocumentoWebResumido;

export interface DocumentoCorpusResumido {
  ticker: string;
  companyName: string;
  period: string;
  periodEnd: string;
  sourceUrl: string;
}

export interface DocumentoWebResumido {
  title: string;
  sourceUrl: string;
  fetchedAt: string;
}

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

function resumirDocumento(documento: unknown): DocumentoResumido | undefined {
  if (!ehRegistro(documento) || typeof documento.sourceUrl !== 'string') {
    return undefined;
  }

  if (typeof documento.ticker === 'string') {
    if (
      typeof documento.companyName !== 'string' ||
      typeof documento.period !== 'string' ||
      typeof documento.periodEnd !== 'string'
    ) {
      return undefined;
    }

    return {
      ticker: documento.ticker,
      companyName: documento.companyName,
      period: documento.period,
      periodEnd: documento.periodEnd,
      sourceUrl: documento.sourceUrl,
    };
  }

  if (typeof documento.title !== 'string' || typeof documento.fetchedAt !== 'string') {
    return undefined;
  }

  return {
    title: documento.title,
    sourceUrl: documento.sourceUrl,
    fetchedAt: documento.fetchedAt,
  };
}

function resumirDocumentos(valor: unknown): DocumentoResumido[] {
  if (!Array.isArray(valor)) {
    return [];
  }

  const resumidos: DocumentoResumido[] = [];
  for (const documento of valor) {
    const resumido = resumirDocumento(documento);
    if (resumido) {
      resumidos.push(resumido);
    }
  }
  return resumidos;
}

function eventoDoRetrieve(update: unknown): ChatEvent {
  const documents = ehRegistro(update) ? resumirDocumentos(update.documents) : [];
  return { node: 'retrieve', documents };
}

function eventoDoGrade(update: unknown): ChatEvent {
  if (!ehRegistro(update)) {
    return {
      node: 'grade',
      sufficient: false,
      missingAspects: [],
      iterations: 0,
    };
  }

  const missingAspects = Array.isArray(update.missingAspects)
    ? update.missingAspects.filter((item): item is string => typeof item === 'string')
    : [];

  return {
    node: 'grade',
    sufficient: update.sufficient === true,
    missingAspects,
    iterations: typeof update.iterations === 'number' ? update.iterations : 0,
  };
}

function eventoDoAnswer(update: unknown): ChatEvent {
  const resposta = ehRegistro(update) && typeof update.resposta === 'string' ? update.resposta : '';
  return { node: 'answer', resposta };
}

/**
 * Traduz um chunk de `streamMode: 'updates'` no evento SSE correspondente.
 *
 * Cada chunk traz o nome do nó como chave e o update daquele nó como valor.
 * Nó desconhecido é ignorado: o contrato da rota cobre só os quatro nós do grafo.
 */
export function traduzirChunk(chunk: unknown): ChatEvent[] {
  if (!ehRegistro(chunk)) {
    return [];
  }

  const eventos: ChatEvent[] = [];

  for (const [nome, update] of Object.entries(chunk)) {
    if (nome === 'retrieve') {
      eventos.push(eventoDoRetrieve(update));
      continue;
    }

    if (nome === 'grade') {
      eventos.push(eventoDoGrade(update));
      continue;
    }

    if (nome === 'webSearch') {
      eventos.push({ node: 'webSearch' });
      continue;
    }

    if (nome === 'answer') {
      eventos.push(eventoDoAnswer(update));
    }
  }

  return eventos;
}

export function eventoDeErro(error: unknown): ChatEvent {
  if (error instanceof Error && error.message) {
    return { node: 'error', message: error.message };
  }

  return { node: 'error', message: 'Falha ao executar o grafo.' };
}

export function formatarEventoSse(evento: ChatEvent): string {
  return `data: ${JSON.stringify(evento)}\n\n`;
}
