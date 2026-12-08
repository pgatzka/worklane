import { Graph, layout } from '@dagrejs/dagre'
import type { Workflow } from '../api/types.ts'

/** The size of a state in the diagram. */
export const NODE_WIDTH = 184
export const NODE_HEIGHT = 56

type Position = { x: number; y: number }

/**
 * Where each state of a workflow goes in its diagram: the top left corner
 * of its box, by the key of the state. The states are laid out from left to
 * right along the transitions, beginning with the start state.
 */
export function placeStates(workflow: Workflow): Map<string, Position> {
  const graph = new Graph()
  graph.setGraph({ rankdir: 'LR', nodesep: 32, ranksep: 96 })
  graph.setDefaultEdgeLabel(() => ({}))
  // The start state first, so that it is the leftmost of its column.
  const keys = workflow.states.toSorted(
    (one, other) =>
      Number(other === workflow.start) - Number(one === workflow.start),
  )
  for (const key of keys) {
    graph.setNode(key, { width: NODE_WIDTH, height: NODE_HEIGHT })
  }
  for (const { from, to } of workflow.transitions) {
    graph.setEdge(from, to)
  }
  layout(graph)

  return new Map(
    keys.map((key) => {
      // dagre gives the center of a node.
      const { x, y } = graph.node(key)
      return [key, { x: x - NODE_WIDTH / 2, y: y - NODE_HEIGHT / 2 }]
    }),
  )
}
