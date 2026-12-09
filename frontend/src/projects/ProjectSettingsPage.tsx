import PageHeader from '../layout/PageHeader.tsx'
import Section from '../shared/Section.tsx'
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
          <Section title="Delete project">
            <DeleteProject project={project} />
          </Section>
        </div>
      </div>
    </div>
  )
}
