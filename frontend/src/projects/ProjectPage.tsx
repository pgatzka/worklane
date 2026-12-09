import { Settings } from 'lucide-react'
import { Link } from 'react-router'
import PageHeader from '../layout/PageHeader.tsx'
import { usePageTitle } from '../shared/usePageTitle.ts'
import CreateTaskForm from '../tasks/CreateTaskForm.tsx'
import TaskList from '../tasks/TaskList.tsx'
import FavoriteButton from './FavoriteButton.tsx'
import { projectSettingsPath } from './paths.ts'
import ProjectCode from './ProjectCode.tsx'
import { useProject } from './useProject.ts'

export default function ProjectPage() {
  const project = useProject()
  usePageTitle(project.name)
  return (
    <div className="page">
      <PageHeader
        back={{ to: '/projects', label: 'Projects' }}
        title={project.name}
        description={project.description}
      >
        <ProjectCode code={project.code} />
        <FavoriteButton project={project} />
        <Link className="btn btn-ghost" to={projectSettingsPath(project.key)}>
          <Settings aria-hidden="true" />
          Settings
        </Link>
      </PageHeader>
      <div className="page-split">
        <div className="page-split-side">
          <CreateTaskForm projects={[project]} />
        </div>
        <section className="page-section" aria-labelledby="project-tasks">
          <h2 id="project-tasks">Tasks</h2>
          <TaskList project={project} />
        </section>
      </div>
    </div>
  )
}
