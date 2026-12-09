import type { Project } from '../api/types.ts'
import ErrorAlert from '../shared/ErrorAlert.tsx'
import Loaded from '../shared/Loaded.tsx'
import './TaskList.css'
import TaskRow from './TaskRow.tsx'
import { useTasks } from './tasks.ts'

type Props = {
  /** Without a project, the list has the tasks of all projects. */
  project?: Project
}

/** The tasks, newest first. */
export default function TaskList({ project }: Props) {
  const tasks = useTasks(project?.key)
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, error } = tasks
  return (
    <Loaded what="the tasks" query={tasks}>
      {({ pages }) => {
        const loaded = pages.flatMap((page) => page.tasks)
        if (loaded.length === 0) {
          return (
            <div className="empty">
              <h3>No tasks yet</h3>
              <p>
                Create the first task{project ? ' of this project' : ''} with
                the form and it will show up here.
              </p>
            </div>
          )
        }
        return (
          <>
            <ul className="card list">
              {loaded.map((task) => (
                <TaskRow key={task.key} task={task} showProject={!project} />
              ))}
            </ul>
            <ErrorAlert
              title="Could not load more tasks"
              error={isFetchNextPageError ? error : null}
            />
            {hasNextPage && (
              <button
                type="button"
                className="btn btn-secondary task-list-more"
                disabled={isFetchingNextPage}
                onClick={() => void tasks.fetchNextPage()}
              >
                {isFetchingNextPage ? 'Loading…' : 'Load more'}
              </button>
            )}
          </>
        )
      }}
    </Loaded>
  )
}
