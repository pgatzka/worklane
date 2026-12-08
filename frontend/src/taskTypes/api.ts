import { request } from '../api/http.ts'

// What a task type can look like. The backend accepts exactly these
// values, see TASK_TYPE_ICONS and TASK_TYPE_COLORS in its db/schema.ts.
export const TASK_TYPE_ICONS = [
  'square-check',
  'bug',
  'bookmark',
  'lightbulb',
  'zap',
  'flag',
  'star',
  'wrench',
  'file-text',
  'rocket',
  'flask-conical',
  'sparkles',
] as const

export const TASK_TYPE_COLORS = [
  'blue',
  'teal',
  'green',
  'amber',
  'red',
  'purple',
] as const

export type TaskTypeIconName = (typeof TASK_TYPE_ICONS)[number]
export type TaskTypeColor = (typeof TASK_TYPE_COLORS)[number]

export const TASK_TYPE_ICON_LABELS: Record<TaskTypeIconName, string> = {
  'square-check': 'Check mark',
  bug: 'Bug',
  bookmark: 'Bookmark',
  lightbulb: 'Light bulb',
  zap: 'Lightning',
  flag: 'Flag',
  star: 'Star',
  wrench: 'Wrench',
  'file-text': 'Document',
  rocket: 'Rocket',
  'flask-conical': 'Flask',
  sparkles: 'Sparkles',
}

export const TASK_TYPE_COLOR_LABELS: Record<TaskTypeColor, string> = {
  blue: 'Blue',
  teal: 'Teal',
  green: 'Green',
  amber: 'Amber',
  red: 'Red',
  purple: 'Purple',
}

/** A move that a workflow allows, from one of its states to another. */
export type Transition = {
  fromStateId: string
  toStateId: string
  /** When to make the move; empty for none. */
  description: string
}

/**
 * The task states a task of one type can be in, and how it moves between
 * them.
 */
export type Workflow = {
  /** The state a new task of the type gets; an open one of stateIds. */
  startStateId: string
  stateIds: string[]
  transitions: Transition[]
}

/** A kind of task that one project has, such as Task or Bug. */
export type TaskType = {
  id: string
  projectId: string
  name: string
  /** What the type is for; empty for none. */
  description: string
  color: TaskTypeColor
  icon: TaskTypeIconName
  /** How many tasks have the type; it can be deleted when this is 0. */
  taskCount: number
  workflow: Workflow
}

export type TaskTypeInput = Pick<
  TaskType,
  'name' | 'description' | 'color' | 'icon'
>

// The backend enforces the same limits.
export const TASK_TYPE_NAME_MAX_LENGTH = 50
/** For the description of a task type, a task state or a transition. */
export const NOTE_MAX_LENGTH = 500

/** Where the workflow of a task type is edited. */
export function workflowHref(type: Pick<TaskType, 'id' | 'projectId'>) {
  return `#projects/${type.projectId}/settings/workflows/${type.id}`
}

export function byTypeName(a: TaskType, b: TaskType) {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
}

/** All task types by name, or only the types of the given project. */
export function listTaskTypes(projectId?: string): Promise<TaskType[]> {
  return request(
    projectId ? `/api/task-types?projectId=${projectId}` : '/api/task-types',
  )
}

export function createTaskType(
  projectId: string,
  type: TaskTypeInput,
): Promise<TaskType> {
  return request('/api/task-types', {
    method: 'POST',
    body: { projectId, ...type },
  })
}

export function changeTaskType(
  id: string,
  type: TaskTypeInput,
): Promise<TaskType> {
  return request(`/api/task-types/${id}`, { method: 'PATCH', body: type })
}

/**
 * Replaces the workflow of a type. Fails with the code state_in_use when a
 * task of the type is in a state that the workflow would lose.
 */
export function changeWorkflow(
  id: string,
  workflow: Workflow,
): Promise<TaskType> {
  return request(`/api/task-types/${id}/workflow`, {
    method: 'PUT',
    body: workflow,
  })
}

/** Fails with the code in_use when a task has the type. */
export function deleteTaskType(id: string): Promise<void> {
  return request(`/api/task-types/${id}`, { method: 'DELETE' })
}
