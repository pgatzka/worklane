import { useEffect, useId, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import {
  createTask,
  DESCRIPTION_MAX_LENGTH,
  listTasks,
  TITLE_MAX_LENGTH,
} from './api.ts'
import type { Task } from './api.ts'
import './TasksPage.css'

function CreateTaskForm({ onCreated }: { onCreated: (task: Task) => void }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [titleMissing, setTitleMissing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const titleInput = useRef<HTMLInputElement>(null)
  const titleErrorId = useId()

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    if (title.trim() === '') {
      setTitleMissing(true)
      titleInput.current?.focus()
      return
    }

    setSaving(true)
    setFailed(false)
    try {
      onCreated(await createTask({ title, description }))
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
        <button type="submit" className="btn btn-primary" disabled={saving}>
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

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [load, setLoad] = useState<'loading' | 'failed' | 'ready'>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let ignore = false
    listTasks().then(
      (loaded) => {
        if (!ignore) {
          setTasks(loaded)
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
  }, [attempt])

  function retry() {
    setLoad('loading')
    setAttempt((count) => count + 1)
  }

  return (
    <main className="page">
      <h1>Tasks</h1>

      <div className="page-split">
        <div className="page-split-side">
          <CreateTaskForm
            onCreated={(task) => setTasks((current) => [task, ...current])}
          />
        </div>

        <section className="page-section" aria-labelledby="tasks-heading">
          <div className="page-section-header">
            <h2 id="tasks-heading">All tasks</h2>
            {load === 'ready' && tasks.length > 0 && (
              <span className="muted">{tasks.length}</span>
            )}
          </div>

          {load === 'loading' && <TaskListSkeleton />}

          {load === 'failed' && (
            <div className="alert alert-danger" role="alert">
              <span className="alert-title">Could not load the tasks</span>
              <span>
                The server did not answer. Your tasks are still saved.
              </span>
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
                Create your first task with the form and it will show up here.
              </p>
            </div>
          )}

          {load !== 'loading' && tasks.length > 0 && (
            <ul className="card tasks-list">
              {tasks.map((task) => (
                <li key={task.id} className="tasks-item">
                  <h3 className="tasks-item-title">{task.title}</h3>
                  {task.description && (
                    <p className="tasks-item-description">{task.description}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  )
}
