import { request } from '../api/http.ts'

// What a task state can stand for, from not started to finished. The
// backend accepts exactly these values, see TASK_STATE_TYPES in its
// db/schema.ts.
export const TASK_STATE_TYPES = ['open', 'in_progress', 'done'] as const

export type TaskStateType = (typeof TASK_STATE_TYPES)[number]

export const TASK_STATE_TYPE_LABELS: Record<TaskStateType, string> = {
  open: 'Open',
  in_progress: 'In progress',
  done: 'Done',
}

/** A state that the tasks of one project can be in, such as In review. */
export type TaskState = {
  id: string
  projectId: string
  name: string
  /** What the state means; empty for none. */
  description: string
  type: TaskStateType
  /** How many tasks are in the state; it can be deleted when this is 0. */
  taskCount: number
}

export type TaskStateInput = Pick<TaskState, 'name' | 'description' | 'type'>

// The backend enforces the same limit.
export const TASK_STATE_NAME_MAX_LENGTH = 50

/** The order of the backend: from open to done, then by name. */
export function byStateOrder(a: TaskState, b: TaskState) {
  return (
    TASK_STATE_TYPES.indexOf(a.type) - TASK_STATE_TYPES.indexOf(b.type) ||
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  )
}

/** All task states in order, or only the states of the given project. */
export function listTaskStates(projectId?: string): Promise<TaskState[]> {
  return request(
    projectId ? `/api/task-states?projectId=${projectId}` : '/api/task-states',
  )
}

export function createTaskState(
  projectId: string,
  state: TaskStateInput,
): Promise<TaskState> {
  return request('/api/task-states', {
    method: 'POST',
    body: { projectId, ...state },
  })
}

/**
 * Fails when the type changes and something would lose a state it needs:
 * with the code is_start when a workflow starts with the state, last_done
 * when it is the only done state of the project or of a workflow, and
 * last_open when it is the only open state of the project.
 */
export function changeTaskState(
  id: string,
  state: TaskStateInput,
): Promise<TaskState> {
  return request(`/api/task-states/${id}`, { method: 'PATCH', body: state })
}

/**
 * Takes the state out of every workflow as well. Fails with the code
 * in_use when a task is in the state, and with is_start, last_done or
 * last_open like changeTaskState.
 */
export function deleteTaskState(id: string): Promise<void> {
  return request(`/api/task-states/${id}`, { method: 'DELETE' })
}
