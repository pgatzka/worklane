import PageHeader from '../layout/PageHeader.tsx'
import { usePageTitle } from '../shared/usePageTitle.ts'
import TaskStatesSettings from '../taskStates/TaskStatesSettings.tsx'
import TaskTypesSettings from '../taskTypes/TaskTypesSettings.tsx'
import DeleteProject from './DeleteProject.tsx'
import { projectPath } from './paths.ts'
import ProjectDetailsForm from './ProjectDetailsForm.tsx'
import { useProject } from './useProject.ts'

export default function ProjectSettingsPage() {
  const project = useProject()
  usePageTitle(`Settings of ${project.name}`)
  return (
    <div className="page">
      <PageHeader
        back={{ to: projectPath(project.key), label: project.name }}
        title="Project settings"
      />
      <div className="page-split">
        <div className="page-split-side">
          <ProjectDetailsForm project={project} />
        </div>
        <div className="page-split-main">
          <TaskTypesSettings projectKey={project.key} />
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
