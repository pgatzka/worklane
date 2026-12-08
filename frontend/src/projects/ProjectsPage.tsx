import { useId, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { ApiError } from '../api/http.ts'
import {
  createProject,
  DESCRIPTION_MAX_LENGTH,
  KEY_MAX_LENGTH,
  NAME_MAX_LENGTH,
  projectHref,
} from './api.ts'
import type { Project } from './api.ts'
import FavoriteButton from './FavoriteButton.tsx'
import './ProjectsPage.css'

function CreateProjectForm({
  onCreated,
}: {
  onCreated: (project: Project) => void
}) {
  const [key, setKey] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  // The message under a field, when there is something wrong with it.
  const [keyError, setKeyError] = useState('')
  const [nameError, setNameError] = useState('')
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const keyInput = useRef<HTMLInputElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const keyHintId = useId()
  const keyErrorId = useId()
  const nameErrorId = useId()

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    const noName = name.trim() === ''
    const noKey = key === ''
    setNameError(noName ? 'Enter a name.' : '')
    setKeyError(noKey ? 'Enter a key.' : '')
    if (noName) {
      nameInput.current?.focus()
      return
    }
    if (noKey) {
      keyInput.current?.focus()
      return
    }

    setSaving(true)
    setFailed(false)
    let focus = nameInput
    try {
      onCreated(await createProject({ key, name, description }))
      setKey('')
      setName('')
      setDescription('')
    } catch (error) {
      // The key and the name must each be the only one of their kind.
      if (error instanceof ApiError && error.code === 'key_taken') {
        setKeyError('Another project has this key. Choose a different one.')
        focus = keyInput
      } else if (error instanceof ApiError && error.code === 'name_taken') {
        setNameError('Another project has this name. Choose a different one.')
      } else {
        setFailed(true)
      }
    } finally {
      setSaving(false)
    }
    focus.current?.focus()
  }

  return (
    <form
      className="card card-raised projects-form"
      aria-label="Create a project"
      noValidate
      onSubmit={handleSubmit}
    >
      <label className="field">
        <span className="field-label">Name</span>
        <input
          ref={nameInput}
          className="input"
          placeholder="What is the project called?"
          maxLength={NAME_MAX_LENGTH}
          value={name}
          aria-invalid={nameError !== ''}
          aria-describedby={nameError ? nameErrorId : undefined}
          onChange={(event) => {
            setName(event.target.value)
            setNameError('')
          }}
        />
        {nameError && (
          <span id={nameErrorId} className="field-error">
            {nameError}
          </span>
        )}
      </label>
      <label className="field">
        <span className="field-label">Key</span>
        <input
          ref={keyInput}
          className="input mono projects-key-input"
          placeholder="WEB"
          maxLength={KEY_MAX_LENGTH}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          value={key}
          aria-invalid={keyError !== ''}
          aria-describedby={keyError ? keyErrorId : keyHintId}
          onChange={(event) => {
            // Typing in lower case works; anything else is left out.
            setKey(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
            setKeyError('')
          }}
        />
        {keyError ? (
          <span id={keyErrorId} className="field-error">
            {keyError}
          </span>
        ) : (
          <span id={keyHintId} className="field-hint">
            A short code for the project: up to {KEY_MAX_LENGTH} letters and
            digits.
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
          <span className="alert-title">Could not save the project</span>
          <span>Nothing was lost. Check your connection and try again.</span>
        </div>
      )}
      <div className="projects-form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Creating…' : 'Create project'}
        </button>
      </div>
    </form>
  )
}

type Props = {
  projects: Project[]
  onCreated: (project: Project) => void
  onToggleFavorite: (project: Project) => void
}

export default function ProjectsPage({
  projects,
  onCreated,
  onToggleFavorite,
}: Props) {
  return (
    <main className="page">
      <h1>Projects</h1>

      <div className="page-split">
        <div className="page-split-side">
          <CreateProjectForm onCreated={onCreated} />
        </div>

        <section className="page-section" aria-labelledby="projects-heading">
          <div className="page-section-header">
            <h2 id="projects-heading">All projects</h2>
            {projects.length > 0 && (
              <span className="muted">{projects.length}</span>
            )}
          </div>

          {projects.length === 0 ? (
            <div className="empty">
              <h3>No projects yet</h3>
              <p>
                Create your first project with the form. Tasks are added to a
                project.
              </p>
            </div>
          ) : (
            <ul className="card projects-list">
              {projects.map((project) => (
                <li key={project.id} className="projects-item">
                  <FavoriteButton
                    project={project}
                    onToggle={onToggleFavorite}
                  />
                  <div className="projects-item-text">
                    <h3 className="projects-item-name">
                      <a href={projectHref(project)}>{project.name}</a>
                      <span className="project-key mono">{project.key}</span>
                    </h3>
                    {project.description && (
                      <p className="projects-item-description">
                        {project.description}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  )
}
