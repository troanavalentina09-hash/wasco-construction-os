import { detectTJunctions, } from "./t-junction-detector.js";
function parameterOnSegment(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared === 0) {
        return 0;
    }
    return ((point.x - start.x) * dx +
        (point.y - start.y) * dy) / lengthSquared;
}
function pointKey(point, tolerance) {
    return (`${Math.round(point.x / tolerance)}:` +
        `${Math.round(point.y / tolerance)}`);
}
export function nodeTJunctions(entities, tolerance = 5) {
    const junctions = detectTJunctions(entities, tolerance);
    const junctionsByEntity = new Map();
    for (const junction of junctions) {
        const current = junctionsByEntity.get(junction.segmentEntityId) ?? [];
        current.push(junction.point);
        junctionsByEntity.set(junction.segmentEntityId, current);
    }
    const result = [];
    for (const entity of entities) {
        if (entity.type !== "line" &&
            entity.type !== "polyline") {
            result.push(entity);
            continue;
        }
        const splitPoints = junctionsByEntity.get(entity.id);
        if (!splitPoints?.length) {
            result.push(entity);
            continue;
        }
        let partIndex = 0;
        for (let i = 0; i < entity.points.length - 1; i++) {
            const start = entity.points[i];
            const end = entity.points[i + 1];
            const relevant = [];
            const seen = new Set();
            for (const point of splitPoints) {
                const t = parameterOnSegment(point, start, end);
                if (t <= 0.001 ||
                    t >= 0.999) {
                    continue;
                }
                const key = pointKey(point, tolerance);
                if (seen.has(key)) {
                    continue;
                }
                seen.add(key);
                relevant.push({
                    point,
                    t,
                });
            }
            relevant.sort((a, b) => a.t - b.t);
            const segmentPoints = [
                start,
                ...relevant.map((item) => item.point),
                end,
            ];
            for (let j = 0; j < segmentPoints.length - 1; j++) {
                result.push({
                    ...entity,
                    id: `${entity.id}` +
                        `-noded-${partIndex++}`,
                    points: [
                        segmentPoints[j],
                        segmentPoints[j + 1],
                    ],
                    metadata: {
                        ...entity.metadata,
                        sourceEntityId: entity.id,
                        noded: true,
                    },
                });
            }
        }
    }
    return result;
}
//# sourceMappingURL=t-junction-noder.js.map