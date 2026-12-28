import { z } from 'zod';

/**
 * Espelha o JSON versionado em packages/corpus/data/documentos/.
 * `receitaMesmoTrimestreAnoAnterior` entra no arquivo, mas não na tabela:
 * o parágrafo já traz a comparação quando ela existe.
 */
export const documentoCorpusSchema = z.object({
  ticker: z.string().min(1),
  companyName: z.string().min(1),
  setor: z.string().min(1),
  period: z.string().min(1),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  receitaLiquida: z.number(),
  lucroBruto: z.number(),
  lucroLiquido: z.number(),
  ativoTotal: z.number(),
  patrimonioLiquido: z.number(),
  caixaOperacional: z.number(),
  sourceUrl: z.string().url(),
  fetchedAt: z.string().min(1),
  paragraph: z.string().min(1),
  receitaMesmoTrimestreAnoAnterior: z.number().optional(),
});

export const documentosArquivoSchema = z.array(documentoCorpusSchema);

export type DocumentoCorpus = z.infer<typeof documentoCorpusSchema>;
