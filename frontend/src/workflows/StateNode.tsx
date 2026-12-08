import { Handle, Position } from '@xyflow/react'
import type { Node, NodeProps } from '@xyflow/react'
import type { TaskState } from '../api/types.ts'
import TaskStateBadge from '../taskStates/TaskStateBadge.tsx'

export type StateNodeType = Node<
  { state: TaskState; isStart: boolean },
  'state'
>

/** A state in the diagram, as large as layout.ts says. */
export default function StateNode({ data }: NodeProps<StateNodeType>) {
  const { state, isStart } = data
  return (
    <div
      className="workflow-node"
      data-start={isStart || undefined}
      title={state.description || undefined}
    >
      <Handle type="target" id="in" position={Position.Left} />
      <Handle type="target" id="back-in" position={Position.Bottom} />
      <span className="workflow-node-name">{state.name}</span>
      <span className="workflow-node-meta">
        <TaskStateBadge type={state.type} />
        {isStart && <span className="muted">Start</span>}
      </span>
      <Handle type="source" id="out" position={Position.Right} />
      <Handle type="source" id="back-out" position={Position.Bottom} />
    </div>
  )
}
