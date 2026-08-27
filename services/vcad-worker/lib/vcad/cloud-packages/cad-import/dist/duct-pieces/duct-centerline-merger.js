const ANGLE_TOLERANCE_DEG = 3;
const COLLINEAR_TOLERANCE_MM = 25;
const GAP_TOLERANCE_MM = 150;
const WIDTH_TOLERANCE_MM = 50;
export class DuctCenterlineMerger {
    merge(centerlines) {
        const bySystem = new Map();
        for (const centerline of centerlines) {
            const current = bySystem.get(centerline.systemId) ?? [];
            current.push(centerline);
            bySystem.set(centerline.systemId, current);
        }
        const result = [];
        for (const [systemId, systemCenterlines,] of bySystem) {
            result.push(...this.mergeSystem(systemId, systemCenterlines));
        }
        return result;
    }
    mergeSystem(systemId, centerlines) {
        let current = [...centerlines];
        let changed = true;
        while (changed) {
            changed =
                false;
            outer: for (let i = 0; i <
                current.length; i++) {
                const first = current[i];
                if (!first) {
                    continue;
                }
                for (let j = i + 1; j <
                    current.length; j++) {
                    const second = current[j];
                    if (!second) {
                        continue;
                    }
                    const merged = this.tryMerge(systemId, first, second);
                    if (!merged) {
                        continue;
                    }
                    current =
                        current.filter((_, index) => index !==
                            i &&
                            index !==
                                j);
                    current.push(merged);
                    changed =
                        true;
                    break outer;
                }
            }
        }
        return current.map((centerline, index) => ({
            ...centerline,
            id: `MCL:${systemId}:${index + 1}`,
        }));
    }
    tryMerge(systemId, first, second) {
        if (Math.abs(first.widthMm -
            second.widthMm) >
            WIDTH_TOLERANCE_MM) {
            return undefined;
        }
        const firstDirection = this.unitDirection(first);
        const secondDirection = this.unitDirection(second);
        if (!firstDirection ||
            !secondDirection) {
            return undefined;
        }
        const dot = Math.abs(firstDirection.x *
            secondDirection.x +
            firstDirection.y *
                secondDirection.y);
        const angle = Math.acos(Math.min(1, Math.max(-1, dot))) *
            180 /
            Math.PI;
        if (angle >
            ANGLE_TOLERANCE_DEG) {
            return undefined;
        }
        const distanceStart = this.distancePointToLine(second.start, first.start, firstDirection);
        const distanceEnd = this.distancePointToLine(second.end, first.start, firstDirection);
        if (distanceStart >
            COLLINEAR_TOLERANCE_MM ||
            distanceEnd >
                COLLINEAR_TOLERANCE_MM) {
            return undefined;
        }
        const firstRange = this.projectRange(first, first.start, firstDirection);
        const secondRange = this.projectRange(second, first.start, firstDirection);
        const gap = this.intervalGap(firstRange.min, firstRange.max, secondRange.min, secondRange.max);
        if (gap >
            GAP_TOLERANCE_MM) {
            return undefined;
        }
        const min = Math.min(firstRange.min, secondRange.min);
        const max = Math.max(firstRange.max, secondRange.max);
        const start = {
            x: first.start.x +
                firstDirection.x *
                    min,
            y: first.start.y +
                firstDirection.y *
                    min,
            z: first.start.z ??
                0,
        };
        const end = {
            x: first.start.x +
                firstDirection.x *
                    max,
            y: first.start.y +
                firstDirection.y *
                    max,
            z: first.end.z ??
                first.start.z ??
                0,
        };
        const sourceEntityIds = [
            ...new Set([
                ...first.sourceEntityIds,
                ...second.sourceEntityIds,
            ]),
        ];
        return {
            id: `MERGED:${first.id}:${second.id}`,
            systemId,
            start,
            end,
            lengthMm: Math.hypot(end.x -
                start.x, end.y -
                start.y),
            widthMm: (first.widthMm *
                first.lengthMm +
                second.widthMm *
                    second.lengthMm) /
                (first.lengthMm +
                    second.lengthMm),
            sourceEntityIds: [
                sourceEntityIds[0],
                sourceEntityIds[1] ??
                    sourceEntityIds[0],
            ],
            boundaryEntityIds: {
                first: [
                    ...new Set([
                        ...first.boundaryEntityIds.first,
                        ...second.boundaryEntityIds.first,
                    ]),
                ],
                second: [
                    ...new Set([
                        ...first.boundaryEntityIds.second,
                        ...second.boundaryEntityIds.second,
                    ]),
                ],
            },
        };
    }
    unitDirection(centerline) {
        const dx = centerline.end.x -
            centerline.start.x;
        const dy = centerline.end.y -
            centerline.start.y;
        const length = Math.hypot(dx, dy);
        if (length <
            0.001) {
            return undefined;
        }
        return {
            x: dx /
                length,
            y: dy /
                length,
        };
    }
    distancePointToLine(point, origin, direction) {
        const dx = point.x -
            origin.x;
        const dy = point.y -
            origin.y;
        return Math.abs(dx *
            (-direction.y) +
            dy *
                direction.x);
    }
    projectRange(centerline, origin, direction) {
        const project = (point) => (point.x -
            origin.x) *
            direction.x +
            (point.y -
                origin.y) *
                direction.y;
        const first = project(centerline.start);
        const second = project(centerline.end);
        return {
            min: Math.min(first, second),
            max: Math.max(first, second),
        };
    }
    intervalGap(firstMin, firstMax, secondMin, secondMax) {
        if (firstMax <
            secondMin) {
            return (secondMin -
                firstMax);
        }
        if (secondMax <
            firstMin) {
            return (firstMin -
                secondMax);
        }
        return 0;
    }
}
//# sourceMappingURL=duct-centerline-merger.js.map