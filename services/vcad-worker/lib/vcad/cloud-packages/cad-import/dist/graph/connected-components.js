import { GraphTraversal, } from "./graph-traversal.js";
export class ConnectedComponents {
    traversal;
    constructor(traversal = new GraphTraversal()) {
        this.traversal = traversal;
    }
    find(graph) {
        const visited = new Set();
        const components = [];
        for (const node of graph.nodes) {
            if (visited.has(node.id)) {
                continue;
            }
            const component = this.traversal
                .breadthFirst(graph, node.id)
                .map((item) => item.id);
            component.forEach((id) => visited.add(id));
            components.push(component);
        }
        return components;
    }
}
//# sourceMappingURL=connected-components.js.map