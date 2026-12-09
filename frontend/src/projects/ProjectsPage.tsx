import Loaded from '../shared/Loaded.tsx'
import Section from '../shared/Section.tsx'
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
        <Section title="All projects" count={projects.data?.length}>
          <Loaded what="the projects" query={projects}>
            {(loaded) => <ProjectList projects={loaded} />}
          </Loaded>
        </Section>
      </div>
    </div>
  )
}
