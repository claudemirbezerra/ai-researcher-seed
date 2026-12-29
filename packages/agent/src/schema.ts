import {
  bigint,
  date,
  index,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  vector,
} from 'drizzle-orm/pg-core';

/**
 * Um documento indexado = um parágrafo de uma empresa em um trimestre.
 *
 * Os indicadores já estão em reais: a CVM publica em milhares, e a conversão
 * acontece uma única vez na normalização do corpus. `mode: 'number'` é seguro
 * porque os valores, mesmo em reais, ficam abaixo de `Number.MAX_SAFE_INTEGER`.
 *
 * `embedding` tem 768 dimensões — o recorte pedido ao `gemini-embedding-001`
 * na hora do seed. Trocar modelo ou dimensão invalida o índice inteiro.
 */
export const documentos = pgTable(
  'documentos',
  {
    id: serial('id').primaryKey(),
    ticker: text('ticker').notNull(),
    companyName: text('company_name').notNull(),
    setor: text('setor').notNull(),
    period: text('period').notNull(),
    periodEnd: date('period_end', { mode: 'string' }).notNull(),
    receitaLiquida: bigint('receita_liquida', { mode: 'number' }).notNull(),
    lucroBruto: bigint('lucro_bruto', { mode: 'number' }).notNull(),
    lucroLiquido: bigint('lucro_liquido', { mode: 'number' }).notNull(),
    ativoTotal: bigint('ativo_total', { mode: 'number' }).notNull(),
    patrimonioLiquido: bigint('patrimonio_liquido', { mode: 'number' }).notNull(),
    caixaOperacional: bigint('caixa_operacional', { mode: 'number' }).notNull(),
    sourceUrl: text('source_url').notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true, mode: 'string' }).notNull(),
    paragraph: text('paragraph').notNull(),
    embedding: vector('embedding', { dimensions: 768 }).notNull(),
  },
  (table) => [
    // Um parágrafo por empresa e trimestre — o seed pode reaplicar o mesmo JSON.
    unique('documentos_ticker_period_unique').on(table.ticker, table.period),
    // Cosseno: é a distância que o retrieve usa para ranquear o parágrafo.
    index('documentos_embedding_hnsw_idx').using('hnsw', table.embedding.op('vector_cosine_ops')),
  ],
);

/**
 * Um chunk de página web enriquecida pelo nó `webSearch`.
 *
 * O retrieve consulta esta tabela junto com `documentos`, mas só linhas com
 * `expires_at` ainda no futuro. O TTL padrão é 7 dias: notícia velha não
 * deve continuar competindo com o corpus da CVM.
 */
export const documentosWeb = pgTable(
  'documentos_web',
  {
    id: serial('id').primaryKey(),
    query: text('query').notNull(),
    title: text('title').notNull(),
    content: text('content').notNull(),
    sourceUrl: text('source_url').notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true, mode: 'string' }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
    embedding: vector('embedding', { dimensions: 768 }).notNull(),
  },
  (table) => [
    index('documentos_web_embedding_hnsw_idx').using(
      'hnsw',
      table.embedding.op('vector_cosine_ops'),
    ),
  ],
);
