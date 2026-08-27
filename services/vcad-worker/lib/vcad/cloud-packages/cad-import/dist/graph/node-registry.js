export class NodeRegistry {
    nodes = new Map();
    add(node) {
        this.nodes.set(node.id, node);
    }
    get(id) {
        return this.nodes.get(id);
    }
    all() {
        return [
            ...this.nodes.values(),
        ];
    }
    size() {
        return this.nodes.size;
    }
}
//# sourceMappingURL=node-registry.js.map