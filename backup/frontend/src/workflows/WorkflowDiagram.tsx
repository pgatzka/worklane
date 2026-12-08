import {
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
} from '@xyflow/react'
import type { Edge, Node, NodeProps } from '@xyflow/react'
import { useMemo } from 'react'
import type { TaskState } from '../taskStates/api.ts'
import TaskStateBadge from '../taskStates/TaskStateBadge.tsx'
import type { Workflow } from '../taskTypes/api.ts'
import { NODE_HEIGHT, NODE_WIDTH, placeStates } from './layout.ts'
import '@xyflow/react/dist/style.css'
import './WorkflowPage.css'

type StateNode = Node<{ state: TaskState; isStart: boolean }, 'state'>

function StateNodeBox({ data }: NodeProps<StateNode>) {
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

const NODE_TYPES = { state: StateNodeBox }

// A description is a sentence or two; an arrow has room for a few words.
const LABEL_MAX_LENGTH = 32

function shortened(text: string) {
  return text.length > LABEL_MAX_LENGTH
    ? `${text.slice(0, LABEL_MAX_LENGTH - 1).trimEnd()}…`
    : text
}

const ARROW = { type: MarkerType.ArrowClosed, width: 18, height: 18 }

type Props = {
  /** The task states of the project; the diagram shows those in use. */
  states: TaskState[]
  workflow: Workflow
}

/**
 * A workflow as a picture: its states as boxes and its transitions as
 * arrows. It cannot be changed here, only moved and zoomed.
 */
export default function WorkflowDiagram({ states, workflow }: Props) {
  const nodes = useMemo<StateNode[]>(() => {
    const positions = placeStates(workflow)
    return states.flatMap((state) => {
      const position = positions.get(state.id)
      return position
        ? [
            {
              id: state.id,
              type: 'state' as const,
              position,
              width: NODE_WIDTH,
              height: NODE_HEIGHT,
              data: { state, isStart: state.id === workflow.startStateId },
            },
          ]
        : []
    })
  }, [states, workflow])

  const edges = useMemo<Edge[]>(() => {
    const x = new Map(nodes.map((node) => [node.id, node.position.x]))
    // Whether a move goes in the reading direction; between two states
    // in one column, one of the two directions counts as that.
    const forwards = (from: string, to: string) => {
      const distance = (x.get(to) ?? 0) - (x.get(from) ?? 0)
      return distance > 0 || (distance === 0 && from < to)
    }
    return workflow.transitions.flatMap((transition) => {
      const { fromStateId, toStateId, description } = transition
      const forward = forwards(fromStateId, toStateId)
      const back = workflow.transitions.find(
        (each) =>
          each.fromStateId === toStateId && each.toStateId === fromStateId,
      )
      // A move and the move back are one line with an arrow at each end,
      // drawn for the one that goes forwards.
      if (back && !forward) {
        return []
      }
      const label = [description, back?.description]
        .filter(Boolean)
        .map((text) => shortened(text ?? ''))
        .join(' / ')
      return [
        {
          id: `${fromStateId} ${toStateId}`,
          source: fromStateId,
          target: toStateId,
          // A move against the reading direction goes around below.
          sourceHandle: forward ? 'out' : 'back-out',
          targetHandle: forward ? 'in' : 'back-in',
          label: label || undefined,
          markerEnd: ARROW,
          markerStart: back ? ARROW : undefined,
        },
      ]
    })
  }, [nodes, workflow])

  return (
    <div
      className="card workflow-diagram"
      role="img"
      aria-label="Diagram of the workflow"
    >
      <ReactFlow
        // The picture fits the view again when a state comes or goes.
        key={nodes.map((node) => node.id).join(' ')}
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={{ padding: '32px', maxZoom: 1 }}
        minZoom={0.25}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
      >
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
}
