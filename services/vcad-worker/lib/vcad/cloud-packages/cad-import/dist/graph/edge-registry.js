export class EdgeRegistry {
    edges = new Map();
    add(edge) {
        this.edges.set(edge.id, edge);
    }
    all() {
        return [
            ...this.edges.values(),
        ];
    }
    size() {
        return this.edges.size;
    }
}
//# sourceMappingURL=edge-registry.js.map