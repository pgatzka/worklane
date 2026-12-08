import { request } from '../api/http.ts'
import type { User } from '../auth/api.ts'

export type Task = {
  id: string
  /**
   * The key of the project, a hyphen and the number of the task in it,
   * such as WEB-12. No other task has or gets it, and it never changes.
   */
  key: string
  /** Every task belongs to one project. */
  projectId: string
  /** The id of a task type of that project. */
  typeId: string
  /** The id of a state in the workflow of that type. */
  stateId: string
  title: string
  description: string
  /** The id of the user the task is assigned to; null when it is nobody. */
  assigneeId: string | null
  createdAt: string
}

/**
 * A user as a task names them. Only an active one can get a task; one who
 * is not may still have some.
 */
export type Assignee = Pick<
  User,
  'id' | 'username' | 'active' | 'avatarIcon' | 'avatarColor'
>

/** A new task gets the start state of the workflow of its type. */
export type NewTask = Pick<
  Task,
  'projectId' | 'typeId' | 'title' | 'description'
>

/** Who created or last changed something. */
export type Person = { id: string; username: string }

/** A task with what only its own page shows. null: the system did it. */
export type TaskDetail = Task & {
  createdBy: Person | null
  updatedAt: string
  updatedBy: Person | null
}

export type TaskChanges = Partial<
  Pick<Task, 'typeId' | 'stateId' | 'title' | 'description' | 'assigneeId'>
>

/** The address of the page of a task. */
export function taskHref(task: Pick<Task, 'id' | 'projectId'>) {
  return `#projects/${task.projectId}/tasks/${task.id}`
}

// The backend enforces the same limits.
export const TITLE_MAX_LENGTH = 200
export const DESCRIPTION_MAX_LENGTH = 5000

/** All tasks, or only the tasks of the given project. */
export function listTasks(projectId?: string): Promise<Task[]> {
  return request(projectId ? `/api/tasks?projectId=${projectId}` : '/api/tasks')
}

export function createTask(task: NewTask): Promise<Task> {
  return request('/api/tasks', { method: 'POST', body: task })
}

/** Every account, by username. */
export function listAssignees(): Promise<Assignee[]> {
  return request('/api/assignees')
}

/** Fails with the status 404 when there is no such task. */
export function getTask(id: string): Promise<TaskDetail> {
  return request(`/api/tasks/${id}`)
}

/**
 * Changes the given fields of a task. A new state fails with the code
 * not_allowed when the workflow of the type has no transition from the
 * state of the task to that one. A new type puts the task into the start
 * state of its workflow, so it cannot be sent together with a state. A
 * new assignee fails with the code unknown_assignee when the account is
 * not active.
 */
export function updateTask(
  id: string,
  changes: TaskChanges,
): Promise<TaskDetail> {
  return request(`/api/tasks/${id}`, { method: 'PATCH', body: changes })
}

/** Moves a task to another state; see updateTask. */
export function moveTask(id: string, stateId: string): Promise<TaskDetail> {
  return updateTask(id, { stateId })
}

export function deleteTask(id: string): Promise<void> {
  return request(`/api/tasks/${id}`, { method: 'DELETE' })
}
