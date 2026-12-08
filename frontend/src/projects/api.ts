import { request } from '../api/http.ts'

export type Project = {
  id: string
  /** Short unique code of uppercase letters and digits, such as WEB. */
  key: string
  name: string
  description: string
  /** Whether the signed-in account has marked it as a favorite. */
  favorite: boolean
  createdAt: string
}

export type NewProject = Pick<Project, 'key' | 'name' | 'description'>

// The backend enforces the same limits.
export const KEY_MAX_LENGTH = 5
export const NAME_MAX_LENGTH = 100
export const DESCRIPTION_MAX_LENGTH = 5000

export function projectHref(project: Pick<Project, 'id'>) {
  return `#projects/${project.id}`
}

export function projectSettingsHref(project: Pick<Project, 'id'>) {
  return `#projects/${project.id}/settings`
}

export function listProjects(): Promise<Project[]> {
  return request('/api/projects')
}

export function createProject(project: NewProject): Promise<Project> {
  return request('/api/projects', { method: 'POST', body: project })
}

export function changeProject(
  id: string,
  change: Pick<Project, 'description'>,
): Promise<Project> {
  return request(`/api/projects/${id}`, { method: 'PATCH', body: change })
}

export function setProjectFavorite(
  id: string,
  favorite: boolean,
): Promise<Project> {
  return request(
    `/api/projects/${id}/${favorite ? 'favorite' : 'unfavorite'}`,
    {
      method: 'POST',
    },
  )
}
