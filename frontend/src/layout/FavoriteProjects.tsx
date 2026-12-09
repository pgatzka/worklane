import { Folder } from 'lucide-react'
import { useId } from 'react'
import { NavLink } from 'react-router'
import { projectPath } from '../projects/paths.ts'
import { useProjects } from '../projects/useProjects.ts'

/** The part of the navigation with the projects the account has starred. */
export default function FavoriteProjects() {
  const headingId = useId()
  const { data: projects } = useProjects()
  // A failed load is shown by the pages; here is no room for it.
  if (!projects) {
    return null
  }
  const favorites = projects.filter((project) => project.favorite)
  return (
    <section className="sidebar-section" aria-labelledby={headingId}>
      <h2 id={headingId} className="sidebar-heading">
        Favorite projects
      </h2>
      {favorites.length === 0 ? (
        <p className="sidebar-hint">Star a project to keep it here.</p>
      ) : (
        <ul className="sidebar-list">
          {favorites.map((project) => (
            <li key={project.key}>
              <NavLink
                className="sidebar-link"
                to={projectPath(project.key)}
                title={project.name}
              >
                <Folder aria-hidden="true" />
                <span className="sidebar-link-text">{project.name}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
