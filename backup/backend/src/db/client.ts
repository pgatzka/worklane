import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import type { DatabaseConfig } from '../config.ts'
import * as schema from './schema.ts'

export function createDatabase(
  config: DatabaseConfig,
  onPoolError: (error: Error) => void,
) {
  const pool = new pg.Pool({
    ...config,
    max: 10,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
  })

  // Without a listener, an error on an idle connection (for example when
  // the database restarts) would crash the process.
  pool.on('error', onPoolError)

  return { db: drizzle({ client: pool, schema }), pool }
}

export type Database = ReturnType<typeof createDatabase>['db']
