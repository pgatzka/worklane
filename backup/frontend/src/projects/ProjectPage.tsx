import { ChevronLeft, Settings } from 'lucide-react'
import { TaskBoard } from '../tasks/TasksPage.tsx'
import { projectSettingsHref } from './api.ts'
import type { Project } from './api.ts'
import FavoriteButton from './FavoriteButton.tsx'
import './ProjectsPage.css'

type Props = {
  /** undefined: there is no project with the id in the address. */
  project: Project | undefined
  projects: Project[]
  onToggleFavorite: (project: Project) => void
}

const back = (
  <a className="project-back" href="#projects">
    <ChevronLeft aria-hidden="true" />
    Projects
  </a>
)

/** Shown for an address whose project does not exist. */
export function ProjectNotFound() {
  return (
    <main className="page">
      {back}
      <div className="empty">
        <h1>Project not found</h1>
        <p>It may have been removed, or the link is incomplete.</p>
        <a className="btn btn-primary" href="#projects">
          See all projects
        </a>
      </div>
    </main>
  )
}

/** One project with its tasks. */
export default function ProjectPage({
  project,
  projects,
  onToggleFavorite,
}: Props) {
  if (!project) {
    return <ProjectNotFound />
  }

  return (
    <main className="page">
      <header className="project-header">
        {back}
        <div className="project-title">
          <h1>{project.name}</h1>
          <span className="project-key mono">{project.key}</span>
          <FavoriteButton project={project} onToggle={onToggleFavorite} />
          <a
            className="btn btn-ghost project-settings-link"
            href={projectSettingsHref(project)}
          >
            <Settings aria-hidden="true" />
            Settings
          </a>
        </div>
        {project.description && (
          <p className="project-description">{project.description}</p>
        )}
      </header>

      {/* The React key starts over with the tasks when another project
          opens. */}
      <TaskBoard key={project.id} projects={projects} project={project} />
    </main>
  )
}
