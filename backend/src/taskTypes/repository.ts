import {
  and,
  asc,
  count,
  eq,
  getTableColumns,
  inArray,
  ne,
  not,
  notInArray,
  sql,
} from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { violatedForeignKey, violatedUniqueConstraint } from '../db/errors.ts'
import {
  tasks,
  taskStates,
  taskTypes,
  workflowStates,
  workflowTransitions,
} from '../db/schema.ts'
import { TASK_STATE_ORDER } from '../taskStates/repository.ts'
import type { TaskStateType } from '../taskStates/repository.ts'

/** A move that a workflow allows, from one of its states to another. */
export type Transition = {
  fromStateId: string
  toStateId: string
  /** When to make the move; empty for none. */
  description: string
}

/**
 * The states a task of one type can be in, and how it moves between them.
 */
export type Workflow = {
  /** The state a new task of the type gets; one of stateIds. */
  startStateId: string
  stateIds: string[]
  transitions: Transition[]
}

/** A task type with its workflow and the number of tasks that have it. */
export type TaskType = typeof taskTypes.$inferSelect & {
  taskCount: number
  workflow: Workflow
}

/** What an account can set on a task type, apart from its workflow. */
export type TaskTypeInput = Pick<
  TaskType,
  'name' | 'description' | 'color' | 'icon'
>

/** What every new project starts with. */
export const STARTER_TASK_TYPE: TaskTypeInput = {
  name: 'Task',
  description: '',
  color: 'blue',
  icon: 'square-check',
}

/**
 * The workflow a new task type gets: every given state, every move between
 * them, and the first open state as the start. states are the states of
 * the project in the order of a list; one of them must be open.
 */
export function starterWorkflow(
  states: { id: string; type: TaskStateType }[],
): Workflow {
  const start = states.find((state) => state.type === 'open')
  if (!start) {
    // Every project has an open state; see ../taskStates/routes.ts.
    throw new Error('There is no open state to start a workflow with')
  }
  return {
    startStateId: start.id,
    stateIds: states.map((state) => state.id),
    transitions: states.flatMap((from) =>
      states
        .filter((to) => to !== from)
        .map((to) => ({
          fromStateId: from.id,
          toStateId: to.id,
          description: '',
        })),
    ),
  }
}

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]

/** Stores the workflow of a type that has none yet. */
export async function insertWorkflow(
  tx: Transaction,
  typeId: string,
  workflow: Workflow,
  actorId: string | null,
) {
  const by = { createdBy: actorId, updatedBy: actorId }
  await tx.insert(workflowStates).values(
    workflow.stateIds.map((stateId) => ({
      typeId,
      stateId,
      isStart: stateId === workflow.startStateId,
      ...by,
    })),
  )
  if (workflow.transitions.length > 0) {
    await tx.insert(workflowTransitions).values(
      workflow.transitions.map((transition) => ({
        ...transition,
        typeId,
        ...by,
      })),
    )
  }
}

export class TaskTypeNameTakenError extends Error {}
export class TaskTypeInUseError extends Error {}
export class WorkflowStateInUseError extends Error {}

export type TaskTypeRepository = {
  /** By name. With projectId, only the types of that project. */
  list(projectId?: string): Promise<TaskType[]>
  /** Returns undefined when there is no such type. */
  find(id: string): Promise<TaskType | undefined>
  /**
   * projectId must be the id of an existing project. actorId is the user
   * who creates the type, or null for the system. The type gets the
   * starterWorkflow of the states the project has. Throws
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
  /**
   * Replaces the workflow of a type. Returns undefined when there is no
   * such type. actorId is the user who changes it, or null for the system.
   * The caller keeps the rules of a workflow; see ./routes.ts. Throws
   * WorkflowStateInUseError when a task of the type is in a state that the
   * workflow no longer has.
   */
  setWorkflow(
    id: string,
    workflow: Workflow,
    actorId: string | null,
  ): Promise<TaskType | undefined>
  /** Throws TaskTypeInUseError when a task has the type. */
  delete(id: string): Promise<void>
}

function transitionKey(transition: Omit<Transition, 'description'>) {
  return `${transition.fromStateId} ${transition.toStateId}`
}

