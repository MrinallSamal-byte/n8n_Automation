import { ConflictError, ValidationError, workflowBlueprintSchema } from "@automation-platform/shared";

export function validateBlueprint(input: unknown) {
  const blueprint = workflowBlueprintSchema.parse(input);
  const nodeIds = new Set(blueprint.nodes.map((node) => node.id));

  for (const edge of blueprint.edges) {
    if (!nodeIds.has(edge.sourceNodeId)) {
      throw new ValidationError(`Edge ${edge.id} references missing source node ${edge.sourceNodeId}`);
    }
    if (!nodeIds.has(edge.targetNodeId)) {
      throw new ValidationError(`Edge ${edge.id} references missing target node ${edge.targetNodeId}`);
    }
  }

  if (!blueprint.nodes.some((node) => node.type.startsWith("trigger."))) {
    throw new ValidationError("Workflow blueprint must include at least one trigger node");
  }

  return blueprint;
}

export function assertNoAutomationLinkCycles(edges: Array<{ sourceVersionId: string; targetVersionId: string }>) {
  const graph = new Map<string, string[]>();
  for (const edge of edges) {
    graph.set(edge.sourceVersionId, [...(graph.get(edge.sourceVersionId) ?? []), edge.targetVersionId]);
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();

  function walk(node: string) {
    if (visiting.has(node)) {
      throw new ConflictError(`Automation link cycle detected at ${node}`);
    }
    if (visited.has(node)) {
      return;
    }

    visiting.add(node);
    for (const target of graph.get(node) ?? []) {
      walk(target);
    }
    visiting.delete(node);
    visited.add(node);
  }

  for (const node of graph.keys()) {
    walk(node);
  }
}

