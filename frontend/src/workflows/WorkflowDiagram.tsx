import { Controls, MarkerType, ReactFlow } from '@xyflow/react'
import type { ReactFlowInstance } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useEffect, useMemo, useState } from 'react'
import type { TaskState, Workflow } from '../api/types.ts'
import { layOut, NODE_HEIGHT, NODE_WIDTH } from './layout.ts'
import MoveLine from './MoveLine.tsx'
import type { MoveLineType } from './MoveLine.tsx'
import { linesOf } from './moves.ts'
import StateNode from './StateNode.tsx'
import type { StateNodeType } from './StateNode.tsx'
import './WorkflowDiagram.css'

const NODE_TYPES = { state: StateNode }
const EDGE_TYPES = { move: MoveLine }
const ARROW = { type: MarkerType.ArrowClosed, width: 18, height: 18 }
const BACK_ARROW = { ...ARROW, orient: 'auto-start-reverse' }
const FIT = { padding: '40px', maxZoom: 1 } as const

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
  const [flow, setFlow] =
    useState<ReactFlowInstance<StateNodeType, MoveLineType>>()

  const { nodes, edges } = useMemo(() => {
    const lines = linesOf(workflow, states)
    const { positions, routes } = layOut(workflow, lines)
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
      edges: routes.map((route): MoveLineType => ({
        id: `${route.from} ${route.to}`,
        type: 'move',
        source: route.from,
        target: route.to,
        ariaLabel: route.label,
        markerEnd: ARROW,
        markerStart: route.both ? BACK_ARROW : undefined,
        data: { route },
      })),
    }
  }, [states, workflow])

  // The whole picture stays in view when it or the window changes.
  useEffect(() => {
    if (!flow) {
      return
    }
    const fit = () => void flow.fitView(FIT)
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [flow, nodes])

  return (
    <section
      className="card workflow-diagram"
      aria-label="Diagram of the workflow"
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        onInit={setFlow}
        fitView
        fitViewOptions={FIT}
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
