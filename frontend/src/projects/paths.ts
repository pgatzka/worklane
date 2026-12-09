import { path } from '../api/http.ts'

/** The addresses of the pages of a project. */
export const projectPath = (projectKey: string) => path`/projects/${projectKey}`

export const projectSettingsPath = (projectKey: string) =>
  path`/projects/${projectKey}/settings`

export const taskPath = (projectKey: string, taskKey: string) =>
  path`/projects/${projectKey}/tasks/${taskKey}`

export const workflowPath = (projectKey: string, typeKey: string) =>
  path`/projects/${projectKey}/settings/workflows/${typeKey}`
