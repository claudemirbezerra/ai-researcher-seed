import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { documentosWeb } from '../schema.js';

/** Uma linha pronta para gravar em `documentos_web`: um chunk com embedding. */
export interface DocumentoWebNovo {
  query: string;
  title: string;
  content: string;
  sourceUrl: string;
  fetchedAt: string;
  expiresAt: string;
  embedding: number[];
}

export type InserirDocumentosWeb = (documentos: DocumentoWebNovo[]) => Promise<void>;

/**
 * Grava os chunks da busca web. Lista vazia não abre round-trip no banco.
 */
export async function inserirDocumentosWeb(
  db: NodePgDatabase,
  documentos: DocumentoWebNovo[],
): Promise<void> {
  if (documentos.length === 0) {
    return;
  }

  await db.insert(documentosWeb).values(documentos);
}
