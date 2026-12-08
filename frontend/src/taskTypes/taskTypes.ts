import { path, request } from '../api/http.ts'
import { projectResource, useProjectChange } from '../api/projectResource.ts'
import type { TaskType, Workflow } from '../api/types.ts'

type TaskTypeInput = Pick<TaskType, 'name' | 'description' | 'color' | 'icon'>

export const {
  useList: useTaskTypes,
  useSave: useSaveTaskType,
  useDelete: useDeleteTaskType,
} = projectResource<TaskType, TaskTypeInput>('task-types')

export function useChangeWorkflow(projectKey: string, typeKey: string) {
  return useProjectChange(projectKey, (workflow: Workflow) =>
    request<TaskType>(path`/api/task-types/${typeKey}/workflow`, {
      method: 'PUT',
      body: workflow,
    }),
  )
}
