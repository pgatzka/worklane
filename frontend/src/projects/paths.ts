import { path } from '../api/http.ts'

/** The addresses of the pages of a project. */
export const projectPath = (projectKey: string) => path`/projects/${projectKey}`

export const projectSettingsPath = (projectKey: string) =>
  path`/projects/${projectKey}/settings`
