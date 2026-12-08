import { ArrowRight } from 'lucide-react'
import { useId } from 'react'
import { limits } from '../api/generated/limits.ts'
import type { TaskState, Workflow } from '../api/types.ts'
import {
  describeTransition,
  findTransition,
  toggleTransition,
} from './draft.ts'
import './TransitionsSection.css'

type Props = {
  /** The states of the workflow. */
  states: TaskState[]
  workflow: Workflow
  onChange: (workflow: Workflow) => void
}

/** Where a task can move to from each state. */
export default function TransitionsSection({
  states,
  workflow,
  onChange,
}: Props) {
  const headingId = useId()
  return (
    <section className="page-section" aria-labelledby={headingId}>
      <div>
        <h2 id={headingId}>Transitions</h2>
        <p className="muted">
          Where a task can move to from each state. Tick a state to allow the
          move, and say when to make it if that helps.
        </p>
      </div>
      {states.map((from) => (
        <fieldset key={from.key} className="card workflow-moves">
          <legend className="workflow-moves-legend">
            From <strong>{from.name}</strong> to
          </legend>
          {states.length === 1 && (
            <p className="muted">
              There is no other state in the workflow to move to.
            </p>
          )}
          {states
            .filter((to) => to !== from)
            .map((to) => {
              const move = { from: from.key, to: to.key }
              const transition = findTransition(workflow, move)
              return (
                <div key={to.key} className="workflow-move">
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={transition !== undefined}
                      aria-label={`From ${from.name} to ${to.name}`}
                      onChange={() =>
                        onChange(toggleTransition(workflow, move))
                      }
                    />
                    <ArrowRight aria-hidden="true" />
                    <span className="workflow-move-name">{to.name}</span>
                  </label>
                  {transition && (
                    <input
                      className="input"
                      placeholder="When to make this move (optional)"
                      aria-label={`Description of the move from ${from.name} to ${to.name}`}
                      maxLength={limits.TransitionRequest.description}
                      value={transition.description}
                      onChange={(event) =>
                        onChange(
                          describeTransition(
                            workflow,
                            move,
                            event.target.value,
                          ),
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
  )
}
