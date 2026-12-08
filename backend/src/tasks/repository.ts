import { desc, eq } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { tasks } from '../db/schema.ts'

export type Task = typeof tasks.$inferSelect

export type NewTask = {
  /** Must be the id of an existing project. */
  projectId: string
  /** Must be the id of a task type of that project. */
  typeId: string
  /** Must be the id of a task state of that project. */
  stateId: string
  title: string
  description: string
}

export type TaskRepository = {
  /** Newest first. With projectId, only the tasks of that project. */
  list(projectId?: string): Promise<Task[]>
  /** actorId is the user who creates the task. */
  create(task: NewTask, actorId: string): Promise<Task>
  /** Returns undefined when there is no such task. */
  find(id: string): Promise<Task | undefined>
  /**
   * Moves a task to a state, which must be one of its project. Returns
   * undefined when there is no such task. actorId is the user who moves it.
   */
  setState(
    id: string,
    stateId: string,
    actorId: string,
  ): Promise<Task | undefined>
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

    async find(id) {
      const [task] = await db.select().from(tasks).where(eq(tasks.id, id))
      return task
    },

    async setState(id, stateId, actorId) {
      const [changed] = await db
        .update(tasks)
        .set({ stateId, updatedBy: actorId })
        .where(eq(tasks.id, id))
        .returning()
      return changed
    },
  }
}
