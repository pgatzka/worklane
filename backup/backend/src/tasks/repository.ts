import { desc, eq, sql } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { projects, tasks } from '../db/schema.ts'

export type Task = typeof tasks.$inferSelect

export type NewTask = {
  /** Must be the id of an existing project. */
  projectId: string
  /** Must be the id of a task type of that project. */
  typeId: string
  /** Must be the id of a state in the workflow of that type. */
  stateId: string
  title: string
  description: string
}

export type TaskChanges = Partial<
  Pick<Task, 'typeId' | 'stateId' | 'title' | 'description' | 'assigneeId'>
>

export type TaskRepository = {
  /** Newest first. With projectId, only the tasks of that project. */
  list(projectId?: string): Promise<Task[]>
  /**
   * Gives the task its key: the key of the project, a hyphen and the next
   * number of the project's counter, which no other task gets, also after
   * this one is deleted. The task is assigned to nobody. actorId is the
   * user who creates the task.
   */
  create(task: NewTask, actorId: string): Promise<Task>
  /** Returns undefined when there is no such task. */
  find(id: string): Promise<Task | undefined>
  /**
   * Changes the given fields of a task. The state must be in the workflow
   * of the type the task has afterwards. Returns undefined when there is no
   * such task. actorId is the user who changes it.
   */
  update(
    id: string,
    changes: TaskChanges,
    actorId: string,
  ): Promise<Task | undefined>
  /** Does nothing when there is no such task. */
  delete(id: string): Promise<void>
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

    create(task, actorId) {
      return db.transaction(async (tx) => {
        // The update locks the row of the project, so two tasks that are
        // created at the same time get different numbers.
        const [project] = await tx
          .update(projects)
          .set({
            taskCounter: sql`${projects.taskCounter} + 1`,
            updatedBy: actorId,
          })
          .where(eq(projects.id, task.projectId))
          .returning({ key: projects.key, number: projects.taskCounter })
        const [created] = await tx
          .insert(tasks)
          .values({
            ...task,
            key: `${project.key}-${project.number}`,
            createdBy: actorId,
            updatedBy: actorId,
          })
          .returning()
        return created
      })
    },

    async find(id) {
      const [task] = await db.select().from(tasks).where(eq(tasks.id, id))
      return task
    },

    async update(id, changes, actorId) {
      const [changed] = await db
        .update(tasks)
        .set({ ...changes, updatedBy: actorId })
        .where(eq(tasks.id, id))
        .returning()
      return changed
    },

    async delete(id) {
      await db.delete(tasks).where(eq(tasks.id, id))
    },
  }
}
