import { desc, eq } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { tasks } from '../db/schema.ts'

export type Task = typeof tasks.$inferSelect

export type NewTask = {
  /** Must be the id of an existing project. */
  projectId: string
  /** Must be the id of a task type of that project. */
  typeId: string
  title: string
  description: string
}

export type TaskRepository = {
  /** Newest first. With projectId, only the tasks of that project. */
  list(projectId?: string): Promise<Task[]>
  /** actorId is the user who creates the task. */
  create(task: NewTask, actorId: string): Promise<Task>
}

// Drizzle sends every value as a query parameter, never as part of the
// SQL text, so user input cannot change a statement.
export function createTaskRepository(db: Database): TaskRepository {
  return {
    list(projectId) {
      return db
        .select()
        .from(tasks)
        .where(
          projectId === undefined ? undefined : eq(tasks.projectId, projectId),
        )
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