export function createTaskTypeRepository(db: Database): TaskTypeRepository {
  function select() {
    return db
      .select({ ...getTableColumns(taskTypes), taskCount: count(tasks.id) })
      .from(taskTypes)
      .leftJoin(tasks, eq(tasks.typeId, taskTypes.id))
      .groupBy(taskTypes.id)
  }

  type Row = Awaited<ReturnType<typeof select>>[number]

  async function withWorkflows(types: Row[]): Promise<TaskType[]> {
    if (types.length === 0) {
      return []
    }
    const typeIds = types.map((type) => type.id)
    const [states, transitions] = await Promise.all([
      db
        .select({
          typeId: workflowStates.typeId,
          stateId: workflowStates.stateId,
          isStart: workflowStates.isStart,
        })
        .from(workflowStates)
        .where(inArray(workflowStates.typeId, typeIds))
        .orderBy(asc(workflowStates.stateId)),
      db
        .select({
          typeId: workflowTransitions.typeId,
          fromStateId: workflowTransitions.fromStateId,
          toStateId: workflowTransitions.toStateId,
          description: workflowTransitions.description,
        })
        .from(workflowTransitions)
        .where(inArray(workflowTransitions.typeId, typeIds))
        .orderBy(
          asc(workflowTransitions.fromStateId),
          asc(workflowTransitions.toStateId),
        ),
    ])
    return types.map((type) => {
      const own = states.filter((state) => state.typeId === type.id)
      const start = own.find((state) => state.isStart)
      if (!start) {
        // Every workflow has a start state; see ./routes.ts.
        throw new Error(`Task type ${type.id} has no start state`)
      }
      return {
        ...type,
        workflow: {
          startStateId: start.stateId,
          stateIds: own.map((state) => state.stateId),
          transitions: transitions
            .filter((transition) => transition.typeId === type.id)
            .map(({ fromStateId, toStateId, description }) => ({
              fromStateId,
              toStateId,
              description,
            })),
        },
      }
    })
  }

  async function find(id: string) {
    const [type] = await withWorkflows(
      await select().where(eq(taskTypes.id, id)),
    )
    return type
  }

  // The name of the index is set in ../db/schema.ts.
  function nameTaken(error: unknown, name: string) {
    return violatedUniqueConstraint(error) === 'task_types_project_name_unique'
      ? new TaskTypeNameTakenError(name, { cause: error })
      : error
  }

  return {
    async list(projectId) {
      return withWorkflows(
        await select()
          .where(
            projectId === undefined
              ? undefined
              : eq(taskTypes.projectId, projectId),
          )
          .orderBy(asc(sql`lower(${taskTypes.name})`), asc(taskTypes.id)),
      )
    },

    find,

    async create(projectId, type, actorId) {
      try {
        return await db.transaction(async (tx) => {
          const [created] = await tx
            .insert(taskTypes)
            .values({
              ...type,
              projectId,
              createdBy: actorId,
              updatedBy: actorId,
            })
            .returning()
          const states = await tx
            .select({ id: taskStates.id, type: taskStates.type })
            .from(taskStates)
            .where(eq(taskStates.projectId, projectId))
            .orderBy(...TASK_STATE_ORDER)
          const workflow = starterWorkflow(states)
          await insertWorkflow(tx, created.id, workflow, actorId)
          return { ...created, taskCount: 0, workflow }
        })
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

    // Changes only the rows that differ, so the others keep who created
    // and last changed them.
    async setWorkflow(id, workflow, actorId) {
      const ofType = eq(workflowStates.typeId, id)
      try {
        await db.transaction(async (tx) => {
          // The transitions of a state that leaves go with it. This fails
          // when a task of the type is in such a state.
          await tx
            .delete(workflowStates)
            .where(
              and(
                ofType,
                notInArray(workflowStates.stateId, workflow.stateIds),
              ),
            )
          // First take the mark away: a workflow has only one start state.
          await tx
            .update(workflowStates)
            .set({ isStart: false, updatedBy: actorId })
            .where(
              and(
                ofType,
                workflowStates.isStart,
                ne(workflowStates.stateId, workflow.startStateId),
              ),
            )
          await tx
            .insert(workflowStates)
            .values(
              workflow.stateIds.map((stateId) => ({
                typeId: id,
                stateId,
                createdBy: actorId,
                updatedBy: actorId,
              })),
            )
            .onConflictDoNothing()
          await tx
            .update(workflowStates)
            .set({ isStart: true, updatedBy: actorId })
            .where(
              and(
                ofType,
                eq(workflowStates.stateId, workflow.startStateId),
                not(workflowStates.isStart),
              ),
            )

          const existing = await tx
            .select()
            .from(workflowTransitions)
            .where(eq(workflowTransitions.typeId, id))
          const wanted = new Map(
            workflow.transitions.map((transition) => [
              transitionKey(transition),
              transition,
            ]),
          )
          const gone = existing.filter(
            (transition) => !wanted.has(transitionKey(transition)),
          )
          if (gone.length > 0) {
            await tx.delete(workflowTransitions).where(
              inArray(
                workflowTransitions.id,
                gone.map((transition) => transition.id),
              ),
            )
          }
          for (const transition of existing) {
            const description = wanted.get(
              transitionKey(transition),
            )?.description
            if (
              description !== undefined &&
              description !== transition.description
            ) {
              await tx
                .update(workflowTransitions)
                .set({ description, updatedBy: actorId })
                .where(eq(workflowTransitions.id, transition.id))
            }
          }
          const had = new Set(existing.map(transitionKey))
          const added = workflow.transitions.filter(
            (transition) => !had.has(transitionKey(transition)),
          )
          if (added.length > 0) {
            await tx.insert(workflowTransitions).values(
              added.map((transition) => ({
                ...transition,
                typeId: id,
                createdBy: actorId,
                updatedBy: actorId,
              })),
            )
          }
        })
      } catch (error) {
        // The name of the foreign key is set in ../db/schema.ts.
        if (violatedForeignKey(error) === 'tasks_workflow_state') {
          throw new WorkflowStateInUseError(id, { cause: error })
        }
        throw error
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
