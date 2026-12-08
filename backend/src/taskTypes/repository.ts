import { asc, count, eq, getTableColumns, sql } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { violatedForeignKey, violatedUniqueConstraint } from '../db/errors.ts'
import { tasks, taskTypes } from '../db/schema.ts'

/** A task type with the number of tasks that have it. */
export type TaskType = typeof taskTypes.$inferSelect & { taskCount: number }

/** What an account can set on a task type. */
export type TaskTypeInput = Pick<TaskType, 'name' | 'color' | 'icon'>

/** What every new project starts with. */
export const STARTER_TASK_TYPE: TaskTypeInput = {
  name: 'Task',
  color: 'blue',
  icon: 'square-check',
}

export class TaskTypeNameTakenError extends Error {}
export class TaskTypeInUseError extends Error {}

export type TaskTypeRepository = {
  /** By name. With projectId, only the types of that project. */
  list(projectId?: string): Promise<TaskType[]>
  /** Returns undefined when there is no such type. */
  find(id: string): Promise<TaskType | undefined>
  /**
   * projectId must be the id of an existing project. actorId is the user
   * who creates the type, or null for the system. Throws
   * TaskTypeNameTakenError when the project has a type with this name;
   * names are compared without case.
   */
  create(
    projectId: string,
    type: TaskTypeInput,
    actorId: string | null,
  ): Promise<TaskType>
  /**
   * Returns undefined when there is no such type. Throws
   * TaskTypeNameTakenError like create.
   */
  update(
    id: string,
    type: TaskTypeInput,
    actorId: string,
  ): Promise<TaskType | undefined>
  /** Throws TaskTypeInUseError when a task has the type. */
  delete(id: string): Promise<void>
}

export function createTaskTypeRepository(db: Database): TaskTypeRepository {
  function select() {
    return db
      .select({ ...getTableColumns(taskTypes), taskCount: count(tasks.id) })
      .from(taskTypes)
      .leftJoin(tasks, eq(tasks.typeId, taskTypes.id))
      .groupBy(taskTypes.id)
  }

  async function find(id: string) {
    const [type] = await select().where(eq(taskTypes.id, id))
    return type
  }

  // The name of the index is set in ../db/schema.ts.
  function nameTaken(error: unknown, name: string) {
    return violatedUniqueConstraint(error) === 'task_types_project_name_unique'
      ? new TaskTypeNameTakenError(name, { cause: error })
      : error
  }

  return {
    list(projectId) {
      return select()
        .where(
          projectId === undefined
            ? undefined
            : eq(taskTypes.projectId, projectId),
        )
        .orderBy(asc(sql`lower(${taskTypes.name})`), asc(taskTypes.id))
    },

    find,

    async create(projectId, type, actorId) {
      try {
        const [created] = await db
          .insert(taskTypes)
          .values({
            ...type,
            projectId,
            createdBy: actorId,
            updatedBy: actorId,
          })
          .returning()
        return { ...created, taskCount: 0 }
      } catch (error) {
        throw nameTaken(error, type.name)
      }
    },

    async update(id, type, actorId) {
      try {
        await db
          .update(taskTypes)
          .set({ ...type, updatedBy: actorId })
          .where(eq(taskTypes.id, id))
      } catch (error) {
        throw nameTaken(error, type.name)
      }
      return find(id)
    },

    async delete(id) {
      try {
        await db.delete(taskTypes).where(eq(taskTypes.id, id))
      } catch (error) {
        if (violatedForeignKey(error) !== undefined) {
          throw new TaskTypeInUseError(id, { cause: error })
        }
        throw error
      }
    },
  }
}
