import { useEffect, useId, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import {
  createTask,
  DESCRIPTION_MAX_LENGTH,
  listAssignees,
  listTasks,
  moveTask,
  taskHref,
  TITLE_MAX_LENGTH,
} from './api.ts'
import type { Assignee, Task } from './api.ts'
import Avatar from '../profile/Avatar.tsx'
import { projectHref, projectSettingsHref } from '../projects/api.ts'
import type { Project } from '../projects/api.ts'
import { listTaskStates } from '../taskStates/api.ts'
import type { TaskState } from '../taskStates/api.ts'
import { listTaskTypes } from '../taskTypes/api.ts'
import type { TaskType } from '../taskTypes/api.ts'
import TaskTypeIcon from '../taskTypes/TaskTypeIcon.tsx'
import './TasksPage.css'

type BoardProps = {
  /** Every project, for the project picker and the name on each task. */
  projects: Project[]
  /** When given: only the tasks of this project, and new ones go into it. */
  project?: Project
}

type FormProps = BoardProps & {
  /** The task types of the projects; empty until typesReady. */
  types: TaskType[]
  typesReady: boolean
  onCreated: (task: Task) => void
}

function CreateTaskForm({
  projects,
  project,
  types,
  typesReady,
  onCreated,
}: FormProps) {
  // With a single project there is nothing to choose.
  const [projectId, setProjectId] = useState(
    project?.id ?? (projects.length === 1 ? projects[0].id : ''),
  )
  const [projectMissing, setProjectMissing] = useState(false)
  const [chosenTypeId, setChosenTypeId] = useState('')
  const [typeMissing, setTypeMissing] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [titleMissing, setTitleMissing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const projectSelect = useRef<HTMLSelectElement>(null)
  const typeSelect = useRef<HTMLSelectElement>(null)
  const titleInput = useRef<HTMLInputElement>(null)
  const projectErrorId = useId()
  const typeErrorId = useId()
  const titleErrorId = useId()

  // The types to choose from are those of the chosen project. With a
  // single one there is nothing to choose.
  const typeOptions = types.filter((type) => type.projectId === projectId)
  const type =
    typeOptions.find((option) => option.id === chosenTypeId) ??
    (typeOptions.length === 1 ? typeOptions[0] : undefined)
  const noTypes = projectId !== '' && typesReady && typeOptions.length === 0

  let typePlaceholder = 'Choose a type'
  if (projectId === '') {
    typePlaceholder = 'Choose a project first'
  } else if (!typesReady) {
    typePlaceholder = 'Loading…'
  } else if (noTypes) {
    typePlaceholder = 'No types'
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    const noProject = projectId === ''
    const noType = !noProject && !type
    const noTitle = title.trim() === ''
    setProjectMissing(noProject)
    setTypeMissing(noType)
    setTitleMissing(noTitle)
    if (noProject) {
      projectSelect.current?.focus()
      return
    }
    if (!type) {
      typeSelect.current?.focus()
      return
    }
    if (noTitle) {
      titleInput.current?.focus()
      return
    }

    setSaving(true)
    setFailed(false)
    try {
      onCreated(
        await createTask({
          projectId,
          typeId: type.id,
          title,
          description,
        }),
      )
      setTitle('')
      setDescription('')
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
    }
    titleInput.current?.focus()
  }

  return (
    <form
      className="card card-raised tasks-form"
      aria-label="Create a task"
      noValidate
      onSubmit={handleSubmit}
    >
      {!project && (
        <label className="field">
          <span className="field-label">Project</span>
          <select
            ref={projectSelect}
            className="input"
            value={projectId}
            aria-invalid={projectMissing}
            aria-describedby={projectMissing ? projectErrorId : undefined}
            onChange={(event) => {
              setProjectId(event.target.value)
              setProjectMissing(false)
              setTypeMissing(false)
            }}
          >
            <option value="" disabled>
              Choose a project
            </option>
            {projects.map((option) => (
              <option key={option.id} value={option.id}>
                {option.key} · {option.name}
              </option>
            ))}
          </select>
          {projectMissing && (
            <span id={projectErrorId} className="field-error">
              Choose a project.
            </span>
          )}
        </label>
      )}
      <label className="field">
        <span className="field-label">Type</span>
        <select
          ref={typeSelect}
          className="input"
          value={type?.id ?? ''}
          disabled={typeOptions.length === 0}
          aria-invalid={typeMissing}
          aria-describedby={typeMissing || noTypes ? typeErrorId : undefined}
          onChange={(event) => {
            setChosenTypeId(event.target.value)
            setTypeMissing(false)
          }}
        >
          <option value="" disabled>
            {typePlaceholder}
          </option>
          {typeOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
        {noTypes ? (
          <span id={typeErrorId} className="field-hint">
            This project has no task types yet.{' '}
            <a href={projectSettingsHref({ id: projectId })}>
              Add one in its settings
            </a>
            .
          </span>
        ) : (
          typeMissing && (
            <span id={typeErrorId} className="field-error">
              Choose a type.
            </span>
          )
        )}
      </label>
      <label className="field">
        <span className="field-label">Title</span>
        <input
          ref={titleInput}
          className="input"
          placeholder="What needs to be done?"
          maxLength={TITLE_MAX_LENGTH}
          value={title}
          aria-invalid={titleMissing}
          aria-describedby={titleMissing ? titleErrorId : undefined}
          onChange={(event) => {
            setTitle(event.target.value)
            setTitleMissing(false)
          }}
        />
        {titleMissing && (
          <span id={titleErrorId} className="field-error">
            Enter a title.
          </span>
        )}
      </label>
      <label className="field">
        <span className="field-label">
          Description <span className="muted">(optional)</span>
        </span>
        <textarea
          className="input"
          maxLength={DESCRIPTION_MAX_LENGTH}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      {failed && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not save the task</span>
          <span>Nothing was lost. Check your connection and try again.</span>
        </div>
      )}
      <div className="tasks-form-actions">
        <button
          type="submit"
          className="btn btn-primary"
          disabled={saving || noTypes}
        >
          {saving ? 'Creating…' : 'Create task'}
        </button>
      </div>
    </form>
  )
}

function TaskListSkeleton() {
  return (
    <ul className="card tasks-list" role="status" aria-label="Loading tasks">
      {[0, 1, 2].map((row) => (
        <li key={row} className="tasks-item">
          <span className="skeleton tasks-skeleton-title" />
          <span className="skeleton tasks-skeleton-description" />
        </li>
      ))}
    </ul>
  )
}

/** The form that creates a task beside the list of tasks. */
export function TaskBoard({ projects, project }: BoardProps) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [types, setTypes] = useState<TaskType[]>([])
  const [states, setStates] = useState<TaskState[]>([])
  const [assignees, setAssignees] = useState<Assignee[]>([])
  const [moveFailed, setMoveFailed] = useState(false)
  const [load, setLoad] = useState<'loading' | 'failed' | 'ready'>('loading')
  const [attempt, setAttempt] = useState(0)
  const projectId = project?.id
  const projectById = new Map(projects.map((each) => [each.id, each]))
  const typeById = new Map(types.map((each) => [each.id, each]))

  useEffect(() => {
    let ignore = false
    Promise.all([
      listTasks(projectId),
      listTaskTypes(projectId),
      listTaskStates(projectId),
      listAssignees(),
    ]).then(
      ([loadedTasks, loadedTypes, loadedStates, loadedAssignees]) => {
        if (!ignore) {
          setTasks(loadedTasks)
          setTypes(loadedTypes)
          setStates(loadedStates)
          setAssignees(loadedAssignees)
          setLoad('ready')
        }
      },
      () => {
        if (!ignore) {
          setLoad('failed')
        }
      },
    )
    return () => {
      ignore = true
    }
  }, [attempt, projectId])

  // Shows the task in the new state at once, and in the old one again
  // when the server does not take the change. That also happens when the
  // workflow changed since the page was loaded.
  async function move(task: Task, stateId: string) {
    function show(shownStateId: string) {
      setTasks((current) =>
        current.map((each) =>
          each.id === task.id ? { ...each, stateId: shownStateId } : each,
        ),
      )
    }
    setMoveFailed(false)
    show(stateId)
    try {
      await moveTask(task.id, stateId)
    } catch {
      show(task.stateId)
      setMoveFailed(true)
    }
  }

  function retry() {
    setLoad('loading')
    setAttempt((count) => count + 1)
  }

  return (
    <div className="page-split">
      <div className="page-split-side">
        {project || projects.length > 0 ? (
          <CreateTaskForm
            projects={projects}
            project={project}
            types={types}
            typesReady={load === 'ready'}
            onCreated={(task) => setTasks((current) => [task, ...current])}
          />
        ) : (
          <div className="empty">
            <h3>Create a project first</h3>
            <p>Every task belongs to a project, and there is none yet.</p>
            <a className="btn btn-primary" href="#projects">
              Go to projects
            </a>
          </div>
        )}
      </div>

      <section className="page-section" aria-labelledby="tasks-heading">
        <div className="page-section-header">
          <h2 id="tasks-heading">{project ? 'Tasks' : 'All tasks'}</h2>
          {load === 'ready' && tasks.length > 0 && (
            <span className="muted">{tasks.length}</span>
          )}
        </div>

        {load === 'loading' && <TaskListSkeleton />}

        {load === 'failed' && (
          <div className="alert alert-danger" role="alert">
            <span className="alert-title">Could not load the tasks</span>
            <span>The server did not answer. Your tasks are still saved.</span>
            <button
              type="button"
              className="btn btn-secondary tasks-alert-action"
              onClick={retry}
            >
              Try again
            </button>
          </div>
        )}

        {load === 'ready' && tasks.length === 0 && (
          <div className="empty">
            <h3>No tasks yet</h3>
            <p>
              {project
                ? 'Create the first task of this project with the form and it will show up here.'
                : 'Create your first task with the form and it will show up here.'}
            </p>
          </div>
        )}

        {moveFailed && (
          <div className="alert alert-danger" role="alert">
            <span className="alert-title">Could not change the state</span>
            <span>
              The task is in the state it was in. Check your connection, or
              reload the page in case the workflow changed, and try again.
            </span>
          </div>
        )}

        {load !== 'loading' && tasks.length > 0 && (
          <ul className="card tasks-list">
            {tasks.map((task) => {
              const taskProject = project
                ? undefined
                : projectById.get(task.projectId)
              const type = typeById.get(task.typeId)
              const state = states.find((each) => each.id === task.stateId)
              const assignee = assignees.find(
                (each) => each.id === task.assigneeId,
              )
              // The state the task is in, and those its workflow lets it
              // move to from there.
              const moves = type?.workflow.transitions.filter(
                (transition) => transition.fromStateId === task.stateId,
              )
              const stateOptions = states.filter(
                (each) =>
                  each.id === task.stateId ||
                  moves?.some((move) => move.toStateId === each.id),
              )
              return (
                <li key={task.id} className="tasks-item">
                  <div className="tasks-item-header">
                    <div className="tasks-item-heading">
                      {type && <TaskTypeIcon type={type} label={type.name} />}
                      <span className="tasks-item-key mono">{task.key}</span>
                      <h3 className="tasks-item-title">
                        <a href={taskHref(task)}>{task.title}</a>
                      </h3>
                    </div>
                    <div className="tasks-item-meta">
                      {taskProject && (
                        <a
                          className="tasks-item-project"
                          href={projectHref(taskProject)}
                        >
                          {taskProject.name}
                        </a>
                      )}
                      {assignee && (
                        <span
                          className="tasks-item-assignee"
                          title={`Assigned to ${assignee.username}`}
                        >
                          <Avatar
                            icon={assignee.avatarIcon}
                            color={assignee.avatarColor}
                          />
                          <span className="tasks-item-assignee-name">
                            {assignee.username}
                          </span>
                        </span>
                      )}
                      {state && (
                        <select
                          className="input tasks-item-state"
                          data-type={state.type}
                          aria-label={`State of ${task.title}`}
                          title={state.description || undefined}
                          value={state.id}
                          onChange={(event) =>
                            void move(task, event.target.value)
                          }
                        >
                          {stateOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                  {task.description && (
                    <p className="tasks-item-description">{task.description}</p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

export default function TasksPage({ projects }: { projects: Project[] }) {
  return (
    <main className="page">
      <h1>Tasks</h1>
      <TaskBoard projects={projects} />
    </main>
  )
}
