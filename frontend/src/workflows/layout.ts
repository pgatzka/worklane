import { Graph, layout } from '@dagrejs/dagre'
import type { Workflow } from '../taskTypes/api.ts'

/** The size of a state in the diagram; see .workflow-node. */
export const NODE_WIDTH = 184
export const NODE_HEIGHT = 56

export type Position = { x: number; y: number }

/**
 * Where each state of a workflow goes in its diagram: the top left corner
 * of its box, by state id. The states are laid out from left to right
 * along the transitions, beginning with the start state.
 */
export function placeStates(workflow: Workflow): Map<string, Position> {
  const graph = new Graph()
  graph.setGraph({ rankdir: 'LR', nodesep: 32, ranksep: 96 })
  graph.setDefaultEdgeLabel(() => ({}))
  // The start state first, so that it is the leftmost of its column.
  const stateIds = [
    ...workflow.stateIds.filter((id) => id === workflow.startStateId),
    ...workflow.stateIds.filter((id) => id !== workflow.startStateId),
  ]
  for (const id of stateIds) {
    graph.setNode(id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  }
  for (const { fromStateId, toStateId } of workflow.transitions) {
    graph.setEdge(fromStateId, toStateId)
  }
  layout(graph)

  return new Map(
    stateIds.map((id) => {
      // dagre gives the center of a node.
      const { x, y } = graph.node(id)
      return [id, { x: x - NODE_WIDTH / 2, y: y - NODE_HEIGHT / 2 }]
    }),
  )
}
