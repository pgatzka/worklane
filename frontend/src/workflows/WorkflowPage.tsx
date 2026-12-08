import { ArrowRight, ChevronLeft } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import type { SubmitEvent } from 'react'
import { ApiError } from '../api/http.ts'
import { projectSettingsHref } from '../projects/api.ts'
import type { Project } from '../projects/api.ts'
import { ProjectNotFound } from '../projects/ProjectPage.tsx'
import { listTaskStates } from '../taskStates/api.ts'
import type { TaskState } from '../taskStates/api.ts'
import TaskStateBadge from '../taskStates/TaskStateBadge.tsx'
import {
  changeWorkflow,
  listTaskTypes,
  NOTE_MAX_LENGTH,
} from '../taskTypes/api.ts'
import type { TaskType, Workflow } from '../taskTypes/api.ts'
import TaskTypeIcon from '../taskTypes/TaskTypeIcon.tsx'
import WorkflowDiagram from './WorkflowDiagram.tsx'
import '../projects/ProjectsPage.css'
import './WorkflowPage.css'

/** The same workflow gives the same text, whatever the order it is in. */
function fingerprint(workflow: Workflow) {
  return JSON.stringify([
    workflow.startStateId,
    workflow.stateIds.toSorted(),
    workflow.transitions
      .map(({ fromStateId, toStateId, description }) =>
        [fromStateId, toStateId, description.trim()].join(' '),
      )
      .toSorted(),
  ])
}

type EditorProps = {
  type: TaskType
  /** The task states of the project, in order. */
  states: TaskState[]
  onSaved: (type: TaskType) => void
}

