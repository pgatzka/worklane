import type { TaskType } from '../api/types.ts'
import './TaskTypeIcon.css'
import { typeDrawing } from './typeIcons.ts'

type Props = {
  type: Pick<TaskType, 'icon' | 'color'>
  /** The name of the type, where it is not written beside the icon. */
  label?: string
}

/** The icon of a task type on its color. */
export default function TaskTypeIcon({ type, label }: Props) {
  const { Icon } = typeDrawing(type.icon)
  return (
    <span
      className="type-icon"
      data-color={type.color}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      title={label}
    >
      <Icon aria-hidden="true" />
    </span>
  )
}
