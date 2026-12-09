import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query'
import type { components } from '../api/generated/schema.ts'
import { path, request } from '../api/http.ts'
import {
  allTasksQueryKey,
  projectQueryKey,
  useProjectChange,
} from '../api/projectResource.ts'
import type { Account, TaskDetails, TaskPage } from '../api/types.ts'

type Schemas = components['schemas']

/** null stands for nobody, which the generated type does not know. */
type TaskChange = Omit<Schemas['ChangeTaskRequest'], 'assignee'> & {
  assignee?: { account: string | null }
}

/** The tasks of a project, or of all projects, newest first and in parts. */
export function useTasks(projectKey: string | undefined) {
  return useInfiniteQuery({
    queryKey: projectKey
      ? [...projectQueryKey(projectKey), 'tasks']
      : allTasksQueryKey,
    queryFn: ({ signal, pageParam }) => {
      const query = new URLSearchParams()
      if (projectKey) {
        query.set('project', projectKey)
      }
      if (pageParam) {
        query.set('cursor', pageParam)
      }
      return request<TaskPage>(`/api/tasks?${query}`, { signal })
    },
    initialPageParam: '',
    getNextPageParam: (page) => page.next,
  })
}

export function useTask(projectKey: string, taskKey: string) {
  return useQuery({
    queryKey: [...projectQueryKey(projectKey), 'task', taskKey],
    queryFn: ({ signal }) =>
      request<TaskDetails>(path`/api/tasks/${taskKey}`, { signal }),
  })
}

/** Every account, for the picker of the assignee. */
export function useAssignees() {
  return useQuery({
    queryKey: ['assignees'],
    queryFn: ({ signal }) => request<Account[]>('/api/assignees', { signal }),
    placeholderData: keepPreviousData,
  })
}

export function useCreateTask(projectKey: string) {
  return useProjectChange(
    projectKey,
    (task: Omit<Schemas['CreateTaskRequest'], 'project'>) =>
      request<TaskDetails>('/api/tasks', {
        method: 'POST',
        body: { ...task, project: projectKey },
      }),
  )
}

export function useChangeTask(projectKey: string, taskKey: string) {
  return useProjectChange(projectKey, (change: TaskChange) =>
    request<TaskDetails>(path`/api/tasks/${taskKey}`, {
      method: 'PATCH',
      body: change,
    }),
  )
}

export function useDeleteTask(projectKey: string, taskKey: string) {
  return useProjectChange(projectKey, () =>
    request<void>(path`/api/tasks/${taskKey}`, { method: 'DELETE' }),
  )
}
