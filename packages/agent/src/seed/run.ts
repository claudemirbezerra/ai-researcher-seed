import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import {
  createVertexEmbeddings,
  EMBEDDING_DIMENSIONS,
  type EmbeddingsClient,
} from '../embeddings/create-vertex-embeddings.js';
import { documentos } from '../schema.js';
import { documentosArquivoSchema, type DocumentoCorpus } from './documento-corpus.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(HERE, '../../../..');
const DOCUMENTOS_DIR = path.join(RAIZ, 'packages/corpus/data/documentos');

/**
 * Lote do seed: 10 parágrafos por vez, não um a um.
 * O `predict` do gemini-embedding-001 aceita um texto por request HTTP; o cliente
 * LangChain dispara o lote em paralelo e devolve os vetores na mesma ordem.
 */
const TAMANHO_LOTE = 10;

function carregarEnvLocal(): void {
  const envPath = path.join(RAIZ, '.env');
  if (existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }
}

function lerDocumentos(): DocumentoCorpus[] {
  const arquivos = readdirSync(DOCUMENTOS_DIR)
    .filter((nome) => nome.endsWith('.json'))
    .sort();

  if (arquivos.length === 0) {
    throw new Error(`Nenhum JSON em ${DOCUMENTOS_DIR}. Rode \`pnpm collect\` antes.`);
  }

  const todos: DocumentoCorpus[] = [];
  for (const arquivo of arquivos) {
    const bruto: unknown = JSON.parse(readFileSync(path.join(DOCUMENTOS_DIR, arquivo), 'utf-8'));
    const documentosDoArquivo = documentosArquivoSchema.parse(bruto);
    todos.push(...documentosDoArquivo);
  }
  return todos;
}

function emLotes<T>(itens: T[], tamanho: number): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) {
    lotes.push(itens.slice(i, i + tamanho));
  }
  return lotes;
}

function garantirDimensao(vetor: number[], ticker: string, period: string): void {
  if (vetor.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Embedding de ${ticker} ${period} veio com ${vetor.length} dimensões; o índice espera ${EMBEDDING_DIMENSIONS}.`,
    );
  }
}

export async function seed(embeddings: EmbeddingsClient = createVertexEmbeddings()): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL não definida.');
  }

  const documentosCorpus = lerDocumentos();
  console.log(`Lidos ${documentosCorpus.length} documento(s) de ${DOCUMENTOS_DIR}.`);

  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool);

  try {
    const lotes = emLotes(documentosCorpus, TAMANHO_LOTE);
    for (const [indice, lote] of lotes.entries()) {
      const paragrafos = lote.map((documento) => documento.paragraph);
      const vetores = await embeddings.embedDocuments(paragrafos);

      if (vetores.length !== lote.length) {
        throw new Error(
          `Lote ${indice + 1}: pedi ${lote.length} embedding(s) e recebi ${vetores.length}.`,
        );
      }

      const linhas = lote.map((documento, i) => {
        const embedding = vetores[i];
        if (!embedding) {
          throw new Error(`Lote ${indice + 1}: embedding ausente na posição ${i}.`);
        }
        garantirDimensao(embedding, documento.ticker, documento.period);

        return {
          ticker: documento.ticker,
          companyName: documento.companyName,
          setor: documento.setor,
          period: documento.period,
          periodEnd: documento.periodEnd,
          receitaLiquida: documento.receitaLiquida,
          lucroBruto: documento.lucroBruto,
          lucroLiquido: documento.lucroLiquido,
          ativoTotal: documento.ativoTotal,
          patrimonioLiquido: documento.patrimonioLiquido,
          caixaOperacional: documento.caixaOperacional,
          sourceUrl: documento.sourceUrl,
          fetchedAt: documento.fetchedAt,
          paragraph: documento.paragraph,
          embedding,
        };
      });

      // Unique (ticker, period): reexecutar o seed atualiza a linha em vez de duplicar.
      await db
        .insert(documentos)
        .values(linhas)
        .onConflictDoUpdate({
          target: [documentos.ticker, documentos.period],
          set: {
            companyName: sql`excluded.company_name`,
            setor: sql`excluded.setor`,
            periodEnd: sql`excluded.period_end`,
            receitaLiquida: sql`excluded.receita_liquida`,
            lucroBruto: sql`excluded.lucro_bruto`,
            lucroLiquido: sql`excluded.lucro_liquido`,
            ativoTotal: sql`excluded.ativo_total`,
            patrimonioLiquido: sql`excluded.patrimonio_liquido`,
            caixaOperacional: sql`excluded.caixa_operacional`,
            sourceUrl: sql`excluded.source_url`,
            fetchedAt: sql`excluded.fetched_at`,
            paragraph: sql`excluded.paragraph`,
            embedding: sql`excluded.embedding`,
          },
        });

      console.log(`Lote ${indice + 1}/${lotes.length}: ${lote.length} documento(s) gravado(s).`);
    }
  } finally {
    await pool.end();
  }
}

const executadoDiretamente = process.argv[1] === fileURLToPath(import.meta.url);
if (executadoDiretamente) {
  carregarEnvLocal();
  seed().catch((erro: unknown) => {
    console.error(erro);
    process.exitCode = 1;
  });
}
