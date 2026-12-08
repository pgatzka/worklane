import { asc, count, eq, getTableColumns, sql } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { violatedForeignKey, violatedUniqueConstraint } from '../db/errors.ts'
import { tasks, taskStates } from '../db/schema.ts'

/** A task state with the number of tasks that are in it. */
export type TaskState = typeof taskStates.$inferSelect & { taskCount: number }

export type TaskStateType = TaskState['type']

/** What an account can set on a task state. */
export type TaskStateInput = Pick<TaskState, 'name' | 'description' | 'type'>

/** What every new project starts with. */
export const STARTER_TASK_STATES: TaskStateInput[] = [
  { name: 'Open', description: '', type: 'open' },
  { name: 'In progress', description: '', type: 'in_progress' },
  { name: 'Done', description: '', type: 'done' },
]

/** The order of a list of states: by type, from open to done, then by name. */
export const TASK_STATE_ORDER = [
  // The order of TASK_STATE_TYPES in ../db/schema.ts.
  asc(
    sql`case ${taskStates.type} when 'open' then 0 when 'in_progress' then 1 else 2 end`,
  ),
  asc(sql`lower(${taskStates.name})`),
  asc(taskStates.id),
]

export class TaskStateNameTakenError extends Error {}
export class TaskStateInUseError extends Error {}

export type TaskStateRepository = {
  /**
   * By type, from open to done, then by name. With projectId, only the
   * states of that project.
   */
  list(projectId?: string): Promise<TaskState[]>
  /** Returns undefined when there is no such state. */
  find(id: string): Promise<TaskState | undefined>
  /**
   * projectId must be the id of an existing project. actorId is the user
   * who creates the state, or null for the system. The state is in no
   * workflow yet. Throws TaskStateNameTakenError when the project has a
   * state with this name; names are compared without case.
   */
  create(
    projectId: string,
    state: TaskStateInput,
    actorId: string | null,
  ): Promise<TaskState>
  /**
   * Returns undefined when there is no such state. Throws
   * TaskStateNameTakenError like create. The caller keeps the rules of the
   * project and of the workflows the state is in; see ./routes.ts.
   */
  update(
    id: string,
    state: TaskStateInput,
    actorId: string,
  ): Promise<TaskState | undefined>
  /**
   * Takes the state out of every workflow, with the transitions from and
   * to it. Throws TaskStateInUseError when a task is in the state. The
   * caller keeps the rules, as for update.
   */
  delete(id: string): Promise<void>
}

export function createTaskStateRepository(db: Database): TaskStateRepository {
  function select() {
    return db
      .select({ ...getTableColumns(taskStates), taskCount: count(tasks.id) })
      .from(taskStates)
      .leftJoin(tasks, eq(tasks.stateId, taskStates.id))
      .groupBy(taskStates.id)
  }

  async function find(id: string) {
    const [state] = await select().where(eq(taskStates.id, id))
    return state
  }

  // The name of the index is set in ../db/schema.ts.
  function nameTaken(error: unknown, name: string) {
    return violatedUniqueConstraint(error) === 'task_states_project_name_unique'
      ? new TaskStateNameTakenError(name, { cause: error })
      : error
  }

  return {
    list(projectId) {
      return select()
        .where(
          projectId === undefined
            ? undefined
            : eq(taskStates.projectId, projectId),
        )
        .orderBy(...TASK_STATE_ORDER)
    },

    find,

    async create(projectId, state, actorId) {
      try {
        const [created] = await db
          .insert(taskStates)
          .values({
            ...state,
            projectId,
            createdBy: actorId,
            updatedBy: actorId,
          })
          .returning()
        return { ...created, taskCount: 0 }
      } catch (error) {
        throw nameTaken(error, state.name)
      }
    },

    async update(id, state, actorId) {
      try {
        await db
          .update(taskStates)
          .set({ ...state, updatedBy: actorId })
          .where(eq(taskStates.id, id))
      } catch (error) {
        throw nameTaken(error, state.name)
      }
      return find(id)
    },

    async delete(id) {
      try {
        await db.delete(taskStates).where(eq(taskStates.id, id))
      } catch (error) {
        if (violatedForeignKey(error) !== undefined) {
          throw new TaskStateInUseError(id, { cause: error })
        }
        throw error
      }
    },
  }
}
