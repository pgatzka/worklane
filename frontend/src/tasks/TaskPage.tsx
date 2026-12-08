import { ChevronLeft, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode, SubmitEvent } from 'react'
import { ApiError } from '../api/http.ts'
import { projectHref } from '../projects/api.ts'
import Avatar from '../profile/Avatar.tsx'
import type { Project } from '../projects/api.ts'
import { ProjectNotFound } from '../projects/ProjectPage.tsx'
import { listTaskStates } from '../taskStates/api.ts'
import type { TaskState } from '../taskStates/api.ts'
import { listTaskTypes } from '../taskTypes/api.ts'
import type { TaskType } from '../taskTypes/api.ts'
import TaskTypeIcon from '../taskTypes/TaskTypeIcon.tsx'
import {
  deleteTask,
  DESCRIPTION_MAX_LENGTH,
  getTask,
  listAssignees,
  TITLE_MAX_LENGTH,
  updateTask,
} from './api.ts'
import type { Assignee, Person, TaskChanges, TaskDetail } from './api.ts'
import '../projects/ProjectsPage.css'
import './TasksPage.css'
import './TaskPage.css'

type Props = {
  /** undefined: there is no project with the id in the address. */
  project: Project | undefined
  taskId: string
}

type Failure = 'state' | 'type' | 'assignee' | 'save' | 'delete'

const FAILURES: Record<Failure, { title: string; text: string }> = {
  state: {
    title: 'Could not change the state',
    text: 'The task is in the state it was in. Check your connection, or reload the page in case the workflow changed, and try again.',
  },
  type: {
    title: 'Could not change the type',
    text: 'The task has the type it had. Check your connection and try again.',
  },
  assignee: {
    title: 'Could not change the assignee',
    text: 'The task is assigned as it was. Check your connection, or reload the page in case the account was deactivated, and try again.',
  },
  save: {
    title: 'Could not save the task',
    text: 'Nothing was lost. Check your connection and try again.',
  },
  delete: {
    title: 'Could not delete the task',
    text: 'The task is still there. Check your connection and try again.',
  },
}

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

/** When something happened and who did it. */
function Change({ at, by }: { at: string; by: Person | null }) {
  return (
    <>
      <time dateTime={at}>{dateFormat.format(new Date(at))}</time>
      <span className="muted">by {by ? by.username : 'the system'}</span>
    </>
  )
}

type EditProps = {
  task: TaskDetail
  onSave: (changes: TaskChanges) => Promise<void>
  onCancel: () => void
}

function EditTaskForm({ task, onSave, onCancel }: EditProps) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description)
  const [titleMissing, setTitleMissing] = useState(false)
  const [saving, setSaving] = useState(false)
  const titleInput = useRef<HTMLInputElement>(null)
  const titleErrorId = useId()

  useEffect(() => {
    titleInput.current?.focus()
  }, [])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (title.trim() === '') {
      setTitleMissing(true)
      titleInput.current?.focus()
      return
    }
    setSaving(true)
    await onSave({ title, description })
    setSaving(false)
  }

  return (
    <form
      className="card task-edit"
      aria-label="Edit the task"
      noValidate
      onSubmit={handleSubmit}
    >
      <label className="field">
        <span className="field-label">Title</span>
        <input
          ref={titleInput}
          className="input"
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
          className="input task-edit-description"
          maxLength={DESCRIPTION_MAX_LENGTH}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      <div className="task-edit-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={saving}
          onClick={onCancel}
        >
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  )
}

type Loaded = {
  task: TaskDetail
  types: TaskType[]
  states: TaskState[]
  assignees: Assignee[]
}

