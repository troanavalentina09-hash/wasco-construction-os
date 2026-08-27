export class ConnectionResolver {
    resolve(components, networkEntities) {
        const connections = [];
        for (const source of components) {
            const nearbyNetworkEntities = this.findNearbyNetworkEntities(source, networkEntities);
            if (nearbyNetworkEntities.length === 0) {
                continue;
            }
            for (const target of components) {
                if (source.id === target.id) {
                    continue;
                }
                const targetNearby = this.findNearbyNetworkEntities(target, nearbyNetworkEntities);
                if (targetNearby.length === 0) {
                    continue;
                }
                const throughEntityIds = this.getSharedEntityIds(nearbyNetworkEntities, targetNearby);
                if (throughEntityIds.length === 0) {
                    continue;
                }
                const distance = this.componentDistance(source, target);
                connections.push({
                    fromComponentId: source.id,
                    toComponentId: target.id,
                    throughEntityIds,
                    distance,
                    confidence: this.calculateConfidence(throughEntityIds.length, distance),
                });
            }
        }
        return connections;
    }
    findNearbyNetworkEntities(component, networkEntities) {
        const margin = 500;
        const bounds = component.geometry.bounds;
        return networkEntities.filter((entity) => entity.points.some((point) => point.x >=
            bounds.minX - margin &&
            point.x <=
                bounds.maxX + margin &&
            point.y >=
                bounds.minY - margin &&
            point.y <=
                bounds.maxY + margin));
    }
    getSharedEntityIds(first, second) {
        const secondIds = new Set(second.map((entity) => entity.id));
        return first
            .filter((entity) => secondIds.has(entity.id))
            .map((entity) => entity.id);
    }
    componentDistance(first, second) {
        const dx = first.geometry.center.x -
            second.geometry.center.x;
        const dy = first.geometry.center.y -
            second.geometry.center.y;
        return Math.hypot(dx, dy);
    }
    calculateConfidence(sharedEntityCount, distance) {
        const sharedScore = Math.min(sharedEntityCount / 10, 1);
        const distanceScore = 1 /
            (1 + distance / 10000);
        return Math.max(0, Math.min(1, sharedScore *
            distanceScore));
    }
}
//# sourceMappingURL=connection-resolver.js.map