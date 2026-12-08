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

/** A kind of task that one project has, such as Task or Bug. */
export type TaskType = {
  id: string
  projectId: string
  name: string
  color: TaskTypeColor
  icon: TaskTypeIconName
  /** How many tasks have the type; it can be deleted when this is 0. */
  taskCount: number
}

export type TaskTypeInput = Pick<TaskType, 'name' | 'color' | 'icon'>

// The backend enforces the same limit.
export const TASK_TYPE_NAME_MAX_LENGTH = 50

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

/** Fails with the code in_use when a task has the type. */
export function deleteTaskType(id: string): Promise<void> {
  return request(`/api/task-types/${id}`, { method: 'DELETE' })
}
