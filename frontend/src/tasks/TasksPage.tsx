import { Link } from 'react-router'
import { useProjects } from '../projects/useProjects.ts'
import Loaded from '../shared/Loaded.tsx'
import { usePageTitle } from '../shared/usePageTitle.ts'
import CreateTaskForm from './CreateTaskForm.tsx'
import TaskList from './TaskList.tsx'

/** The tasks of all projects. */
export default function TasksPage() {
  usePageTitle('Tasks')
  const projects = useProjects()
  return (
    <div className="page">
      <h1>Tasks</h1>
      <Loaded what="the projects" query={projects}>
        {(loaded) =>
          loaded.length === 0 ? (
            <div className="empty">
              <h2>Create a project first</h2>
              <p>Every task belongs to a project, and there is none yet.</p>
              <Link className="btn btn-primary" to="/projects">
                Go to projects
              </Link>
            </div>
          ) : (
            <div className="page-split">
              <div className="page-split-side">
                <CreateTaskForm projects={loaded} />
              </div>
              <section className="page-section" aria-labelledby="all-tasks">
                <h2 id="all-tasks">All tasks</h2>
                <TaskList />
              </section>
            </div>
          )
        }
      </Loaded>
    </div>
  )
}