/** One task of a project: what it is, and the controls to work on it. */
export default function TaskPage({ project, taskId }: Props) {
  const [loaded, setLoaded] = useState<Loaded>()
  const [load, setLoad] = useState<'loading' | 'failed' | 'missing' | 'ready'>(
    'loading',
  )
  const [attempt, setAttempt] = useState(0)
  const [editing, setEditing] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Failure>()
  const projectId = project?.id

  useEffect(() => {
    if (projectId === undefined) {
      return
    }
    let ignore = false
    Promise.all([
      getTask(taskId),
      listTaskTypes(projectId),
      listTaskStates(projectId),
      listAssignees(),
    ]).then(
      ([task, types, states, assignees]) => {
        if (ignore) {
          return
        }
        // The address names the project of the task.
        if (task.projectId === projectId) {
          setLoaded({ task, types, states, assignees })
          setLoad('ready')
        } else {
          setLoad('missing')
        }
      },
      (error: unknown) => {
        if (!ignore) {
          const missing =
            error instanceof ApiError &&
            (error.status === 404 || error.status === 400)
          setLoad(missing ? 'missing' : 'failed')
        }
      },
    )
    return () => {
      ignore = true
    }
  }, [attempt, projectId, taskId])

  if (!project) {
    return <ProjectNotFound />
  }

  const back = (
    <a className="project-back" href={projectHref(project)}>
      <ChevronLeft aria-hidden="true" />
      {project.name}
    </a>
  )

  function frame(content: ReactNode) {
    return (
      <main className="page">
        {back}
        {content}
      </main>
    )
  }

  if (load === 'loading') {
    return frame(
      <div
        className="task-skeleton"
        role="status"
        aria-label="Loading the task"
      >
        <span className="skeleton task-skeleton-title" />
        <span className="skeleton task-skeleton-text" />
        <span className="skeleton task-skeleton-text" />
      </div>,
    )
  }

  if (load === 'missing') {
    return frame(
      <div className="empty">
        <h1>Task not found</h1>
        <p>It may have been deleted, or the link is incomplete.</p>
        <a className="btn btn-primary" href={projectHref(project)}>
          See the tasks of {project.name}
        </a>
      </div>,
    )
  }

  if (load === 'failed' || !loaded) {
    return frame(
      <div className="alert alert-danger" role="alert">
        <span className="alert-title">Could not load the task</span>
        <span>The server did not answer. Your task is still saved.</span>
        <button
          type="button"
          className="btn btn-secondary tasks-alert-action"
          onClick={() => {
            setLoad('loading')
            setAttempt((count) => count + 1)
          }}
        >
          Try again
        </button>
      </div>,
    )
  }

  const { task, types, states, assignees } = loaded
  const assignee = assignees.find((each) => each.id === task.assigneeId)
  // Those who can get the task, and the one who has it.
  const assigneeOptions = assignees.filter(
    (each) => each.active || each.id === task.assigneeId,
  )
  const type = types.find((each) => each.id === task.typeId)
  const state = states.find((each) => each.id === task.stateId)
  // The state the task is in, and those its workflow lets it move to from
  // there.
  const stateOptions = states.filter(
    (each) =>
      each.id === task.stateId ||
      type?.workflow.transitions.some(
        (transition) =>
          transition.fromStateId === task.stateId &&
          transition.toStateId === each.id,
      ),
  )

  /** Returns whether the server took the change. */
  async function change(changes: TaskChanges, kind: Failure) {
    setBusy(true)
    setFailure(undefined)
    try {
      const changed = await updateTask(task.id, changes)
      setLoaded({ task: changed, types, states, assignees })
      return true
    } catch {
      setFailure(kind)
      return false
    } finally {
      setBusy(false)
    }
  }

  async function remove(openProject: Project) {
    setBusy(true)
    setFailure(undefined)
    try {
      await deleteTask(task.id)
      window.location.hash = projectHref(openProject)
    } catch {
      setFailure('delete')
      setBusy(false)
    }
  }

  return (
    <main className="page">
      <header className="project-header">
        {back}
        <div className="project-title">
          {type && <TaskTypeIcon type={type} label={type.name} />}
          <h1>{task.title}</h1>
          <span className="project-key mono">{task.key}</span>
          {!editing && (
            <div className="task-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setEditing(true)
                  setConfirmingDelete(false)
                  setFailure(undefined)
                }}
              >
                <Pencil aria-hidden="true" />
                Edit
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setConfirmingDelete(true)
                  setFailure(undefined)
                }}
              >
                <Trash2 aria-hidden="true" />
                Delete
              </button>
            </div>
          )}
        </div>
      </header>

      {confirmingDelete && (
        <div
          className="alert alert-danger"
          role="alertdialog"
          aria-label="Delete this task?"
        >
          <span className="alert-title">Delete this task?</span>
          <span>It is removed for everyone and cannot be restored.</span>
          <div className="task-confirm-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => setConfirmingDelete(false)}
            >
              Keep it
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() => void remove(project)}
            >
              {busy ? 'Deleting…' : 'Delete task'}
            </button>
          </div>
        </div>
      )}

      {failure && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">{FAILURES[failure].title}</span>
          <span>{FAILURES[failure].text}</span>
        </div>
      )}

      <div className="page-split">
        <aside className="page-split-side" aria-label="Details">
          <dl className="card task-details">
            <div className="task-detail">
              <dt>
                <label htmlFor="task-state">State</label>
              </dt>
              <dd>
                <select
                  id="task-state"
                  className="input tasks-item-state"
                  data-type={state?.type}
                  title={state?.description || undefined}
                  value={task.stateId}
                  disabled={busy}
                  onChange={(event) =>
                    void change({ stateId: event.target.value }, 'state')
                  }
                >
                  {stateOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </dd>
            </div>
            <div className="task-detail">
              <dt>
                <label htmlFor="task-assignee">Assignee</label>
              </dt>
              <dd>
                {assignee && (
                  <Avatar
                    icon={assignee.avatarIcon}
                    color={assignee.avatarColor}
                  />
                )}
                <select
                  id="task-assignee"
                  className="input task-select"
                  value={task.assigneeId ?? ''}
                  disabled={busy}
                  onChange={(event) =>
                    void change(
                      { assigneeId: event.target.value || null },
                      'assignee',
                    )
                  }
                >
                  <option value="">Unassigned</option>
                  {assigneeOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.username}
                      {option.active ? '' : ' (inactive)'}
                    </option>
                  ))}
                </select>
              </dd>
            </div>
            <div className="task-detail">
              <dt>
                <label htmlFor="task-type">Type</label>
              </dt>
              <dd>
                <select
                  id="task-type"
                  className="input task-select"
                  value={task.typeId}
                  disabled={busy}
                  aria-describedby={
                    types.length > 1 ? 'task-type-hint' : undefined
                  }
                  onChange={(event) =>
                    void change({ typeId: event.target.value }, 'type')
                  }
                >
                  {types.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
                {types.length > 1 && (
                  <span id="task-type-hint" className="field-hint">
                    Another type puts the task into the start state of its
                    workflow.
                  </span>
                )}
              </dd>
            </div>
            <div className="task-detail">
              <dt>Project</dt>
              <dd>
                <a href={projectHref(project)}>{project.name}</a>
                <span className="project-key mono">{project.key}</span>
              </dd>
            </div>
            <div className="task-detail">
              <dt>Created</dt>
              <dd>
                <Change at={task.createdAt} by={task.createdBy} />
              </dd>
            </div>
            <div className="task-detail">
              <dt>Updated</dt>
              <dd>
                <Change at={task.updatedAt} by={task.updatedBy} />
              </dd>
            </div>
          </dl>
        </aside>

        {editing ? (
          <EditTaskForm
            task={task}
            onSave={async (changes) => {
              if (await change(changes, 'save')) {
                setEditing(false)
              }
            }}
            onCancel={() => {
              setEditing(false)
              setFailure(undefined)
            }}
          />
        ) : (
          <section className="page-section" aria-labelledby="task-description">
            <h2 id="task-description" className="task-section-title">
              Description
            </h2>
            {task.description ? (
              <p className="card task-description">{task.description}</p>
            ) : (
              <div className="empty">
                <p>This task has no description yet.</p>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditing(true)}
                >
                  Add a description
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  )
}
