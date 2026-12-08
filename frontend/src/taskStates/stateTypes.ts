import type { TaskStateType } from '../api/types.ts'

export const stateTypeLabels: Record<TaskStateType, string> = {
  open: 'Open',
  in_progress: 'In progress',
  done: 'Done',
}

export const stateTypeHints: Record<TaskStateType, string> = {
  open: 'Work on the task has not started.',
  in_progress: 'Somebody is working on the task.',
  done: 'The task is finished.',
}
