import { ChevronLeft, Pencil, Plus, Trash2, Workflow } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { ApiError } from '../api/http.ts'
import {
  byTypeName,
  changeTaskType,
  createTaskType,
  deleteTaskType,
  listTaskTypes,
  NOTE_MAX_LENGTH,
  TASK_TYPE_COLOR_LABELS,
  TASK_TYPE_COLORS,
  TASK_TYPE_ICON_LABELS,
  TASK_TYPE_ICONS,
  TASK_TYPE_NAME_MAX_LENGTH,
  workflowHref,
} from '../taskTypes/api.ts'
import type { TaskType, TaskTypeInput } from '../taskTypes/api.ts'
import TaskTypeIcon, { TaskTypeGlyph } from '../taskTypes/TaskTypeIcon.tsx'
import { changeProject, DESCRIPTION_MAX_LENGTH, projectHref } from './api.ts'
import type { Project } from './api.ts'
import { ProjectNotFound } from './ProjectPage.tsx'
import { taskCountText } from './taskCountText.ts'
import TaskStatesSettings from './TaskStatesSettings.tsx'
import './ProjectsPage.css'

type DescriptionProps = {
  project: Project
  onChanged: (project: Project) => void
}

function DescriptionForm({ project, onChanged }: DescriptionProps) {
  const [description, setDescription] = useState(project.description)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>(
    'idle',
  )
  const unchanged = description.trim() === project.description

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setState('saving')
    try {
      const changed = await changeProject(project.id, { description })
      onChanged(changed)
      setDescription(changed.description)
      setState('saved')
    } catch {
      setState('failed')
    }
  }

  return (
    <form
      className="card card-raised projects-form"
      aria-label="Project description"
      onSubmit={handleSubmit}
    >
      <label className="field">
        <span className="field-label">Description</span>
        <textarea
          className="input settings-description"
          maxLength={DESCRIPTION_MAX_LENGTH}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value)
            setState('idle')
          }}
        />
        <span className="field-hint">
          Shown under the name of the project. Leave it empty for none.
        </span>
      </label>
      {state === 'failed' && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not save the description</span>
          <span>Nothing was lost. Check your connection and try again.</span>
        </div>
      )}
      <div className="settings-form-actions">
        {state === 'saved' && (
          <span className="muted" role="status">
            Saved
          </span>
        )}
        <button
          type="submit"
          className="btn btn-primary"
          disabled={unchanged || state === 'saving'}
        >
          {state === 'saving' ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  )
}

type TypeFormProps = {
  /** What the form starts with. */
  initial: TaskTypeInput
  /** What the form is for, such as "Add a task type". */
  label: string
  submitLabel: string
  /** Saves the type; the form shows why when it fails. */
  onSubmit: (type: TaskTypeInput) => Promise<void>
  onCancel: () => void
}

