export class GraphValidator {
    validate(graph) {
        const nodeIds = new Set(graph.nodes.map((node) => node.id));
        for (const edge of graph.edges) {
            if (!nodeIds.has(edge.fromNodeId)) {
                throw new Error(`Unknown node ${edge.fromNodeId}`);
            }
            if (!nodeIds.has(edge.toNodeId)) {
                throw new Error(`Unknown node ${edge.toNodeId}`);
            }
        }
    }
}
//# sourceMappingURL=graph-validator.js.map