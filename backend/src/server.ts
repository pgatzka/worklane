import { buildApp } from './app.ts'
import { ADMIN_USERNAME, seedAdmin } from './auth/seed.ts'
import { createSessionRepository } from './auth/sessionRepository.ts'
import {
  loadAdminPassword,
  loadDatabaseConfig,
  loadServerConfig,
} from './config.ts'
import { createDatabase } from './db/client.ts'
import { createProjectRepository } from './projects/repository.ts'
import { createTaskRepository } from './tasks/repository.ts'
import { createTaskStateRepository } from './taskStates/repository.ts'
import { createTaskTypeRepository } from './taskTypes/repository.ts'
import { createUserRepository } from './users/repository.ts'

const server = loadServerConfig()

const { db, pool } = createDatabase(loadDatabaseConfig(), (error) => {
  app.log.error(error, 'Idle database connection failed')
})

const users = createUserRepository(db)

const app = buildApp({
  logger: true,
  projects: createProjectRepository(db),
  tasks: createTaskRepository(db),
  taskStates: createTaskStateRepository(db),
  taskTypes: createTaskTypeRepository(db),
  users,
  sessions: createSessionRepository(db),
})

// Close the pool after the last request has finished.
app.addHook('onClose', () => pool.end())

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close()
  })
}

try {
  if (await seedAdmin(users, loadAdminPassword())) {
    app.log.info(`Created the first account, "${ADMIN_USERNAME}"`)
  }
  await app.listen({ host: server.host, port: server.port })
} catch (error) {
  app.log.error(error)
  await app.close()
  process.exitCode = 1
}