function WorkflowEditor({ type, states, onSaved }: EditorProps) {
  const [draft, setDraft] = useState(type.workflow)
  const [save, setSave] = useState<
    'idle' | 'saving' | 'saved' | 'failed' | 'state_in_use'
  >('idle')
  const id = useId()

  const included = states.filter((state) => draft.stateIds.includes(state.id))
  const startOptions = included.filter((state) => state.type === 'open')
  const unchanged = fingerprint(draft) === fingerprint(type.workflow)
  // The backend enforces the same rules.
  const problems = [
    !startOptions.some((state) => state.id === draft.startStateId) &&
      'Choose an open state for new tasks to start in.',
    !included.some((state) => state.type === 'done') &&
      'Add a done state, so that a task can be finished.',
  ].filter((problem) => problem !== false)

  function change(next: Workflow) {
    setDraft(next)
    setSave('idle')
  }

  function toggleState(state: TaskState, on: boolean) {
    if (on) {
      change({
        ...draft,
        stateIds: [...draft.stateIds, state.id],
        // The first open state is where tasks start until another is chosen.
        startStateId:
          draft.startStateId === '' && state.type === 'open'
            ? state.id
            : draft.startStateId,
      })
      return
    }
    const nextStart = startOptions.find((option) => option.id !== state.id)
    change({
      startStateId:
        draft.startStateId === state.id
          ? (nextStart?.id ?? '')
          : draft.startStateId,
      stateIds: draft.stateIds.filter((each) => each !== state.id),
      transitions: draft.transitions.filter(
        (transition) =>
          transition.fromStateId !== state.id &&
          transition.toStateId !== state.id,
      ),
    })
  }

  function toggleTransition(fromStateId: string, toStateId: string) {
    const without = draft.transitions.filter(
      (transition) =>
        transition.fromStateId !== fromStateId ||
        transition.toStateId !== toStateId,
    )
    change({
      ...draft,
      transitions:
        without.length < draft.transitions.length
          ? without
          : [...draft.transitions, { fromStateId, toStateId, description: '' }],
    })
  }

  function describeTransition(
    fromStateId: string,
    toStateId: string,
    description: string,
  ) {
    change({
      ...draft,
      transitions: draft.transitions.map((transition) =>
        transition.fromStateId === fromStateId &&
        transition.toStateId === toStateId
          ? { ...transition, description }
          : transition,
      ),
    })
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setSave('saving')
    try {
      const changed = await changeWorkflow(type.id, {
        ...draft,
        transitions: draft.transitions.map((transition) => ({
          ...transition,
          description: transition.description.trim(),
        })),
      })
      onSaved(changed)
      setDraft(changed.workflow)
      setSave('saved')
    } catch (error) {
      setSave(
        error instanceof ApiError && error.code === 'state_in_use'
          ? 'state_in_use'
          : 'failed',
      )
    }
  }

  return (
    <div className="workflow-layout">
      <WorkflowDiagram states={states} workflow={draft} />

      <form
        className="workflow-editor"
        aria-label={`Workflow of ${type.name}`}
        onSubmit={handleSubmit}
      >
        <section className="page-section" aria-labelledby={`${id}-states`}>
          <div>
            <h2 id={`${id}-states`}>States</h2>
            <p className="muted">
              The states a task of this type can be in.{' '}
              <a href={projectSettingsHref({ id: type.projectId })}>
                Add or change states in the project settings
              </a>
              .
            </p>
          </div>
          <ul className="card settings-list">
            {states.map((state) => (
              <li key={state.id} className="settings-item workflow-state">
                <label className="check workflow-state-check">
                  <input
                    type="checkbox"
                    aria-label={state.name}
                    checked={draft.stateIds.includes(state.id)}
                    onChange={(event) =>
                      toggleState(state, event.target.checked)
                    }
                  />
                  <span className="settings-item-name">
                    {state.name}
                    {state.description && (
                      <span className="settings-item-note muted">
                        {state.description}
                      </span>
                    )}
                  </span>
                </label>
                <TaskStateBadge type={state.type} />
              </li>
            ))}
          </ul>
          <div className="field workflow-start">
            <label className="field-label" htmlFor={`${id}-start`}>
              New tasks start in
            </label>
            <select
              id={`${id}-start`}
              className="input"
              aria-describedby={`${id}-start-hint`}
              value={
                startOptions.some((state) => state.id === draft.startStateId)
                  ? draft.startStateId
                  : ''
              }
              disabled={startOptions.length === 0}
              onChange={(event) =>
                change({ ...draft, startStateId: event.target.value })
              }
            >
              <option value="" disabled>
                {startOptions.length === 0
                  ? 'No open state in the workflow'
                  : 'Choose a state'}
              </option>
              {startOptions.map((state) => (
                <option key={state.id} value={state.id}>
                  {state.name}
                </option>
              ))}
            </select>
            <span id={`${id}-start-hint`} className="field-hint">
              One of the open states of the workflow.
            </span>
          </div>
        </section>

        <section className="page-section" aria-labelledby={`${id}-moves`}>
          <div>
            <h2 id={`${id}-moves`}>Transitions</h2>
            <p className="muted">
              Where a task can move to from each state. Tick a state to allow
              the move, and say when to make it if that helps.
            </p>
          </div>
          {included.map((from) => (
            <fieldset key={from.id} className="card workflow-moves">
              <legend className="workflow-moves-legend">
                From <strong>{from.name}</strong> to
              </legend>
              {included.length === 1 && (
                <p className="muted">
                  There is no other state in the workflow to move to.
                </p>
              )}
              {included
                .filter((to) => to.id !== from.id)
                .map((to) => {
                  const transition = draft.transitions.find(
                    (each) =>
                      each.fromStateId === from.id && each.toStateId === to.id,
                  )
                  return (
                    <div key={to.id} className="workflow-move">
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={transition !== undefined}
                          aria-label={`From ${from.name} to ${to.name}`}
                          onChange={() => toggleTransition(from.id, to.id)}
                        />
                        <ArrowRight aria-hidden="true" />
                        {to.name}
                      </label>
                      {transition && (
                        <input
                          className="input"
                          placeholder="When to make this move (optional)"
                          aria-label={`Description of the move from ${from.name} to ${to.name}`}
                          maxLength={NOTE_MAX_LENGTH}
                          value={transition.description}
                          onChange={(event) =>
                            describeTransition(
                              from.id,
                              to.id,
                              event.target.value,
                            )
                          }
                        />
                      )}
                    </div>
                  )
                })}
            </fieldset>
          ))}
        </section>

        <div className="workflow-save">
          {problems.length > 0 && (
            <div className="alert alert-warning" role="status">
              <span className="alert-title">The workflow is not complete</span>
              {problems.map((problem) => (
                <span key={problem}>{problem}</span>
              ))}
            </div>
          )}
          {(save === 'failed' || save === 'state_in_use') && (
            <div className="alert alert-danger" role="alert">
              <span className="alert-title">Could not save the workflow</span>
              <span>
                {save === 'state_in_use'
                  ? 'Tasks of this type are in a state that you took out. Move them to another state first, or keep the state.'
                  : 'Nothing was lost. Check your connection and try again.'}
              </span>
            </div>
          )}
          <div className="settings-form-actions">
            {save === 'saved' && (
              <span className="muted" role="status">
                Saved
              </span>
            )}
            <button
              type="button"
              className="btn btn-ghost"
              disabled={unchanged || save === 'saving'}
              onClick={() => change(type.workflow)}
            >
              Discard changes
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={unchanged || problems.length > 0 || save === 'saving'}
            >
              {save === 'saving' ? 'Saving…' : 'Save workflow'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}

type Props = {
  /** undefined: there is no project with the id in the address. */
  project: Project | undefined
  /** The id of the task type in the address. */
  typeId: string | undefined
}

/**
 * Where the workflow of one task type is set: the states its tasks can be
 * in and the moves between them, beside a diagram of both.
 */
export default function WorkflowPage({ project, typeId }: Props) {
  const [types, setTypes] = useState<TaskType[]>([])
  const [states, setStates] = useState<TaskState[]>([])
  const [load, setLoad] = useState<'loading' | 'failed' | 'ready'>('loading')
  const [attempt, setAttempt] = useState(0)
  const projectId = project?.id

  useEffect(() => {
    if (projectId === undefined) {
      return
    }
    let ignore = false
    Promise.all([listTaskTypes(projectId), listTaskStates(projectId)]).then(
      ([loadedTypes, loadedStates]) => {
        if (!ignore) {
          setTypes(loadedTypes)
          setStates(loadedStates)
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

  if (!project) {
    return <ProjectNotFound />
  }

  const type = types.find((each) => each.id === typeId)

  return (
    <main className="page">
      <header className="project-header">
        <a className="project-back" href={projectSettingsHref(project)}>
          <ChevronLeft aria-hidden="true" />
          Settings of {project.name}
        </a>
        <div className="project-title">
          <h1>Workflow</h1>
          {type && (
            <span className="workflow-type">
              <TaskTypeIcon type={type} />
              {type.name}
            </span>
          )}
        </div>
        {type?.description && (
          <p className="project-description">{type.description}</p>
        )}
      </header>

      {load === 'loading' && (
        <div className="card workflow-diagram" role="status">
          <span className="muted">Loading the workflow…</span>
        </div>
      )}

      {load === 'failed' && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not load the workflow</span>
          <span>The server did not answer. The workflow is still saved.</span>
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

      {load === 'ready' && !type && (
        <div className="empty">
          <h3>No such task type</h3>
          <p>It may have been deleted. The project settings list the types.</p>
          <a className="btn btn-primary" href={projectSettingsHref(project)}>
            Go to the settings
          </a>
        </div>
      )}

      {load === 'ready' && type && (
        <WorkflowEditor
          key={type.id}
          type={type}
          states={states}
          onSaved={(changed) =>
            setTypes((current) =>
              current.map((each) => (each.id === changed.id ? changed : each)),
            )
          }
        />
      )}
    </main>
  )
}
