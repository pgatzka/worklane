import { request } from '../api/http.ts'

export type Task = {
  id: string
  /** Every task belongs to one project. */
  projectId: string
  /** The id of a task type of that project. */
  typeId: string
  title: string
  description: string
  createdAt: string
}

export type NewTask = Pick<
  Task,
  'projectId' | 'typeId' | 'title' | 'description'
>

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
