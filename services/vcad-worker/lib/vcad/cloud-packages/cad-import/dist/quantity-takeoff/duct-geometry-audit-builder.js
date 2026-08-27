export class DuctGeometryAuditBuilder {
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
        let zeroLengthSegmentCount = 0;
        for (const entityId of entityIds) {
            const entity = entityById.get(entityId);
            if (!entity) {
                continue;
            }
            for (let index = 1; index <
                entity.points.length; index++) {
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
                    zeroLengthSegmentCount++;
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
                    entityId,
                    x1: first.x,
                    y1: first.y,
                    x2: second.x,
                    y2: second.y,
                    length,
                    angle,
                });
            }
        }
        const uniqueKeys = new Set();
        let duplicateSegmentCount = 0;
        for (const segment of segments) {
            const key = this.segmentKey(segment);
            if (uniqueKeys.has(key)) {
                duplicateSegmentCount++;
                continue;
            }
            uniqueKeys.add(key);
        }
        let horizontalLength = 0;
        let verticalLength = 0;
        let diagonalLength = 0;
        for (const segment of segments) {
            const horizontal = Math.min(Math.abs(segment.angle), Math.abs(180 -
                segment.angle));
            const vertical = Math.abs(90 -
                segment.angle);
            if (horizontal <=
                2) {
                horizontalLength +=
                    segment.length;
            }
            else if (vertical <=
                2) {
                verticalLength +=
                    segment.length;
            }
            else {
                diagonalLength +=
                    segment.length;
            }
        }
        return {
            systemId: system.id,
            entityCount: entityIds.size,
            segmentCount: segments.length,
            totalSegmentLength: segments.reduce((sum, segment) => sum +
                segment.length, 0),
            horizontalLength,
            verticalLength,
            diagonalLength,
            duplicateSegmentCount,
            zeroLengthSegmentCount,
        };
    }
    segmentKey(segment) {
        const precision = 1;
        const first = [
            Math.round(segment.x1 /
                precision),
            Math.round(segment.y1 /
                precision),
        ];
        const second = [
            Math.round(segment.x2 /
                precision),
            Math.round(segment.y2 /
                precision),
        ];
        const ordered = first[0] <
            second[0] ||
            (first[0] ===
                second[0] &&
                first[1] <=
                    second[1])
            ? [
                first,
                second,
            ]
            : [
                second,
                first,
            ];
        return (`${ordered[0][0]},${ordered[0][1]}|` +
            `${ordered[1][0]},${ordered[1][1]}`);
    }
}
//# sourceMappingURL=duct-geometry-audit-builder.js.map