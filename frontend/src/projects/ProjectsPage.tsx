import Loaded from '../shared/Loaded.tsx'
import { usePageTitle } from '../shared/usePageTitle.ts'
import CreateProjectForm from './CreateProjectForm.tsx'
import ProjectList from './ProjectList.tsx'
import { useProjects } from './useProjects.ts'

export default function ProjectsPage() {
  usePageTitle('Projects')
  const projects = useProjects()
  return (
    <div className="page">
      <h1>Projects</h1>

      <div className="page-split">
        <div className="page-split-side">
          <CreateProjectForm />
        </div>

        <section className="page-section" aria-labelledby="projects-heading">
          <div className="page-section-header">
            <h2 id="projects-heading">All projects</h2>
            {projects.data && projects.data.length > 0 && (
              <span className="muted">{projects.data.length}</span>
            )}
          </div>
          <Loaded what="the projects" query={projects}>
            {(loaded) => <ProjectList projects={loaded} />}
          </Loaded>
        </section>
      </div>
    </div>
  )
}
