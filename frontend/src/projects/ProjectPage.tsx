import { Settings } from 'lucide-react'
import { Link } from 'react-router'
import BackLink from '../layout/BackLink.tsx'
import { usePageTitle } from '../shared/usePageTitle.ts'
import FavoriteButton from './FavoriteButton.tsx'
import { projectSettingsPath } from './paths.ts'
import ProjectCode from './ProjectCode.tsx'
import './ProjectPage.css'
import { useProject } from './useProject.ts'

export default function ProjectPage() {
  const project = useProject()
  usePageTitle(project.name)
  return (
    <div className="page">
      <header className="project-header">
        <BackLink to="/projects">Projects</BackLink>
        <div className="project-title">
          <h1>{project.name}</h1>
          <ProjectCode code={project.code} />
          <FavoriteButton project={project} />
          <Link
            className="btn btn-ghost project-settings-link"
            to={projectSettingsPath(project.key)}
          >
            <Settings aria-hidden="true" />
            Settings
          </Link>
        </div>
        {project.description && (
          <p className="project-description">{project.description}</p>
        )}
      </header>
    </div>
  )
}
