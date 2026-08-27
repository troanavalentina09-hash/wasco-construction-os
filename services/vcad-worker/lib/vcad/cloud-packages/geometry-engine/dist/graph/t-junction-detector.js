function distancePointToSegment(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared === 0) {
        return {
            distance: Infinity,
            t: 0,
            projected: start,
        };
    }
    const t = ((point.x - start.x) * dx +
        (point.y - start.y) * dy) / lengthSquared;
    const projected = {
        x: start.x + t * dx,
        y: start.y + t * dy,
    };
    const px = point.x - projected.x;
    const py = point.y - projected.y;
    return {
        distance: Math.sqrt(px * px + py * py),
        t,
        projected,
    };
}
function getSegments(entities) {
    const segments = [];
    for (const entity of entities) {
        if (entity.type !== "line" &&
            entity.type !== "polyline") {
            continue;
        }
        for (let i = 0; i < entity.points.length - 1; i++) {
            segments.push({
                entityId: entity.id,
                start: entity.points[i],
                end: entity.points[i + 1],
            });
        }
    }
    return segments;
}
export function detectTJunctions(entities, tolerance = 5) {
    const segments = getSegments(entities);
    const junctions = [];
    for (const entity of entities) {
        if (entity.points.length < 2) {
            continue;
        }
        const endpoints = [
            entity.points[0],
            entity.points[entity.points.length - 1],
        ];
        for (const endpoint of endpoints) {
            for (const segment of segments) {
                if (segment.entityId === entity.id) {
                    continue;
                }
                const result = distancePointToSegment(endpoint, segment.start, segment.end);
                // Trebuie să fie în INTERIORUL
                // segmentului, nu aproape de capăt.
                if (result.t <= 0.001 ||
                    result.t >= 0.999) {
                    continue;
                }
                if (result.distance <= tolerance) {
                    junctions.push({
                        endpointEntityId: entity.id,
                        segmentEntityId: segment.entityId,
                        point: result.projected,
                        distance: result.distance,
                    });
                }
            }
        }
    }
    return junctions;
}
//# sourceMappingURL=t-junction-detector.js.map