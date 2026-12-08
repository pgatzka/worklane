import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { ApiError } from '../api/http.ts'
import {
  byStateOrder,
  changeTaskState,
  createTaskState,
  deleteTaskState,
  listTaskStates,
  TASK_STATE_NAME_MAX_LENGTH,
  TASK_STATE_TYPE_LABELS,
  TASK_STATE_TYPES,
} from '../taskStates/api.ts'
import type { TaskState, TaskStateInput } from '../taskStates/api.ts'
import TaskStateBadge from '../taskStates/TaskStateBadge.tsx'
import { NOTE_MAX_LENGTH } from '../taskTypes/api.ts'
import type { Project } from './api.ts'
import { taskCountText } from './taskCountText.ts'
import './ProjectsPage.css'

/** Why a state has to stay as it is, when it has to. */
type Needed = 'last_open' | 'last_done' | undefined

// Every project keeps at least one open and one done state. The backend
// enforces the same rules, and those of the workflows: see REFUSALS.
function neededFor(state: TaskState, states: TaskState[]): Needed {
  if (state.type === 'in_progress') {
    return undefined
  }
  const same = states.filter((each) => each.type === state.type)
  if (same.length > 1) {
    return undefined
  }
  return state.type === 'open' ? 'last_open' : 'last_done'
}

const TYPE_HINTS = {
  open: 'Work on the task has not started.',
  in_progress: 'Somebody is working on the task.',
  done: 'The task is finished.',
}

const NEEDED_HINTS = {
  last_open:
    'This is the only open state, and a project needs one. Add another to change it.',
  last_done:
    'This is the only done state, and a project needs one. Add another to change it.',
}

// Why the backend did not change or delete a state, by its code.
const REFUSALS: Record<string, string> = {
  is_start:
    'New tasks of a task type get this state. Give the workflow of that type another start state first.',
  last_open: 'A project needs at least one open state.',
  last_done:
    'This is the only done state of the project or of a workflow. Add another done state there first.',
  in_use: 'A task is in this state by now, so it stays.',
}

function refusalOf(error: unknown) {
  return error instanceof ApiError && error.code
    ? REFUSALS[error.code]
    : undefined
}

type StateFormProps = {
  /** What the form starts with. */
  initial: TaskStateInput
  /** When set, the type cannot be changed, for this reason. */
  needed?: Needed
  /** What the form is for, such as "Add a task state". */
  label: string
  submitLabel: string
  /** Saves the state; the form shows why when it fails. */
  onSubmit: (state: TaskStateInput) => Promise<void>
  onCancel: () => void
}

function TaskStateForm({
  initial,
  needed,
  label,
  submitLabel,
  onSubmit,
  onCancel,
}: StateFormProps) {
  const [name, setName] = useState(initial.name)
  const [description, setDescription] = useState(initial.description)
  const [type, setType] = useState(initial.type)
  const [nameError, setNameError] = useState<'missing' | 'taken' | null>(null)
  const [saving, setSaving] = useState(false)
  // What went wrong: true when the server did not answer, or why it
  // refused.
  const [failed, setFailed] = useState<string | boolean>(false)
  const nameInput = useRef<HTMLInputElement>(null)
  const id = useId()

  useEffect(() => {
    nameInput.current?.focus()
  }, [])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (name.trim() === '') {
      setNameError('missing')
      nameInput.current?.focus()
      return
    }

    setSaving(true)
    setFailed(false)
    try {
      await onSubmit({ name, description, type })
    } catch (error) {
      setSaving(false)
      if (error instanceof ApiError && error.code === 'name_taken') {
        setNameError('taken')
        nameInput.current?.focus()
      } else {
        setFailed(refusalOf(error) ?? true)
      }
    }
  }

  return (
    <form
      className="settings-editor"
      aria-label={label}
      noValidate
      onSubmit={handleSubmit}
    >
      <label className="field">
        <span className="field-label">Name</span>
        <input
          ref={nameInput}
          className="input"
          placeholder="Such as In review or Blocked"
          maxLength={TASK_STATE_NAME_MAX_LENGTH}
          value={name}
          aria-invalid={nameError !== null}
          aria-describedby={nameError ? `${id}-name-error` : undefined}
          onChange={(event) => {
            setName(event.target.value)
            setNameError(null)
          }}
        />
        {nameError && (
          <span id={`${id}-name-error`} className="field-error">
            {nameError === 'missing'
              ? 'Enter a name.'
              : 'This project has a state with this name. Choose a different one.'}
          </span>
        )}
      </label>

      <label className="field">
        <span className="field-label">
          Description <span className="muted">(optional)</span>
        </span>
        <textarea
          className="input settings-note"
          placeholder="What it means that a task is in this state"
          maxLength={NOTE_MAX_LENGTH}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>

      <div className="field">
        <span id={`${id}-type`} className="field-label">
          Counts as
        </span>
        <div
          className="segmented states-type-choice"
          role="group"
          aria-labelledby={`${id}-type`}
          aria-describedby={`${id}-type-hint`}
        >
          {TASK_STATE_TYPES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={type === option}
              disabled={needed !== undefined && type !== option}
              onClick={() => setType(option)}
            >
              {TASK_STATE_TYPE_LABELS[option]}
            </button>
          ))}
        </div>
        <span id={`${id}-type-hint`} className="field-hint">
          {needed ? NEEDED_HINTS[needed] : TYPE_HINTS[type]}
        </span>
      </div>

      {failed && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not save the task state</span>
          <span>
            {typeof failed === 'string'
              ? failed
              : 'Nothing was lost. Check your connection and try again.'}
          </span>
        </div>
      )}
      <div className="settings-form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}

