import { Controls, ReactFlow } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useMemo } from 'react'
import type { TaskState, Workflow } from '../api/types.ts'
import { edgesOf } from './edges.ts'
import { NODE_HEIGHT, NODE_WIDTH, placeStates } from './layout.ts'
import StateNode from './StateNode.tsx'
import type { StateNodeType } from './StateNode.tsx'
import './WorkflowDiagram.css'

const NODE_TYPES = { state: StateNode }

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
  const { nodes, edges } = useMemo(() => {
    const positions = placeStates(workflow)
    return {
      nodes: states.flatMap((state): StateNodeType[] => {
        const position = positions.get(state.key)
        return position
          ? [
              {
                id: state.key,
                type: 'state',
                position,
                width: NODE_WIDTH,
                height: NODE_HEIGHT,
                data: { state, isStart: state.key === workflow.start },
              },
            ]
          : []
      }),
      edges: edgesOf(workflow, (key) => positions.get(key)?.x ?? 0),
    }
  }, [states, workflow])

  return (
    <section
      className="card workflow-diagram"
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
        // The wheel scrolls the page; the buttons zoom.
        zoomOnScroll={false}
        preventScrolling={false}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
      >
        <Controls showInteractive={false} />
      </ReactFlow>
    </section>
  )
}
