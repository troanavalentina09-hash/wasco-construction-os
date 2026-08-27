const MIN_DIRECT_CONFIDENCE = 0.6;
const MIN_INFERRED_CONFIDENCE = 0.7;
const MAX_GEOMETRY_DIFFERENCE_MM = 125;
const MAX_ANGLE_DIFFERENCE_DEG = 5;
const BASE_AXIS_OFFSET_TOLERANCE_MM = 150;
const MIN_REDUCTION_LENGTH_MM = 30;
const MAX_REDUCTION_LENGTH_MM = 2000;
export class DuctReductionDetector {
    detect(runs, centerlines, entities) {
        const centerlineById = new Map(centerlines.map((centerline) => [
            centerline.id,
            centerline,
        ]));
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const trustedRuns = runs.filter((run) => this.isTrustedRun(run));
        const pieces = [];
        let candidatePairs = 0;
        let acceptedPairs = 0;
        let rejectedPairs = 0;
        let rejectedByLength = 0;
        let rejectedByOffset = 0;
        const usedPairs = new Set();
        for (let i = 0; i <
            trustedRuns.length; i++) {
            const first = trustedRuns[i];
            if (!first) {
                continue;
            }
            for (let j = i + 1; j <
                trustedRuns.length; j++) {
                const second = trustedRuns[j];
                if (!second) {
                    continue;
                }
                /*
                 * Aceeași secțiune exactă:
                 * nu este reducție.
                 *
                 * Nu filtrăm secțiuni cu aceeași arie,
                 * deoarece 600x300 -> 300x600
                 * poate fi o tranziție validă.
                 */
                if (this.sameSection(first, second)) {
                    continue;
                }
                if (!this.sameLayerFamily(first, second, centerlineById, entityById)) {
                    continue;
                }
                const angleDifference = this.parallelAngleDifference(first.angleDeg, second.angleDeg);
                if (angleDifference >
                    MAX_ANGLE_DIFFERENCE_DEG) {
                    continue;
                }
                const connection = this.findClosestEndpointPair(first, second);
                if (!connection) {
                    continue;
                }
                candidatePairs +=
                    1;
                if (connection.distanceMm <
                    MIN_REDUCTION_LENGTH_MM ||
                    connection.distanceMm >
                        MAX_REDUCTION_LENGTH_MM) {
                    rejectedPairs +=
                        1;
                    rejectedByLength +=
                        1;
                    continue;
                }
                const axisOffset = this.axisOffset(first, second);
                const allowedAxisOffset = Math.abs(first.widthMm -
                    second.widthMm) /
                    2 +
                    BASE_AXIS_OFFSET_TOLERANCE_MM;
                if (axisOffset >
                    allowedAxisOffset) {
                    rejectedPairs +=
                        1;
                    rejectedByOffset +=
                        1;
                    continue;
                }
                const pairKey = [
                    first.id,
                    second.id,
                ]
                    .sort()
                    .join("::");
                if (usedPairs.has(pairKey)) {
                    continue;
                }
                usedPairs.add(pairKey);
                const larger = this.sectionArea(first) >=
                    this.sectionArea(second)
                    ? first
                    : second;
                const smaller = larger.id ===
                    first.id
                    ? second
                    : first;
                const confidence = this.calculateConfidence(first, second, connection.distanceMm, axisOffset);
                pieces.push({
                    id: `DUCT-RR-${String(pieces.length +
                        1).padStart(5, "0")}`,
                    type: "reduction",
                    code: "RR",
                    label: "Reductie rectangulara",
                    parameters: {
                        A: larger.widthMm,
                        B: larger.heightMm,
                        C: smaller.widthMm,
                        D: smaller.heightMm,
                        e: 0,
                        f: 0,
                        L: Math.round(connection.distanceMm),
                    },
                    unit: "buc",
                    quantity: 1,
                    sourceEntityIds: [
                        ...new Set([
                            ...larger.centerlineIds,
                            ...smaller.centerlineIds,
                        ]),
                    ],
                    confidence,
                    evidence: [
                        `run-1:${first.id}`,
                        `run-2:${second.id}`,
                        `section-1:${first.widthMm}x${first.heightMm}`,
                        `section-2:${second.widthMm}x${second.heightMm}`,
                        `length:${Math.round(connection.distanceMm)}mm`,
                        `axis-offset:${Math.round(axisOffset)}mm`,
                        `allowed-axis-offset:${Math.round(allowedAxisOffset)}mm`,
                        `angle-diff:${angleDifference.toFixed(1)}deg`,
                    ],
                });
                acceptedPairs +=
                    1;
            }
        }
        return {
            pieces,
            candidatePairs,
            acceptedPairs,
            rejectedPairs,
            rejectedByLength,
            rejectedByOffset,
        };
    }
    isTrustedRun(run) {
        const inferred = run.dimensionSource ===
            "neighbor-run" ||
            run.dimensionSource ===
                "nearby-annotation";
        const minimumConfidence = inferred
            ? MIN_INFERRED_CONFIDENCE
            : MIN_DIRECT_CONFIDENCE;
        const geometryDifference = Math.abs(run.geometryWidthMm -
            run.widthMm);
        return (run.confidence >=
            minimumConfidence &&
            geometryDifference <=
                MAX_GEOMETRY_DIFFERENCE_MM);
    }
    sameSection(first, second) {
        return (first.widthMm ===
            second.widthMm &&
            first.heightMm ===
                second.heightMm);
    }
    sectionArea(run) {
        return (run.widthMm *
            run.heightMm);
    }
    findClosestEndpointPair(first, second) {
        const pairs = [
            {
                firstPoint: first.start,
                secondPoint: second.start,
            },
            {
                firstPoint: first.start,
                secondPoint: second.end,
            },
            {
                firstPoint: first.end,
                secondPoint: second.start,
            },
            {
                firstPoint: first.end,
                secondPoint: second.end,
            },
        ];
        return pairs
            .map((pair) => ({
            ...pair,
            distanceMm: this.distance(pair.firstPoint, pair.secondPoint),
        }))
            .sort((firstPair, secondPair) => firstPair.distanceMm -
            secondPair.distanceMm)[0];
    }
    axisOffset(first, second) {
        const direction = this.unitDirection(first.start, first.end);
        if (!direction) {
            return Number.POSITIVE_INFINITY;
        }
        return Math.min(this.distancePointToLine(second.start, first.start, direction), this.distancePointToLine(second.end, first.start, direction));
    }
    calculateConfidence(first, second, distanceMm, axisOffsetMm) {
        const sourceConfidence = Math.min(first.confidence, second.confidence);
        const allowedAxisOffset = Math.abs(first.widthMm -
            second.widthMm) /
            2 +
            BASE_AXIS_OFFSET_TOLERANCE_MM;
        const offsetQuality = 1 -
            Math.min(1, axisOffsetMm /
                allowedAxisOffset);
        const lengthQuality = distanceMm <=
            600
            ? 1
            : Math.max(0, 1 -
                (distanceMm -
                    600) /
                    (MAX_REDUCTION_LENGTH_MM -
                        600));
        return Number((sourceConfidence *
            0.6 +
            offsetQuality *
                0.25 +
            lengthQuality *
                0.15).toFixed(3));
    }
    sameLayerFamily(first, second, centerlineById, entityById) {
        const firstLayers = this.getRunLayers(first, centerlineById, entityById);
        const secondLayers = this.getRunLayers(second, centerlineById, entityById);
        return firstLayers.some((firstLayer) => secondLayers.some((secondLayer) => this.layersCompatible(firstLayer, secondLayer)));
    }
    getRunLayers(run, centerlineById, entityById) {
        const layers = new Set();
        for (const centerlineId of run.centerlineIds) {
            const centerline = centerlineById.get(centerlineId);
            if (!centerline) {
                continue;
            }
            for (const entityId of centerline.sourceEntityIds) {
                const layer = entityById.get(entityId)?.layer;
                if (typeof layer !==
                    "string") {
                    continue;
                }
                layers.add(this.normalizeLayer(layer));
            }
        }
        return [
            ...layers,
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
        return (first ===
            second ||
            first.includes(second) ||
            second.includes(first));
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
//# sourceMappingURL=duct-reduction-detector.js.map