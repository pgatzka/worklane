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

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`)
  }
  return (await response.json()) as T
}

export async function listTasks(): Promise<Task[]> {
  return readJson(await fetch('/api/tasks'))
}

export async function createTask(task: NewTask): Promise<Task> {
  return readJson(
    await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(task),
    }),
  )
}
