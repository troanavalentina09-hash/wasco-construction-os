export class NetworkFragmentBuilder {
    build(graph) {
        const nodeById = new Map(graph.nodes.map((node) => [
            node.id,
            node,
        ]));
        const adjacency = new Map();
        for (const node of graph.nodes) {
            adjacency.set(node.id, new Set());
        }
        for (const edge of graph.edges) {
            adjacency
                .get(edge.fromNodeId)
                ?.add(edge.toNodeId);
            adjacency
                .get(edge.toNodeId)
                ?.add(edge.fromNodeId);
        }
        const visited = new Set();
        const fragments = [];
        /*
         * Sortarea face ID-urile stabile
         * indiferent de ordinea interna
         * a Map-urilor.
         */
        const orderedNodes = [...graph.nodes].sort((a, b) => a.id.localeCompare(b.id));
        for (const startNode of orderedNodes) {
            if (visited.has(startNode.id)) {
                continue;
            }
            const fragmentNodes = this.traverse(startNode.id, adjacency, nodeById, visited);
            const fragmentNodeIds = new Set(fragmentNodes.map((node) => node.id));
            const fragmentEdges = graph.edges.filter((edge) => fragmentNodeIds.has(edge.fromNodeId) &&
                fragmentNodeIds.has(edge.toNodeId));
            const entityIds = new Set();
            for (const node of fragmentNodes) {
                for (const entityId of node.entityIds) {
                    entityIds.add(entityId);
                }
            }
            for (const edge of fragmentEdges) {
                for (const entityId of edge.entityIds) {
                    entityIds.add(entityId);
                }
            }
            fragments.push({
                id: `NET-FRAG-${String(fragments.length +
                    1).padStart(4, "0")}`,
                nodes: fragmentNodes,
                edges: fragmentEdges,
                entityIds: [...entityIds],
            });
        }
        return fragments;
    }
    traverse(startNodeId, adjacency, nodeById, visited) {
        const result = [];
        const queue = [
            startNodeId,
        ];
        let index = 0;
        while (index <
            queue.length) {
            const currentId = queue[index++];
            if (visited.has(currentId)) {
                continue;
            }
            visited.add(currentId);
            const node = nodeById.get(currentId);
            if (!node) {
                continue;
            }
            result.push(node);
            for (const neighborId of adjacency.get(currentId) ?? []) {
                if (!visited.has(neighborId)) {
                    queue.push(neighborId);
                }
            }
        }
        return result.sort((a, b) => a.id.localeCompare(b.id));
    }
}
//# sourceMappingURL=network-fragment-builder.js.map