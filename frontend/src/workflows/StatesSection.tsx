import { useId } from 'react'
import { Link } from 'react-router'
import type { TaskState, Workflow } from '../api/types.ts'
import { projectSettingsPath } from '../projects/paths.ts'
import SelectField from '../shared/SelectField.tsx'
import TaskStateBadge from '../taskStates/TaskStateBadge.tsx'
import { toggleState } from './draft.ts'
import './StatesSection.css'

type Props = {
  projectKey: string
  /** The task states of the project. */
  states: TaskState[]
  workflow: Workflow
  onChange: (workflow: Workflow) => void
}

/** Which states a workflow has and where new tasks start. */
export default function StatesSection({
  projectKey,
  states,
  workflow,
  onChange,
}: Props) {
  const headingId = useId()
  const startOptions = states.filter(
    ({ key, type }) => type === 'open' && workflow.states.includes(key),
  )
  return (
    <section className="page-section" aria-labelledby={headingId}>
      <div>
        <h2 id={headingId}>States</h2>
        <p className="muted">
          The states a task of this type can be in.{' '}
          <Link to={projectSettingsPath(projectKey)}>
            Add or change states in the project settings
          </Link>
          .
        </p>
      </div>
      <ul className="card list">
        {states.map((state) => (
          <li key={state.key} className="list-item">
            <label className="check workflow-state">
              <input
                type="checkbox"
                aria-label={state.name}
                checked={workflow.states.includes(state.key)}
                onChange={() => onChange(toggleState(workflow, state, states))}
              />
              <span className="list-item-text">
                <span className="list-item-name">{state.name}</span>
                <span className="list-item-note">{state.description}</span>
              </span>
            </label>
            <TaskStateBadge type={state.type} />
          </li>
        ))}
      </ul>
      <SelectField
        label="New tasks start in"
        hint="One of the open states of the workflow."
        value={workflow.start}
        options={startOptions.map(({ key, name }) => ({
          value: key,
          label: name,
        }))}
        placeholder={
          workflow.start === '' ? 'No open state in the workflow' : undefined
        }
        disabled={startOptions.length === 0}
        onChange={(start) => onChange({ ...workflow, start })}
      />
    </section>
  )
}
