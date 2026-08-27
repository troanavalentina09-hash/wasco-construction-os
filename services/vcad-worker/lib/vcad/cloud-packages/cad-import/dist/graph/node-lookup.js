export class NodeLookup {
    nodes;
    constructor(nodes) {
        this.nodes = nodes;
    }
    find(point, tolerance = 1) {
        return this.nodes.find((node) => Math.hypot(node.position.x -
            point.x, node.position.y -
            point.y) <= tolerance);
    }
}
//# sourceMappingURL=node-lookup.js.map