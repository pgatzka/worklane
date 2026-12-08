import type { TaskStateType } from '../api/types.ts'
import { stateTypeLabels } from './stateTypes.ts'

// Not started is neutral, work under way has the accent, finished is green.
const tones: Record<TaskStateType, string> = {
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
    <span className={tones[type]}>{children ?? stateTypeLabels[type]}</span>
  )
}
