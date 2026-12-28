import { defineConfig } from 'drizzle-kit';

// `generate` lê só o schema e não abre conexão. `dbCredentials` entra depois,
// quando o migrate precisar de DATABASE_URL (local no compose, produção no Secret Manager).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  out: './drizzle',
});
