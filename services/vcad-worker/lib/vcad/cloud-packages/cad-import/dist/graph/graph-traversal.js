export class GraphTraversal {
    breadthFirst(graph, startNodeId) {
        const nodeMap = new Map(graph.nodes.map((node) => [
            node.id,
            node,
        ]));
        const adjacency = new Map();
        for (const edge of graph.edges) {
            const from = adjacency.get(edge.fromNodeId) ?? [];
            from.push(edge.toNodeId);
            adjacency.set(edge.fromNodeId, from);
            const to = adjacency.get(edge.toNodeId) ?? [];
            to.push(edge.fromNodeId);
            adjacency.set(edge.toNodeId, to);
        }
        const visited = new Set();
        const queue = [
            startNodeId,
        ];
        const result = [];
        while (queue.length > 0) {
            const current = queue.shift();
            if (visited.has(current)) {
                continue;
            }
            visited.add(current);
            const node = nodeMap.get(current);
            if (node) {
                result.push(node);
            }
            for (const next of adjacency.get(current) ?? []) {
                if (!visited.has(next)) {
                    queue.push(next);
                }
            }
        }
        return result;
    }
}
//# sourceMappingURL=graph-traversal.js.map