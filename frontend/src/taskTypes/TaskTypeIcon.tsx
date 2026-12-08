import {
  Bookmark,
  Bug,
  FileText,
  Flag,
  FlaskConical,
  Lightbulb,
  Rocket,
  Sparkles,
  SquareCheck,
  Star,
  Wrench,
  Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { TaskType, TaskTypeIconName } from './api.ts'

const icons: Record<TaskTypeIconName, LucideIcon> = {
  'square-check': SquareCheck,
  bug: Bug,
  bookmark: Bookmark,
  lightbulb: Lightbulb,
  zap: Zap,
  flag: Flag,
  star: Star,
  wrench: Wrench,
  'file-text': FileText,
  rocket: Rocket,
  'flask-conical': FlaskConical,
  sparkles: Sparkles,
}

export function TaskTypeGlyph({ icon }: { icon: TaskTypeIconName }) {
  const Icon = icons[icon]
  return <Icon aria-hidden="true" />
}

type Props = {
  type: Pick<TaskType, 'icon' | 'color'>
  /** The name of the type, where it is not written beside the icon. */
  label?: string
}

/** The icon of a task type on its color. */
export default function TaskTypeIcon({ type, label }: Props) {
  return (
    <span
      className="type-icon"
      data-color={type.color}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      title={label}
    >
      <TaskTypeGlyph icon={type.icon} />
    </span>
  )
}