const NEW_STATE: TaskStateInput = {
  name: '',
  description: '',
  type: 'in_progress',
}

function deleteTitle(state: TaskState, needed: Needed) {
  if (needed === 'last_open') {
    return 'The only open state cannot be deleted'
  }
  if (needed === 'last_done') {
    return 'The only done state cannot be deleted'
  }
  return state.taskCount > 0
    ? 'A state that tasks are in cannot be deleted'
    : 'Delete'
}

/** The task states of one project, in its settings. */
export default function TaskStatesSettings({ project }: { project: Project }) {
  const [states, setStates] = useState<TaskState[]>([])
  const [load, setLoad] = useState<'loading' | 'failed' | 'ready'>('loading')
  const [attempt, setAttempt] = useState(0)
  // The id of the state whose form is open, or 'new' for the form that adds.
  const [editing, setEditing] = useState<string | null>(null)
  // What went wrong with a delete: true when the server did not answer,
  // or why it refused.
  const [deleteFailed, setDeleteFailed] = useState<string | boolean>(false)

  useEffect(() => {
    let ignore = false
    listTaskStates(project.id).then(
      (loaded) => {
        if (!ignore) {
          setStates(loaded)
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
  }, [attempt, project.id])

  function open(target: string | null) {
    setEditing(target)
    setDeleteFailed(false)
  }

  async function add(input: TaskStateInput) {
    const created = await createTaskState(project.id, input)
    setStates((current) => [...current, created].sort(byStateOrder))
    open(null)
  }

  async function change(id: string, input: TaskStateInput) {
    const changed = await changeTaskState(id, input)
    setStates((current) =>
      current
        .map((state) => (state.id === id ? changed : state))
        .sort(byStateOrder),
    )
    open(null)
  }

  async function remove(state: TaskState) {
    setDeleteFailed(false)
    try {
      await deleteTaskState(state.id)
      setStates((current) => current.filter((each) => each.id !== state.id))
    } catch (error) {
      const refusal = refusalOf(error)
      setDeleteFailed(refusal ?? true)
      if (refusal) {
        // Something may have changed since the list was loaded.
        setAttempt((count) => count + 1)
      }
    }
  }

  return (
    <section className="page-section" aria-labelledby="states-heading">
      <div className="settings-header">
        <div>
          <div className="page-section-header">
            <h2 id="states-heading">Task states</h2>
            {load === 'ready' && <span className="muted">{states.length}</span>}
          </div>
          <p className="muted">
            Every task of this project is in one of these states. Each state
            counts as open, in progress or done.
          </p>
        </div>
        {load === 'ready' && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={editing === 'new'}
            onClick={() => open('new')}
          >
            <Plus aria-hidden="true" />
            Add state
          </button>
        )}
      </div>

      {load === 'loading' && (
        <ul
          className="card settings-list"
          role="status"
          aria-label="Loading task states"
        >
          {[0, 1, 2].map((row) => (
            <li key={row} className="settings-item">
              <span className="skeleton settings-skeleton-icon" />
              <span className="skeleton settings-skeleton-name" />
            </li>
          ))}
        </ul>
      )}

      {load === 'failed' && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not load the task states</span>
          <span>The server did not answer. They are still saved.</span>
          <button
            type="button"
            className="btn btn-secondary auth-retry"
            onClick={() => {
              setLoad('loading')
              setAttempt((count) => count + 1)
            }}
          >
            Try again
          </button>
        </div>
      )}

      {deleteFailed && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not delete the task state</span>
          <span>
            {typeof deleteFailed === 'string'
              ? deleteFailed
              : 'Nothing changed. Check your connection and try again.'}
          </span>
        </div>
      )}

      {load === 'ready' && (
        <ul className="card settings-list">
          {editing === 'new' && (
            <li className="settings-item-form">
              <TaskStateForm
                initial={NEW_STATE}
                label="Add a task state"
                submitLabel="Add state"
                onSubmit={add}
                onCancel={() => open(null)}
              />
            </li>
          )}
          {states.map((state) => {
            const needed = neededFor(state, states)
            return editing === state.id ? (
              <li key={state.id} className="settings-item-form">
                <TaskStateForm
                  initial={state}
                  needed={needed}
                  label={`Edit ${state.name}`}
                  submitLabel="Save"
                  onSubmit={(input) => change(state.id, input)}
                  onCancel={() => open(null)}
                />
              </li>
            ) : (
              <li key={state.id} className="settings-item states-item">
                <span className="states-item-type">
                  <TaskStateBadge type={state.type} />
                </span>
                <span className="settings-item-name">
                  {state.name}
                  {state.description && (
                    <span className="settings-item-note muted">
                      {state.description}
                    </span>
                  )}
                </span>
                <span className="settings-item-count muted">
                  {taskCountText(state.taskCount)}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  aria-label={`Edit ${state.name}`}
                  title="Edit"
                  onClick={() => open(state.id)}
                >
                  <Pencil aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  aria-label={`Delete ${state.name}`}
                  title={deleteTitle(state, needed)}
                  disabled={needed !== undefined || state.taskCount > 0}
                  onClick={() => void remove(state)}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