function TaskTypeForm({
  initial,
  label,
  submitLabel,
  onSubmit,
  onCancel,
}: TypeFormProps) {
  const [type, setType] = useState(initial)
  const [nameError, setNameError] = useState<'missing' | 'taken' | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const nameInput = useRef<HTMLInputElement>(null)
  const id = useId()

  useEffect(() => {
    nameInput.current?.focus()
  }, [])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (type.name.trim() === '') {
      setNameError('missing')
      nameInput.current?.focus()
      return
    }

    setSaving(true)
    setFailed(false)
    try {
      // initial can be a whole task type; only these four are sent.
      const { name, description, color, icon } = type
      await onSubmit({ name, description, color, icon })
    } catch (error) {
      setSaving(false)
      if (error instanceof ApiError && error.code === 'name_taken') {
        setNameError('taken')
        nameInput.current?.focus()
      } else {
        setFailed(true)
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
        <span className="settings-editor-name">
          <TaskTypeIcon type={type} />
          <input
            ref={nameInput}
            className="input"
            placeholder="Such as Bug or Story"
            maxLength={TASK_TYPE_NAME_MAX_LENGTH}
            value={type.name}
            aria-invalid={nameError !== null}
            aria-describedby={nameError ? `${id}-name-error` : undefined}
            onChange={(event) => {
              setType({ ...type, name: event.target.value })
              setNameError(null)
            }}
          />
        </span>
        {nameError && (
          <span id={`${id}-name-error`} className="field-error">
            {nameError === 'missing'
              ? 'Enter a name.'
              : 'This project has a type with this name. Choose a different one.'}
          </span>
        )}
      </label>

      <label className="field">
        <span className="field-label">
          Description <span className="muted">(optional)</span>
        </span>
        <textarea
          className="input settings-note"
          placeholder="What this type of task is for"
          maxLength={NOTE_MAX_LENGTH}
          value={type.description}
          onChange={(event) =>
            setType({ ...type, description: event.target.value })
          }
        />
      </label>

      <fieldset className="options">
        <legend className="field-label">Icon</legend>
        <div className="option-list">
          {TASK_TYPE_ICONS.map((icon) => (
            <label
              key={icon}
              className="option-tile"
              title={TASK_TYPE_ICON_LABELS[icon]}
            >
              <input
                type="radio"
                name={`${id}-icon`}
                aria-label={TASK_TYPE_ICON_LABELS[icon]}
                checked={type.icon === icon}
                onChange={() => setType({ ...type, icon })}
              />
              <TaskTypeGlyph icon={icon} />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="options">
        <legend className="field-label">Color</legend>
        <div className="option-list">
          {TASK_TYPE_COLORS.map((color) => (
            <label
              key={color}
              className="option-swatch"
              data-color={color}
              title={TASK_TYPE_COLOR_LABELS[color]}
            >
              <input
                type="radio"
                name={`${id}-color`}
                aria-label={TASK_TYPE_COLOR_LABELS[color]}
                checked={type.color === color}
                onChange={() => setType({ ...type, color })}
              />
            </label>
          ))}
        </div>
      </fieldset>

      {failed && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not save the task type</span>
          <span>Nothing was lost. Check your connection and try again.</span>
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

const NEW_TYPE: TaskTypeInput = {
  name: '',
  description: '',
  color: 'blue',
  icon: 'square-check',
}

function TaskTypes({ project }: { project: Project }) {
  const [types, setTypes] = useState<TaskType[]>([])
  const [load, setLoad] = useState<'loading' | 'failed' | 'ready'>('loading')
  const [attempt, setAttempt] = useState(0)
  // The id of the type whose form is open, or 'new' for the form that adds.
  const [editing, setEditing] = useState<string | null>(null)
  const [deleteFailed, setDeleteFailed] = useState<'in_use' | 'failed' | null>(
    null,
  )

  useEffect(() => {
    let ignore = false
    listTaskTypes(project.id).then(
      (loaded) => {
        if (!ignore) {
          setTypes(loaded)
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
    setDeleteFailed(null)
  }

  async function add(input: TaskTypeInput) {
    const created = await createTaskType(project.id, input)
    setTypes((current) => [...current, created].sort(byTypeName))
    open(null)
  }

  async function change(id: string, input: TaskTypeInput) {
    const changed = await changeTaskType(id, input)
    setTypes((current) =>
      current.map((type) => (type.id === id ? changed : type)).sort(byTypeName),
    )
    open(null)
  }

  async function remove(type: TaskType) {
    setDeleteFailed(null)
    try {
      await deleteTaskType(type.id)
      setTypes((current) => current.filter((each) => each.id !== type.id))
    } catch (error) {
      if (error instanceof ApiError && error.code === 'in_use') {
        // A task got the type since the list was loaded; load the numbers.
        setDeleteFailed('in_use')
        setAttempt((count) => count + 1)
      } else {
        setDeleteFailed('failed')
      }
    }
  }

  const addButton = (
    <button
      type="button"
      className="btn btn-secondary"
      disabled={editing === 'new'}
      onClick={() => open('new')}
    >
      <Plus aria-hidden="true" />
      Add type
    </button>
  )

  return (
    <section className="page-section" aria-labelledby="types-heading">
      <div className="settings-header">
        <div>
          <div className="page-section-header">
            <h2 id="types-heading">Task types</h2>
            {load === 'ready' && types.length > 0 && (
              <span className="muted">{types.length}</span>
            )}
          </div>
          <p className="muted">
            Every task of this project has one of these types. Each type has its
            own workflow.
          </p>
        </div>
        {load === 'ready' && types.length > 0 && addButton}
      </div>

      {load === 'loading' && (
        <ul
          className="card settings-list"
          role="status"
          aria-label="Loading task types"
        >
          {[0, 1].map((row) => (
            <li key={row} className="settings-item">
              <span className="skeleton settings-skeleton-icon" />
              <span className="skeleton settings-skeleton-name" />
            </li>
          ))}
        </ul>
      )}

      {load === 'failed' && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not load the task types</span>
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
          <span className="alert-title">Could not delete the task type</span>
          <span>
            {deleteFailed === 'in_use'
              ? 'A task has this type by now, so it stays.'
              : 'It is still there. Check your connection and try again.'}
          </span>
        </div>
      )}

      {load === 'ready' && types.length === 0 && editing !== 'new' && (
        <div className="empty">
          <h3>No task types</h3>
          <p>
            Tasks cannot be created in this project until it has at least one
            type.
          </p>
          {addButton}
        </div>
      )}

      {load === 'ready' && (types.length > 0 || editing === 'new') && (
        <ul className="card settings-list">
          {editing === 'new' && (
            <li className="settings-item-form">
              <TaskTypeForm
                initial={NEW_TYPE}
                label="Add a task type"
                submitLabel="Add type"
                onSubmit={add}
                onCancel={() => open(null)}
              />
            </li>
          )}
          {types.map((type) =>
            editing === type.id ? (
              <li key={type.id} className="settings-item-form">
                <TaskTypeForm
                  initial={type}
                  label={`Edit ${type.name}`}
                  submitLabel="Save"
                  onSubmit={(input) => change(type.id, input)}
                  onCancel={() => open(null)}
                />
              </li>
            ) : (
              <li key={type.id} className="settings-item">
                <TaskTypeIcon type={type} />
                <span className="settings-item-name">
                  {type.name}
                  {type.description && (
                    <span className="settings-item-note muted">
                      {type.description}
                    </span>
                  )}
                </span>
                <span className="settings-item-count muted">
                  {taskCountText(type.taskCount)}
                </span>
                <a
                  className="btn btn-ghost settings-item-link"
                  href={workflowHref(type)}
                  aria-label={`Workflow of ${type.name}`}
                >
                  <Workflow aria-hidden="true" />
                  Workflow
                </a>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  aria-label={`Edit ${type.name}`}
                  title="Edit"
                  onClick={() => open(type.id)}
                >
                  <Pencil aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  aria-label={`Delete ${type.name}`}
                  title={
                    type.taskCount > 0
                      ? 'A type that tasks have cannot be deleted'
                      : 'Delete'
                  }
                  disabled={type.taskCount > 0}
                  onClick={() => void remove(type)}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  )
}

type Props = {
  /** undefined: there is no project with the id in the address. */
  project: Project | undefined
  onChanged: (project: Project) => void
}

/**
 * Where the description, the task states and the task types of one
 * project are set.
 */
export default function ProjectSettingsPage({ project, onChanged }: Props) {
  if (!project) {
    return <ProjectNotFound />
  }

  return (
    <main className="page">
      <header className="project-header">
        <a className="project-back" href={projectHref(project)}>
          <ChevronLeft aria-hidden="true" />
          {project.name}
        </a>
        <div className="project-title">
          <h1>Settings</h1>
          <span className="project-key mono">{project.key}</span>
        </div>
      </header>

      {/* The React keys start over when another project opens. */}
      <div className="page-split">
        <div className="page-split-side">
          <DescriptionForm
            key={project.id}
            project={project}
            onChanged={onChanged}
          />
        </div>
        <div className="page-split-main">
          <TaskStatesSettings key={`states ${project.id}`} project={project} />
          <TaskTypes key={`types ${project.id}`} project={project} />
        </div>
      </div>
    </main>
  )
}
