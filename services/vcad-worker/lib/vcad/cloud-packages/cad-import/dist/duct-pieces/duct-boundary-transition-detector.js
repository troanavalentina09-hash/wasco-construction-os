const MIN_TRANSITION_LENGTH_MM = 30;
const MAX_TRANSITION_LENGTH_MM = 2000;
const MAX_PARALLEL_ANGLE_DIFFERENCE_DEG = 8;
const BASE_AXIS_OFFSET_TOLERANCE_MM = 125;
const MAX_ANNOTATION_DISTANCE_MM = 1200;
const MAX_ANNOTATION_GEOMETRY_DIFF_MM = 150;
const MIN_DIRECT_CONFIDENCE = 0.6;
const MIN_INFERRED_CONFIDENCE = 0.7;
const MAX_RUN_GEOMETRY_DIFF_MM = 125;
export class DuctBoundaryTransitionDetector {
    detect(centerlines, resolvedRuns, annotations, entities) {
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const trustedRuns = resolvedRuns.filter((run) => this.isTrustedRun(run));
        const runByCenterlineId = this.buildRunIndex(trustedRuns);
        const pieces = [];
        const usedTransitions = new Set();
        let centerlinePairsChecked = 0;
        let sameSystemPairs = 0;
        let nearbyPairs = 0;
        let dimensionResolvedPairs = 0;
        let rejectedByLength = 0;
        let rejectedByOffset = 0;
        let rejectedByDimensions = 0;
        for (let i = 0; i <
            centerlines.length; i++) {
            const first = centerlines[i];
            if (!first) {
                continue;
            }
            for (let j = i + 1; j <
                centerlines.length; j++) {
                const second = centerlines[j];
                if (!second) {
                    continue;
                }
                centerlinePairsChecked +=
                    1;
                if (first.systemId !==
                    second.systemId) {
                    continue;
                }
                sameSystemPairs +=
                    1;
                const firstAngle = this.segmentAngleDeg(first.start, first.end);
                const secondAngle = this.segmentAngleDeg(second.start, second.end);
                const angleDifference = this.parallelAngleDifference(firstAngle, secondAngle);
                if (angleDifference >
                    MAX_PARALLEL_ANGLE_DIFFERENCE_DEG) {
                    continue;
                }
                const connection = this.closestEndpointPair(first, second);
                if (connection.distanceMm <
                    MIN_TRANSITION_LENGTH_MM ||
                    connection.distanceMm >
                        MAX_TRANSITION_LENGTH_MM) {
                    rejectedByLength +=
                        1;
                    continue;
                }
                nearbyPairs +=
                    1;
                const axisOffset = this.axisOffset(first, second);
                const allowedAxisOffset = Math.max(first.widthMm, second.widthMm) /
                    2 +
                    BASE_AXIS_OFFSET_TOLERANCE_MM;
                if (axisOffset >
                    allowedAxisOffset) {
                    rejectedByOffset +=
                        1;
                    continue;
                }
                const firstSection = this.resolveSection(first, runByCenterlineId, annotations, entityById);
                const secondSection = this.resolveSection(second, runByCenterlineId, annotations, entityById);
                if (!firstSection ||
                    !secondSection) {
                    rejectedByDimensions +=
                        1;
                    continue;
                }
                dimensionResolvedPairs +=
                    1;
                /*
                 * Singura combinație exclusă:
                 *
                 * A×B -> A×B
                 *
                 * Toate celelalte sunt valide:
                 *
                 * A×B -> B×A
                 * A×B -> A×C
                 * A×B -> C×B
                 * A×B -> C×A
                 * A×B -> B×C
                 * A×B -> C×D
                 */
                if (firstSection.widthMm ===
                    secondSection.widthMm &&
                    firstSection.heightMm ===
                        secondSection.heightMm) {
                    continue;
                }
                const transitionKey = this.transitionKey(first, second, connection.firstPoint, connection.secondPoint, firstSection, secondSection);
                if (usedTransitions.has(transitionKey)) {
                    continue;
                }
                usedTransitions.add(transitionKey);
                const candidate = {
                    first,
                    second,
                    firstSection,
                    secondSection,
                    lengthMm: connection.distanceMm,
                    axisOffsetMm: axisOffset,
                    angleDifferenceDeg: angleDifference,
                    connectionPoint1: connection.firstPoint,
                    connectionPoint2: connection.secondPoint,
                };
                pieces.push(this.createPiece(pieces.length +
                    1, candidate));
            }
        }
        return {
            pieces,
            centerlinePairsChecked,
            sameSystemPairs,
            nearbyPairs,
            dimensionResolvedPairs,
            acceptedPieces: pieces.length,
            rejectedByLength,
            rejectedByOffset,
            rejectedByDimensions,
        };
    }
    buildRunIndex(runs) {
        const result = new Map();
        for (const run of runs) {
            for (const centerlineId of run.centerlineIds) {
                const current = result.get(centerlineId);
                if (!current ||
                    run.confidence >
                        current.confidence) {
                    result.set(centerlineId, run);
                }
            }
        }
        return result;
    }
    resolveSection(centerline, runByCenterlineId, annotations, entityById) {
        const run = runByCenterlineId.get(centerline.id);
        if (run) {
            return {
                widthMm: run.widthMm,
                heightMm: run.heightMm,
                source: "resolved-run",
                sourceId: run.id,
                confidence: run.confidence,
            };
        }
        const centerlineLayers = this.getCenterlineLayers(centerline, entityById);
        const candidates = annotations
            .map((annotation) => {
            const geometryDifference = Math.abs(centerline.widthMm -
                annotation.widthMm);
            if (geometryDifference >
                MAX_ANNOTATION_GEOMETRY_DIFF_MM) {
                return undefined;
            }
            if (!this.annotationLayerCompatible(annotation.layer, centerlineLayers)) {
                return undefined;
            }
            const distanceMm = this.distancePointToSegment({
                x: annotation.x,
                y: annotation.y,
                z: annotation.z,
            }, centerline.start, centerline.end);
            if (distanceMm >
                MAX_ANNOTATION_DISTANCE_MM) {
                return undefined;
            }
            const distanceQuality = 1 -
                Math.min(1, distanceMm /
                    MAX_ANNOTATION_DISTANCE_MM);
            const geometryQuality = 1 -
                Math.min(1, geometryDifference /
                    MAX_ANNOTATION_GEOMETRY_DIFF_MM);
            const score = annotation.confidence *
                0.45 +
                distanceQuality *
                    0.25 +
                geometryQuality *
                    0.3;
            return {
                annotation,
                score,
            };
        })
            .filter((candidate) => candidate !==
            undefined)
            .sort((first, second) => second.score -
            first.score);
        const best = candidates[0];
        if (!best) {
            return undefined;
        }
        return {
            widthMm: best.annotation.widthMm,
            heightMm: best.annotation.heightMm,
            source: "annotation",
            sourceId: best.annotation.id,
            confidence: Number(best.score.toFixed(3)),
        };
    }
    createPiece(index, candidate) {
        const firstSection = candidate.firstSection;
        const secondSection = candidate.secondSection;
        const sourceConfidence = Math.min(firstSection.confidence, secondSection.confidence);
        const lengthQuality = candidate.lengthMm <=
            600
            ? 1
            : Math.max(0, 1 -
                (candidate.lengthMm -
                    600) /
                    (MAX_TRANSITION_LENGTH_MM -
                        600));
        const allowedAxisOffset = Math.max(candidate.first.widthMm, candidate.second.widthMm) /
            2 +
            BASE_AXIS_OFFSET_TOLERANCE_MM;
        const offsetQuality = 1 -
            Math.min(1, candidate.axisOffsetMm /
                allowedAxisOffset);
        const confidence = Number((sourceConfidence *
            0.65 +
            lengthQuality *
                0.2 +
            offsetQuality *
                0.15).toFixed(3));
        return {
            id: `DUCT-RR-BOUNDARY-${String(index).padStart(5, "0")}`,
            type: "reduction",
            code: "RR",
            label: "Reductie rectangulara",
            parameters: {
                /*
                 * Păstrăm ordinea geometrică.
                 *
                 * first  = A/B
                 * second = C/D
                 */
                A: firstSection.widthMm,
                B: firstSection.heightMm,
                C: secondSection.widthMm,
                D: secondSection.heightMm,
                e: 0,
                f: 0,
                L: Math.round(candidate.lengthMm),
            },
            unit: "buc",
            quantity: 1,
            sourceEntityIds: [
                ...new Set([
                    ...candidate.first.sourceEntityIds,
                    ...candidate.second.sourceEntityIds,
                ]),
            ],
            sourceSystemId: candidate.first.systemId,
            position: {
                x: (candidate.connectionPoint1.x + candidate.connectionPoint2.x) / 2,
                y: (candidate.connectionPoint1.y + candidate.connectionPoint2.y) / 2,
                z: ((candidate.connectionPoint1.z ?? 0) + (candidate.connectionPoint2.z ?? 0)) / 2,
            },
            confidence,
            evidence: [
                "boundary-transition",
                `centerline-1:${candidate.first.id}`,
                `centerline-2:${candidate.second.id}`,
                `section-1:${firstSection.widthMm}x${firstSection.heightMm}`,
                `section-2:${secondSection.widthMm}x${secondSection.heightMm}`,
                `section-source-1:${firstSection.source}:${firstSection.sourceId}`,
                `section-source-2:${secondSection.source}:${secondSection.sourceId}`,
                `transition-length:${Math.round(candidate.lengthMm)}mm`,
                `axis-offset:${Math.round(candidate.axisOffsetMm)}mm`,
                `angle-diff:${candidate.angleDifferenceDeg.toFixed(1)}deg`,
                `port-1:${candidate.connectionPoint1.x},${candidate.connectionPoint1.y}`,
                `port-2:${candidate.connectionPoint2.x},${candidate.connectionPoint2.y}`,
                `transition-position:${Math.round((candidate.connectionPoint1.x +
                    candidate.connectionPoint2.x) / 2)},${Math.round((candidate.connectionPoint1.y +
                    candidate.connectionPoint2.y) / 2)}`,
            ],
        };
    }
    getCenterlineLayers(centerline, entityById) {
        const result = new Set();
        for (const entityId of centerline.sourceEntityIds) {
            const layer = entityById.get(entityId)?.layer;
            if (typeof layer !==
                "string") {
                continue;
            }
            result.add(this.normalizeLayer(layer));
        }
        return [
            ...result,
        ];
    }
    annotationLayerCompatible(annotationLayer, centerlineLayers) {
        const normalizedAnnotation = this.normalizeLayer(annotationLayer);
        return centerlineLayers.some((layer) => layer ===
            normalizedAnnotation ||
            layer.includes(normalizedAnnotation) ||
            normalizedAnnotation.includes(layer));
    }
    normalizeLayer(layer) {
        return layer
            .toUpperCase()
            .replace(/-TEXT$/i, "")
            .replace(/\$[^$]*\$/g, "")
            .trim();
    }
    closestEndpointPair(first, second) {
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
    segmentAngleDeg(start, end) {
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
    distancePointToSegment(point, start, end) {
        const dx = end.x -
            start.x;
        const dy = end.y -
            start.y;
        const lengthSquared = dx * dx +
            dy * dy;
        if (lengthSquared <
            0.001) {
            return this.distance(point, start);
        }
        const t = Math.max(0, Math.min(1, ((point.x -
            start.x) *
            dx +
            (point.y -
                start.y) *
                dy) /
            lengthSquared));
        return Math.hypot(point.x -
            (start.x +
                t * dx), point.y -
            (start.y +
                t * dy));
    }
    transitionKey(first, second, firstPoint, secondPoint, firstSection, secondSection) {
        const centerX = Math.round((firstPoint.x +
            secondPoint.x) /
            2 /
            50);
        const centerY = Math.round((firstPoint.y +
            secondPoint.y) /
            2 /
            50);
        return [
            first.systemId,
            centerX,
            centerY,
            `${firstSection.widthMm}x${firstSection.heightMm}`,
            `${secondSection.widthMm}x${secondSection.heightMm}`,
        ].join("::");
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
                MAX_RUN_GEOMETRY_DIFF_MM);
    }
    distance(first, second) {
        return Math.hypot(first.x -
            second.x, first.y -
            second.y);
    }
}
//# sourceMappingURL=duct-boundary-transition-detector.js.map