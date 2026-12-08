import { request } from '../api/http.ts'

export type Task = {
  id: string
  title: string
  description: string
  createdAt: string
}

export type NewTask = Pick<Task, 'title' | 'description'>

// The backend enforces the same limits.
export const TITLE_MAX_LENGTH = 200
export const DESCRIPTION_MAX_LENGTH = 5000

export function listTasks(): Promise<Task[]> {
  return request('/api/tasks')
}

export function createTask(task: NewTask): Promise<Task> {
  return request('/api/tasks', { method: 'POST', body: task })
}
