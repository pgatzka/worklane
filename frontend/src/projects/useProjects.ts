import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { components } from '../api/generated/schema.ts'
import { path, request } from '../api/http.ts'
import type { Project } from '../api/types.ts'
import { useChange } from '../api/useChange.ts'

const projectsKey = ['projects']

/** All projects by name. */
export function useProjects() {
  return useQuery({
    queryKey: projectsKey,
    queryFn: ({ signal }) => request<Project[]>('/api/projects', { signal }),
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()
  return useChange({
    mutationFn: (project: components['schemas']['CreateProjectRequest']) =>
      request<Project>('/api/projects', { method: 'POST', body: project }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectsKey }),
  })
}

export function useChangeProject(projectKey: string) {
  const queryClient = useQueryClient()
  return useChange({
    mutationFn: (change: components['schemas']['ChangeProjectRequest']) =>
      request<Project>(path`/api/projects/${projectKey}`, {
        method: 'PATCH',
        body: change,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectsKey }),
  })
}

export function useDeleteProject(projectKey: string) {
  const queryClient = useQueryClient()
  return useChange({
    mutationFn: () =>
      request<void>(path`/api/projects/${projectKey}`, { method: 'DELETE' }),
    // Not waited for: the page of the project is left first.
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: projectsKey }),
  })
}

export function useSetFavorite(projectKey: string) {
  const queryClient = useQueryClient()
  return useChange({
    mutationFn: (favorite: boolean) =>
      request<void>(path`/api/projects/${projectKey}/favorite`, {
        method: favorite ? 'PUT' : 'DELETE',
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectsKey }),
  })
}
