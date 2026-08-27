export class EndpointRegistry {
    endpoints = [];
    add(endpoint) {
        this.endpoints.push(endpoint);
    }
    all() {
        return this.endpoints;
    }
    clear() {
        this.endpoints.length = 0;
    }
    groupByTolerance(tolerance) {
        const groups = [];
        let nextId = 1;
        for (const endpoint of this.endpoints) {
            let found;
            for (const group of groups) {
                const dx = endpoint.position.x -
                    group.centerX;
                const dy = endpoint.position.y -
                    group.centerY;
                const distance = Math.hypot(dx, dy);
                if (distance <=
                    tolerance) {
                    found =
                        group;
                    break;
                }
            }
            if (!found) {
                groups.push({
                    id: `N-${String(nextId++)
                        .padStart(6, "0")}`,
                    centerX: endpoint.position.x,
                    centerY: endpoint.position.y,
                    endpoints: [endpoint],
                });
                continue;
            }
            found.endpoints.push(endpoint);
            found.centerX =
                found.endpoints.reduce((sum, current) => sum +
                    current.position.x, 0) /
                    found.endpoints.length;
            found.centerY =
                found.endpoints.reduce((sum, current) => sum +
                    current.position.y, 0) /
                    found.endpoints.length;
        }
        return groups;
    }
}
//# sourceMappingURL=endpoint-registry.js.map