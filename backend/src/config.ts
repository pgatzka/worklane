export type DatabaseConfig = {
  host: string
  port: number
  user: string
  password: string
  database: string
}

export type ServerConfig = {
  host: string
  port: number
}

type Env = Record<string, string | undefined>

function required(env: Env, name: string): string {
  const value = env[name]
  if (!value) {
    throw new Error(
      `Environment variable ${name} is not set. Copy .env.example to .env.`,
    )
  }
  return value
}

function port(env: Env, name: string, fallback: number): number {
  const value = env[name]
  if (!value) {
    return fallback
  }
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Environment variable ${name} is not a valid port.`)
  }
  return parsed
}

export function loadDatabaseConfig(env: Env = process.env): DatabaseConfig {
  return {
    host: required(env, 'PGHOST'),
    port: port(env, 'PGPORT', 5432),
    user: required(env, 'PGUSER'),
    password: required(env, 'PGPASSWORD'),
    database: required(env, 'PGDATABASE'),
  }
}

export function loadServerConfig(env: Env = process.env): ServerConfig {
  return {
    // Localhost only by default; set HOST to expose the API on purpose.
    host: env.HOST || '127.0.0.1',
    port: port(env, 'PORT', 3000),
  }
}

// Only needed for the first start, when the admin account is created.
export function loadAdminPassword(env: Env = process.env): string | undefined {
  return env.ADMIN_PASSWORD || undefined
}
