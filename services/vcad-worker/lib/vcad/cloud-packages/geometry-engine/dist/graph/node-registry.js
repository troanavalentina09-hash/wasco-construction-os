export class NodeRegistry {
    tolerance;
    useZ;
    nodes = new Map();
    constructor(tolerance = 0.001, useZ = true) {
        this.tolerance = tolerance;
        this.useZ = useZ;
    }
    getOrCreate(point) {
        const x = Math.round(point.x / this.tolerance);
        const y = Math.round(point.y / this.tolerance);
        const z = Math.round((point.z ?? 0) / this.tolerance);
        const key = this.useZ
            ? `${x}:${y}:${z}`
            : `${x}:${y}`;
        const existing = this.nodes.get(key);
        if (existing) {
            return existing;
        }
        const node = {
            id: crypto.randomUUID(),
            x: point.x,
            y: point.y,
            z: point.z,
        };
        this.nodes.set(key, node);
        return node;
    }
    getAll() {
        return [...this.nodes.values()];
    }
}
//# sourceMappingURL=node-registry.js.map