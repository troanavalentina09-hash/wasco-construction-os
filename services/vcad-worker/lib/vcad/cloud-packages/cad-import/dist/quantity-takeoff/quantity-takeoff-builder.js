export class QuantityTakeoffBuilder {
    build(system, entities) {
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const networkEntityIds = new Set();
        for (const node of system.nodes) {
            for (const entityId of node.entityIds) {
                networkEntityIds.add(entityId);
            }
        }
        let ductLength = 0;
        for (const entityId of networkEntityIds) {
            const entity = entityById.get(entityId);
            if (!entity) {
                continue;
            }
            ductLength +=
                this.entityLength(entity);
        }
        const componentCounts = {};
        for (const component of system.components) {
            componentCounts[component.type] =
                (componentCounts[component.type] ?? 0) + 1;
        }
        return {
            systemId: system.id,
            ductLength,
            componentCounts,
            networkEntityCount: networkEntityIds.size,
        };
    }
    entityLength(entity) {
        const points = entity.points;
        if (points.length <
            2) {
            return 0;
        }
        let total = 0;
        for (let index = 1; index <
            points.length; index++) {
            const first = points[index - 1];
            const second = points[index];
            if (!first ||
                !second) {
                continue;
            }
            total +=
                Math.hypot(second.x -
                    first.x, second.y -
                    first.y, (second.z ?? 0) -
                    (first.z ?? 0));
        }
        return total;
    }
}
//# sourceMappingURL=quantity-takeoff-builder.js.map