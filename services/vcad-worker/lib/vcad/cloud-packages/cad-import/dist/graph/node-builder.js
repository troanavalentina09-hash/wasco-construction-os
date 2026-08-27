export class NodeBuilder {
    build(groups) {
        return groups.map((group) => ({
            id: group.id,
            position: {
                x: group.centerX,
                y: group.centerY,
            },
            entityIds: group.endpoints.map((endpoint) => endpoint.entityId),
        }));
    }
}
//# sourceMappingURL=node-builder.js.map