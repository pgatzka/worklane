import { Star } from 'lucide-react'
import type { Project } from './api.ts'

type Props = {
  project: Project
  onToggle: (project: Project) => void
}

export default function FavoriteButton({ project, onToggle }: Props) {
  const label = project.favorite
    ? `Remove ${project.name} from your favorites`
    : `Add ${project.name} to your favorites`

  return (
    <button
      type="button"
      className="btn btn-ghost btn-icon favorite-button"
      aria-pressed={project.favorite}
      aria-label={label}
      title={label}
      onClick={() => onToggle(project)}
    >
      <Star aria-hidden="true" />
    </button>
  )
}
