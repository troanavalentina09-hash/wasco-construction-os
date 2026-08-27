export class ConnectedComponents {
    find(graph) {
        const adjacency = new Map();
        for (const node of graph.nodes) {
            adjacency.set(node.id, []);
        }
        for (const edge of graph.edges) {
            adjacency.get(edge.from)?.push(edge.to);
            adjacency.get(edge.to)?.push(edge.from);
        }
        const visited = new Set();
        const components = [];
        for (const node of graph.nodes) {
            if (visited.has(node.id)) {
                continue;
            }
            const stack = [node.id];
            const component = [];
            while (stack.length) {
                const current = stack.pop();
                if (visited.has(current)) {
                    continue;
                }
                visited.add(current);
                component.push(current);
                for (const neighbor of adjacency.get(current) ?? []) {
                    if (!visited.has(neighbor)) {
                        stack.push(neighbor);
                    }
                }
            }
            components.push(component);
        }
        return components;
    }
}
//# sourceMappingURL=connected-components.js.map