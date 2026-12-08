import { desc } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { tasks } from '../db/schema.ts'

export type Task = typeof tasks.$inferSelect

export type NewTask = {
  title: string
  description: string
}

export type TaskRepository = {
  list(): Promise<Task[]>
  /** actorId is the user who creates the task. */
  create(task: NewTask, actorId: string): Promise<Task>
}

// Drizzle sends every value as a query parameter, never as part of the
// SQL text, so user input cannot change a statement.
export function createTaskRepository(db: Database): TaskRepository {
  return {
    list() {
      return db
        .select()
        .from(tasks)
        .orderBy(desc(tasks.createdAt), desc(tasks.id))
    },

    async create(task, actorId) {
      const [created] = await db
        .insert(tasks)
        .values({ ...task, createdBy: actorId, updatedBy: actorId })
        .returning()
      return created
    },
  }
}
