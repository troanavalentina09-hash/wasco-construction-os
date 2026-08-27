const MIN_SEED_CONFIDENCE = 0.55;
const MIN_PROPAGATED_CONFIDENCE = 0.4;
const ANGLE_TOLERANCE_DEG = 5;
const OFFSET_TOLERANCE_MM = 75;
const GAP_TOLERANCE_MM = 1500;
const MAX_GEOMETRY_DIFFERENCE_MM = 150;
export class DuctDimensionPropagator {
    propagate(centerlines, assignments, entities) {
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const resolved = new Map();
        /*
         * =====================================================
         * 1. DIRECT ANNOTATIONS
         * =====================================================
         */
        for (const assignment of assignments) {
            if (assignment.confidence <
                MIN_SEED_CONFIDENCE) {
                continue;
            }
            const existing = resolved.get(assignment.centerlineId);
            if (existing &&
                existing.confidence >=
                    assignment.confidence) {
                continue;
            }
            resolved.set(assignment.centerlineId, {
                centerlineId: assignment.centerlineId,
                systemId: assignment.systemId,
                widthMm: assignment.widthMm,
                heightMm: assignment.heightMm,
                source: "annotation",
                sourceCenterlineId: assignment.centerlineId,
                confidence: assignment.confidence,
            });
        }
        /*
         * =====================================================
         * 2. PROPAGARE DOAR PE ACELAȘI RUN DREPT
         * =====================================================
         *
         * Fără junction.
         * Fără tee.
         * Fără cot.
         * Fără trecere automată între ramuri.
         */
        const seeds = [...resolved.values()]
            .sort((first, second) => second.confidence -
            first.confidence);
        for (const seed of seeds) {
            const source = centerlines.find((centerline) => centerline.id ===
                seed.centerlineId);
            if (!source) {
                continue;
            }
            for (const candidate of centerlines) {
                if (candidate.id ===
                    source.id) {
                    continue;
                }
                /*
                 * Dacă are deja dimensiune directă,
                 * nu o atingem.
                 */
                const existing = resolved.get(candidate.id);
                if (existing?.source ===
                    "annotation") {
                    continue;
                }
                if (!this.sameLayerFamily(source, candidate, entityById)) {
                    continue;
                }
                /*
                 * Trebuie să facă parte din
                 * același traseu drept.
                 */
                if (!this.sameStraightRun(source, candidate)) {
                    continue;
                }
                /*
                 * Verificare secundară:
                 * geometria trebuie să fie
                 * compatibilă cu A sau B.
                 */
                const geometryDifference = Math.abs(candidate.widthMm -
                    seed.widthMm);
                if (geometryDifference >
                    MAX_GEOMETRY_DIFFERENCE_MM) {
                    continue;
                }
                const distance = this.segmentGap(source, candidate);
                const confidence = Math.max(MIN_PROPAGATED_CONFIDENCE, seed.confidence -
                    Math.min(0.15, distance /
                        10000));
                if (existing &&
                    existing.confidence >=
                        confidence) {
                    continue;
                }
                resolved.set(candidate.id, {
                    centerlineId: candidate.id,
                    systemId: candidate.systemId,
                    widthMm: seed.widthMm,
                    heightMm: seed.heightMm,
                    source: "propagated",
                    sourceCenterlineId: seed.centerlineId,
                    confidence,
                });
            }
        }
        return [
            ...resolved.values(),
        ];
    }
    sameStraightRun(first, second) {
        const firstAngle = this.angle(first.start, first.end);
        const secondAngle = this.angle(second.start, second.end);
        if (this.parallelAngleDifference(firstAngle, secondAngle) >
            ANGLE_TOLERANCE_DEG) {
            return false;
        }
        const direction = this.unitDirection(first.start, first.end);
        if (!direction) {
            return false;
        }
        const offsetStart = this.distancePointToLine(second.start, first.start, direction);
        const offsetEnd = this.distancePointToLine(second.end, first.start, direction);
        const offset = Math.min(offsetStart, offsetEnd);
        if (offset >
            OFFSET_TOLERANCE_MM) {
            return false;
        }
        return (this.segmentGap(first, second) <=
            GAP_TOLERANCE_MM);
    }
    segmentGap(first, second) {
        /*
         * Dacă proiecțiile segmentelor
         * se suprapun, gap = 0.
         */
        const direction = this.unitDirection(first.start, first.end);
        if (!direction) {
            return Number.POSITIVE_INFINITY;
        }
        const project = (point) => (point.x -
            first.start.x) *
            direction.x +
            (point.y -
                first.start.y) *
                direction.y;
        const firstLength = this.distance(first.start, first.end);
        const firstMin = 0;
        const firstMax = firstLength;
        const secondA = project(second.start);
        const secondB = project(second.end);
        const secondMin = Math.min(secondA, secondB);
        const secondMax = Math.max(secondA, secondB);
        if (secondMax >=
            firstMin &&
            secondMin <=
                firstMax) {
            return 0;
        }
        if (secondMin >
            firstMax) {
            return (secondMin -
                firstMax);
        }
        return (firstMin -
            secondMax);
    }
    sameLayerFamily(first, second, entityById) {
        const firstLayers = this.layersOf(first, entityById);
        const secondLayers = this.layersOf(second, entityById);
        return firstLayers.some((firstLayer) => secondLayers.some((secondLayer) => this.layersCompatible(firstLayer, secondLayer)));
    }
    layersOf(centerline, entityById) {
        return [
            ...new Set(centerline.sourceEntityIds
                .map((id) => entityById.get(id)?.layer)
                .filter((layer) => typeof layer ===
                "string")
                .map((layer) => this.normalizeLayer(layer))),
        ];
    }
    normalizeLayer(layer) {
        return layer
            .toUpperCase()
            .replace(/-TEXT$/i, "")
            .replace(/\$[^$]*\$/g, "")
            .trim();
    }
    layersCompatible(first, second) {
        if (first ===
            second) {
            return true;
        }
        if (first.includes(second)) {
            return true;
        }
        if (second.includes(first)) {
            return true;
        }
        return false;
    }
    angle(start, end) {
        return (Math.atan2(end.y -
            start.y, end.x -
            start.x) *
            180 /
            Math.PI);
    }
    parallelAngleDifference(first, second) {
        const difference = Math.abs(first -
            second) %
            180;
        return Math.min(difference, 180 -
            difference);
    }
    unitDirection(start, end) {
        const dx = end.x -
            start.x;
        const dy = end.y -
            start.y;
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
        return Math.abs((point.x -
            origin.x) *
            (-direction.y) +
            (point.y -
                origin.y) *
                direction.x);
    }
    distance(first, second) {
        return Math.hypot(first.x -
            second.x, first.y -
            second.y);
    }
}
//# sourceMappingURL=duct-dimension-propagator.js.map