import BackLink from '../layout/BackLink.tsx'
import { usePageTitle } from '../shared/usePageTitle.ts'
import DeleteProject from './DeleteProject.tsx'
import { projectPath } from './paths.ts'
import ProjectDetailsForm from './ProjectDetailsForm.tsx'
import { useProject } from './useProject.ts'

export default function ProjectSettingsPage() {
  const project = useProject()
  usePageTitle(`Settings of ${project.name}`)
  return (
    <div className="page page-narrow">
      <header className="page-section">
        <BackLink to={projectPath(project.key)}>{project.name}</BackLink>
        <h1>Project settings</h1>
      </header>
      <ProjectDetailsForm project={project} />
      <section className="page-section" aria-labelledby="delete-project">
        <h2 id="delete-project">Delete</h2>
        <DeleteProject project={project} />
      </section>
    </div>
  )
}
