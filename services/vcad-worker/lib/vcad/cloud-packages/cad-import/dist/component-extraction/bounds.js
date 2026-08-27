export function calculateBounds(entities) {
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;
    for (const entity of entities) {
        for (const point of entity.points) {
            const z = point.z ?? 0;
            minX =
                Math.min(minX, point.x);
            minY =
                Math.min(minY, point.y);
            minZ =
                Math.min(minZ, z);
            maxX =
                Math.max(maxX, point.x);
            maxY =
                Math.max(maxY, point.y);
            maxZ =
                Math.max(maxZ, z);
        }
    }
    if (!Number.isFinite(minX) ||
        !Number.isFinite(minY) ||
        !Number.isFinite(minZ) ||
        !Number.isFinite(maxX) ||
        !Number.isFinite(maxY) ||
        !Number.isFinite(maxZ)) {
        return {
            minX: 0,
            minY: 0,
            minZ: 0,
            maxX: 0,
            maxY: 0,
            maxZ: 0,
            width: 0,
            height: 0,
            depth: 0,
        };
    }
    return {
        minX,
        minY,
        minZ,
        maxX,
        maxY,
        maxZ,
        width: maxX - minX,
        height: maxY - minY,
        depth: maxZ - minZ,
    };
}
//# sourceMappingURL=bounds.js.map