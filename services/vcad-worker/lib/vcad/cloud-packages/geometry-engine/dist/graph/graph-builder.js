import { NodeRegistry } from "./node-registry.js";
export class GraphBuilder {
    nodeTolerance;
    useZ;
    constructor(nodeTolerance = 0.001, useZ = true) {
        this.nodeTolerance = nodeTolerance;
        this.useZ = useZ;
    }
    build(entities) {
        const registry = new NodeRegistry(this.nodeTolerance, this.useZ);
        const edges = [];
        for (const entity of entities) {
            if (entity.type !== "line" &&
                entity.type !== "polyline") {
                continue;
            }
            if (entity.points.length < 2) {
                continue;
            }
            for (let i = 0; i < entity.points.length - 1; i++) {
                const start = entity.points[i];
                const end = entity.points[i + 1];
                const startNode = registry.getOrCreate(start);
                const endNode = registry.getOrCreate(end);
                edges.push({
                    id: `${entity.id}-edge-${i}`,
                    from: startNode.id,
                    to: endNode.id,
                    entityId: entity.id,
                });
            }
        }
        return {
            nodes: registry.getAll(),
            edges,
        };
    }
}
//# sourceMappingURL=graph-builder.js.map