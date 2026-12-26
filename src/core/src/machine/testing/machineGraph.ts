import { getStateNodes as activeNodes, type AnyStateMachine, type StateValue } from "xstate";
import {
  getStateNodes,
  toDirectedGraph,
  type AnyStateNode,
  type DirectedGraphNode,
} from "xstate/graph";

// Structural checks complement paths through the actual guards. A targetless
// ancestor handler (e.g. SET_EDITOR_REF) cannot get a stuck leaf out of its state.
function collectExits(graph: DirectedGraphNode, exits: Set<string>) {
  const { stateNode } = graph;
  const changesState = graph.edges.some(({ target }) => target !== stateNode);
  // Eventless transitions are separate from the event edges.
  if (changesState || stateNode.always?.some((t) => t.target?.some((node) => node !== stateNode))) {
    exits.add(stateNode.id);
  }
  for (const child of graph.children) collectExits(child, exits);
}

function hasExit(node: AnyStateNode, exits: Set<string>): boolean {
  return exits.has(node.id) || (!!node.parent && hasExit(node.parent, exits));
}

export function summarizeMachineGraph(machine: AnyStateMachine) {
  const nodes = getStateNodes(machine);
  const leaves = nodes.filter((node) => node.type === "atomic" || node.type === "final");
  const exits = new Set<string>();
  collectExits(toDirectedGraph(machine), exits);

  return {
    leafStateIds: leaves.map((node) => node.id),
    compoundStateIds: nodes.filter((node) => node.type === "compound").map((node) => node.id),
    deadEndLeafStateIds: leaves
      .filter((node) => node.type !== "final" && !hasExit(node, exits))
      .map((node) => node.id),
    invocations: [machine.root, ...nodes].flatMap((node) =>
      node.invoke.map(({ id, src, systemId }) => ({ stateId: node.id, id, src, systemId })),
    ),
    unreachableLeaves(values: StateValue[]) {
      const reached = new Set(
        values.flatMap((value) => activeNodes(machine.root, value).map((node) => node.id)),
      );
      return leaves.map((node) => node.id).filter((id) => !reached.has(id));
    },
  };
}
