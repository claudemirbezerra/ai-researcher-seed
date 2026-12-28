import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'drizzle-kit';

// O `.env` fica na raiz do monorepo. `generate` não precisa dele; `migrate` precisa
// da DATABASE_URL — local no compose, produção via Secret Manager.
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const envPath = path.join(raiz, '.env');
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
});
