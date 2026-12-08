import { buildApp } from './app.ts'
import { loadDatabaseConfig, loadServerConfig } from './config.ts'
import { createDatabase } from './db/client.ts'
import { createTaskRepository } from './tasks/repository.ts'

const server = loadServerConfig()

const { db, pool } = createDatabase(loadDatabaseConfig(), (error) => {
  app.log.error(error, 'Idle database connection failed')
})

const app = buildApp({ logger: true, tasks: createTaskRepository(db) })

// Close the pool after the last request has finished.
app.addHook('onClose', () => pool.end())

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close()
  })
}

try {
  await app.listen({ host: server.host, port: server.port })
} catch (error) {
  app.log.error(error)
  await app.close()
  process.exitCode = 1
}
