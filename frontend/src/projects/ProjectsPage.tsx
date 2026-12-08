import LoadFailed from '../shared/LoadFailed.tsx'
import Loading from '../shared/Loading.tsx'
import { usePageTitle } from '../shared/usePageTitle.ts'
import CreateProjectForm from './CreateProjectForm.tsx'
import ProjectList from './ProjectList.tsx'
import { useProjects } from './useProjects.ts'

export default function ProjectsPage() {
  usePageTitle('Projects')
  const { data: projects, error, refetch } = useProjects()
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
            {projects && projects.length > 0 && (
              <span className="muted">{projects.length}</span>
            )}
          </div>
          {projects ? (
            <ProjectList projects={projects} />
          ) : error ? (
            <LoadFailed
              what="the projects"
              error={error}
              onRetry={() => void refetch()}
            />
          ) : (
            <Loading what="the projects" />
          )}
        </section>
      </div>
    </div>
  )
}
