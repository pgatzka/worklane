import { Link } from 'react-router'
import type { Project } from '../api/types.ts'
import FavoriteButton from './FavoriteButton.tsx'
import { projectPath } from './paths.ts'
import ProjectCode from './ProjectCode.tsx'
import './ProjectList.css'

type Props = { projects: Project[] }

export default function ProjectList({ projects }: Props) {
  if (projects.length === 0) {
    return (
      <div className="empty">
        <h3>No projects yet</h3>
        <p>
          Create your first project with the form. Tasks are added to a project.
        </p>
      </div>
    )
  }
  return (
    <ul className="card list">
      {projects.map((project) => (
        <li key={project.key} className="list-item project-item">
          <FavoriteButton project={project} />
          <div className="project-item-text">
            <h3 className="project-item-name">
              <Link to={projectPath(project.key)}>{project.name}</Link>
              <ProjectCode code={project.code} />
            </h3>
            {project.description && (
              <p className="project-item-description">{project.description}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
