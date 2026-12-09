import { useId, useState } from 'react'
import type { SubmitEvent } from 'react'
import { flushSync } from 'react-dom'
import type { TaskState, TaskType, Workflow } from '../api/types.ts'
import ErrorAlert from '../shared/ErrorAlert.tsx'
import { showNotice } from '../shared/noticeStore.ts'
import { useUnsavedChanges } from '../shared/unsavedStore.ts'
import { useChangeWorkflow } from '../taskTypes/taskTypes.ts'
import { problemsOf, sameWorkflow, stuckStates } from './draft.ts'
import StatesSection from './StatesSection.tsx'
import TransitionsSection from './TransitionsSection.tsx'
import WorkflowDiagram from './WorkflowDiagram.tsx'
import './WorkflowEditor.css'

type Props = {
  projectKey: string
  type: TaskType
  /** The task states of the project. */
  states: TaskState[]
}

/** Sets the workflow of a task type, beside a diagram of it. */
export default function WorkflowEditor({ projectKey, type, states }: Props) {
  // Nothing is changed yet while there is no draft.
  const [draft, setDraft] = useState<Workflow>()
  const { mutate, isPending, error, reset } = useChangeWorkflow(
    projectKey,
    type.key,
  )
  const workflow = draft ?? type.workflow
  const unchanged = sameWorkflow(workflow, type.workflow)
  const problems = problemsOf(workflow, states)
  const stuck = problems.length === 0 ? stuckStates(workflow, states) : []
  const statusId = useId()
  useUnsavedChanges(!unchanged && !isPending)

  function change(next: Workflow | undefined) {
    setDraft(next)
    reset()
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    mutate(workflow, {
      onSuccess: () => {
        flushSync(() => setDraft(undefined))
        showNotice('Workflow saved')
        // The button is disabled now and cannot keep the focus.
        document.getElementById(statusId)?.focus()
      },
    })
  }

  return (
    <div className="workflow-layout">
      <WorkflowDiagram states={states} workflow={workflow} />

      <form
        className="workflow-form"
        aria-label={`Workflow of ${type.name}`}
        onSubmit={handleSubmit}
      >
        <StatesSection
          projectKey={projectKey}
          states={states}
          workflow={workflow}
          onChange={change}
        />
        <TransitionsSection
          states={states.filter(({ key }) => workflow.states.includes(key))}
          workflow={workflow}
          onChange={change}
        />

        <div className="workflow-save">
          {problems.length > 0 && (
            <div className="alert alert-warning" role="status">
              <span className="alert-title">The workflow is not complete</span>
              {problems.map((problem) => (
                <span key={problem}>{problem}</span>
              ))}
            </div>
          )}
          {stuck.length > 0 && (
            <div className="alert alert-warning" role="status">
              <span className="alert-title">Tasks can get stuck</span>
              <span>
                No move leads on to a done state from:{' '}
                {stuck.map(({ name }) => name).join(', ')}. You can save it like
                this.
              </span>
            </div>
          )}
          <ErrorAlert title="Could not save the workflow" error={error} />
          <div className="actions">
            <span
              id={statusId}
              className="workflow-save-status muted"
              tabIndex={-1}
            >
              {unchanged ? 'No changes' : 'Not saved yet'}
            </span>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={unchanged || isPending}
              onClick={() => change(undefined)}
            >
              Discard changes
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={unchanged || problems.length > 0 || isPending}
            >
              {isPending ? 'Saving…' : 'Save workflow'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
