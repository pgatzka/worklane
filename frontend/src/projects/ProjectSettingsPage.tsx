import BackLink from '../layout/BackLink.tsx'
import { usePageTitle } from '../shared/usePageTitle.ts'
import TaskStatesSettings from '../taskStates/TaskStatesSettings.tsx'
import DeleteProject from './DeleteProject.tsx'
import { projectPath } from './paths.ts'
import ProjectDetailsForm from './ProjectDetailsForm.tsx'
import { useProject } from './useProject.ts'

export default function ProjectSettingsPage() {
  const project = useProject()
  usePageTitle(`Settings of ${project.name}`)
  return (
    <div className="page">
      <header className="page-section">
        <BackLink to={projectPath(project.key)}>{project.name}</BackLink>
        <h1>Project settings</h1>
      </header>
      <div className="page-split">
        <div className="page-split-side">
          <ProjectDetailsForm project={project} />
        </div>
        <div className="page-split-main">
          <TaskStatesSettings projectKey={project.key} />
          <section className="page-section" aria-labelledby="delete-project">
            <h2 id="delete-project">Delete project</h2>
            <DeleteProject project={project} />
          </section>
        </div>
      </div>
    </div>
  )
}
