export class EdgeBuilder {
    build(segment, fromNode, toNode) {
        return {
            id: segment.id,
            fromNodeId: fromNode.id,
            toNodeId: toNode.id,
            entityIds: [
                segment.entityId,
            ],
            length: this.calculateLength(fromNode, toNode),
        };
    }
    calculateLength(fromNode, toNode) {
        const dx = toNode.position.x -
            fromNode.position.x;
        const dy = toNode.position.y -
            fromNode.position.y;
        const dz = (toNode.position.z ??
            0) -
            (fromNode.position.z ??
                0);
        return Math.hypot(dx, dy, dz);
    }
}
//# sourceMappingURL=edge-builder.js.map