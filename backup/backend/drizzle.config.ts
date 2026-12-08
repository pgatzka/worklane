import { existsSync } from 'node:fs'
import { defineConfig } from 'drizzle-kit'
import { loadDatabaseConfig } from './src/config.ts'

// Drizzle Kit does not read .env on its own.
if (existsSync('../.env')) {
  process.loadEnvFile('../.env')
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { ...loadDatabaseConfig(), ssl: false },
})
