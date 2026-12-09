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
      {/* React Flow draws no line without them; MoveLine ignores them. */}
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />
      <span className="workflow-node-name">{state.name}</span>
      <span className="workflow-node-meta">
        <TaskStateBadge type={state.type} />
        {isStart && <span className="muted">Start</span>}
      </span>
    </div>
  )
}
