import { projectResource } from '../api/projectResource.ts'
import type { TaskState } from '../api/types.ts'

export type TaskStateInput = Pick<TaskState, 'name' | 'description' | 'type'>

export const {
  useList: useTaskStates,
  useSave: useSaveTaskState,
  useDelete: useDeleteTaskState,
} = projectResource<TaskState, TaskStateInput>('task-states')

/**
 * Why a state has to stay, as far as the list shows it: a project keeps at
 * least one open and one done state. The backend knows the other rules.
 */
export function neededReason(state: TaskState, states: TaskState[]) {
  const alone =
    state.type !== 'in_progress' &&
    states.filter(({ type }) => type === state.type).length === 1
  return alone ? `The only ${state.type} state; a project needs one` : undefined
}
