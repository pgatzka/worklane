import { useState } from 'react'
import type { SubmitEvent } from 'react'
import type { TaskState, TaskType, Workflow } from '../api/types.ts'
import ErrorAlert from '../shared/ErrorAlert.tsx'
import { showNotice } from '../shared/noticeStore.ts'
import UnsavedChanges from '../shared/UnsavedChanges.tsx'
import { useChangeWorkflow } from '../taskTypes/taskTypes.ts'
import { problemsOf, sameWorkflow } from './draft.ts'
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

  function change(next: Workflow | undefined) {
    setDraft(next)
    reset()
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    mutate(workflow, {
      onSuccess: () => {
        setDraft(undefined)
        showNotice('Workflow saved')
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
          <ErrorAlert title="Could not save the workflow" error={error} />
          <div className="actions">
            <span className="workflow-save-status muted">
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
        <UnsavedChanges when={!unchanged && !isPending} />
      </form>
    </div>
  )
}
