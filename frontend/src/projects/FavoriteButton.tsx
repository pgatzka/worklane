import { Star } from 'lucide-react'
import { errorText } from '../api/errors.ts'
import type { Project } from '../api/types.ts'
import { showNotice } from '../shared/noticeStore.ts'
import './FavoriteButton.css'
import { useSetFavorite } from './useProjects.ts'

type Props = { project: Project }

/** Shows the change at once and blocks the next one until it is saved. */
export default function FavoriteButton({ project }: Props) {
  const { mutate, variables, isPending } = useSetFavorite(project.key)
  const favorite = isPending ? variables : project.favorite
  const label = favorite
    ? `Remove ${project.name} from your favorites`
    : `Add ${project.name} to your favorites`

  function toggle() {
    if (!isPending) {
      mutate(!favorite, {
        onError: (error) =>
          showNotice(`Could not change the favorite. ${errorText(error)}`),
      })
    }
  }

  return (
    <button
      type="button"
      className="btn btn-ghost btn-icon favorite-button"
      aria-pressed={favorite}
      // Not disabled, which would take the focus away.
      aria-disabled={isPending}
      aria-label={label}
      title={label}
      onClick={toggle}
    >
      <Star aria-hidden="true" />
    </button>
  )
}
