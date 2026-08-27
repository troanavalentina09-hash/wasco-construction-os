export class DuctCenterlineTakeoffBuilder {
    build(system, entities) {
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const entityIds = new Set();
        for (const node of system.nodes) {
            for (const entityId of node.entityIds) {
                entityIds.add(entityId);
            }
        }
        const segments = [];
        for (const entityId of entityIds) {
            const entity = entityById.get(entityId);
            if (!entity) {
                continue;
            }
            for (let index = 1; index < entity.points.length; index++) {
                const first = entity.points[index - 1];
                const second = entity.points[index];
                if (!first ||
                    !second) {
                    continue;
                }
                const dx = second.x -
                    first.x;
                const dy = second.y -
                    first.y;
                const length = Math.hypot(dx, dy);
                if (length <
                    0.001) {
                    continue;
                }
                let angle = Math.atan2(dy, dx) *
                    180 /
                    Math.PI;
                if (angle <
                    0) {
                    angle +=
                        180;
                }
                if (angle >=
                    180) {
                    angle -=
                        180;
                }
                segments.push({
                    x1: first.x,
                    y1: first.y,
                    x2: second.x,
                    y2: second.y,
                    length,
                    angle,
                });
            }
        }
        const rawLength = segments.reduce((sum, segment) => sum +
            segment.length, 0);
        const uniqueByKey = new Map();
        let duplicateSegments = 0;
        for (const segment of segments) {
            const key = this.segmentKey(segment);
            if (uniqueByKey.has(key)) {
                duplicateSegments++;
                continue;
            }
            uniqueByKey.set(key, segment);
        }
        const uniqueSegments = [
            ...uniqueByKey.values(),
        ];
        const uniqueEdgeLength = uniqueSegments.reduce((sum, segment) => sum +
            segment.length, 0);
        /*
         * Majoritatea tubulaturii rectangulare
         * este desenata prin doua muchii longitudinale.
         *
         * Dupa eliminarea duplicatelor,
         * impartirea la 2 este o estimare
         * conservatoare a axei.
         *
         * Nu folosim acest rezultat pentru
         * conducte circulare / single-line.
         */
        const estimatedCenterlineLength = uniqueEdgeLength /
            2;
        return {
            systemId: system.id,
            rawLength,
            uniqueEdgeLength,
            estimatedCenterlineLength,
            duplicateSegments,
        };
    }
    segmentKey(segment) {
        const tolerance = 1;
        const first = [
            Math.round(segment.x1 /
                tolerance),
            Math.round(segment.y1 /
                tolerance),
        ];
        const second = [
            Math.round(segment.x2 /
                tolerance),
            Math.round(segment.y2 /
                tolerance),
        ];
        const forward = first[0] <
            second[0] ||
            (first[0] ===
                second[0] &&
                first[1] <=
                    second[1]);
        const start = forward
            ? first
            : second;
        const end = forward
            ? second
            : first;
        return `${start[0]},${start[1]}|${end[0]},${end[1]}`;
    }
}
//# sourceMappingURL=duct-centerline-takeoff-builder.js.map