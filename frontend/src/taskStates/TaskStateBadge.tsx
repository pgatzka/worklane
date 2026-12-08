import { TASK_STATE_TYPE_LABELS } from './api.ts'
import type { TaskStateType } from './api.ts'

// Not started is neutral, work under way has the accent, finished is green.
const TONES: Record<TaskStateType, string> = {
  open: 'badge',
  in_progress: 'badge badge-primary',
  done: 'badge badge-success',
}

type Props = {
  type: TaskStateType
  /** The text; without it the name of the type. */
  children?: string
}

/** What a task state stands for, as a colored label. */
export default function TaskStateBadge({ type, children }: Props) {
  return (
    <span className={TONES[type]}>
      {children ?? TASK_STATE_TYPE_LABELS[type]}
    </span>
  )
}
