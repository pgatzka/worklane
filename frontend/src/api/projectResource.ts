import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { path, request } from './http.ts'

/** Everything that was loaded about a project is below this key. */
export const projectQueryKey = (projectKey: string) => ['project', projectKey]

/**
 * Changes something in a project. Everything about the project is loaded
 * again afterwards, because its parts depend on each other; the change is
 * pending until that is done.
 */
export function useProjectChange<Variables, Answer = unknown>(
  projectKey: string,
  send: (variables: Variables) => Promise<Answer>,
) {
  const queryClient = useQueryClient()
  const reload = () =>
    queryClient.invalidateQueries({ queryKey: projectQueryKey(projectKey) })
  return useMutation({
    mutationFn: send,
    onSuccess: reload,
    // A refusal can mean that someone else has changed the project.
    onError: () => void reload(),
  })
}

/** The hooks for something that a project has a list of. */
export function projectResource<Entry, Input extends object>(name: string) {
  return {
    useList: (projectKey: string) =>
      useQuery({
        queryKey: [...projectQueryKey(projectKey), name],
        queryFn: ({ signal }) =>
          request<Entry[]>(`/api/${name}${path`?project=${projectKey}`}`, {
            signal,
          }),
      }),

    /** Changes the entry with the key, or creates one without a key. */
    useSave: (projectKey: string, key?: string) =>
      useProjectChange(projectKey, (input: Input) =>
        key === undefined
          ? request(`/api/${name}`, {
              method: 'POST',
              body: { ...input, project: projectKey },
            })
          : request(`/api/${name}${path`/${key}`}`, {
              method: 'PATCH',
              body: input,
            }),
      ),

    useDelete: (projectKey: string) =>
      useProjectChange(projectKey, (key: string) =>
        request(`/api/${name}${path`/${key}`}`, { method: 'DELETE' }),
      ),
  }
}
