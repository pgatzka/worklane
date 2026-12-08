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
import type { TaskTypeIconName } from '../api/types.ts'

type Drawing = { label: string; Icon: LucideIcon }

const drawings: Record<TaskTypeIconName, Drawing> = {
  square_check: { label: 'Check mark', Icon: SquareCheck },
  bug: { label: 'Bug', Icon: Bug },
  bookmark: { label: 'Bookmark', Icon: Bookmark },
  lightbulb: { label: 'Light bulb', Icon: Lightbulb },
  zap: { label: 'Lightning', Icon: Zap },
  flag: { label: 'Flag', Icon: Flag },
  star: { label: 'Star', Icon: Star },
  wrench: { label: 'Wrench', Icon: Wrench },
  file_text: { label: 'Document', Icon: FileText },
  rocket: { label: 'Rocket', Icon: Rocket },
  flask_conical: { label: 'Flask', Icon: FlaskConical },
  sparkles: { label: 'Sparkles', Icon: Sparkles },
}

/** A newer backend can send an icon that this page cannot draw yet. */
export function typeDrawing(icon: TaskTypeIconName): Drawing {
  return (
    (drawings[icon] as Drawing | undefined) ?? {
      label: icon,
      Icon: SquareCheck,
    }
  )
}
