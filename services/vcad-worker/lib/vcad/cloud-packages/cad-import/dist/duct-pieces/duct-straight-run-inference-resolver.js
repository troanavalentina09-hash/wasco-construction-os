const MAX_RUN_DISTANCE_MM = 1800;
const MAX_ANNOTATION_DISTANCE_MM = 2500;
const MAX_GEOMETRY_DIFFERENCE_MM = 125;
const MAX_ANGLE_DIFFERENCE_DEG = 5;
const MIN_NEIGHBOR_CONFIDENCE = 0.7;
const MIN_INFERRED_CONFIDENCE = 0.55;
export class DuctStraightRunInferenceResolver {
    resolve(runs, resolvedRuns, centerlines, annotations, entities) {
        const resolvedById = new Map(resolvedRuns.map((run) => [
            run.id,
            run,
        ]));
        const centerlineById = new Map(centerlines.map((centerline) => [
            centerline.id,
            centerline,
        ]));
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const unresolvedRuns = runs.filter((run) => !resolvedById.has(run.id));
        const inferredRuns = [];
        /*
         * =====================================================
         * PASS 1
         * INFER FROM A TRUSTED NEIGHBOR RUN
         * =====================================================
         */
        for (const run of unresolvedRuns) {
            const neighborInference = this.inferFromResolvedNeighbor(run, resolvedRuns, centerlineById, entityById);
            if (neighborInference) {
                inferredRuns.push(neighborInference);
            }
        }
        const inferredIds = new Set(inferredRuns.map((run) => run.id));
        /*
         * =====================================================
         * PASS 2
         * DIRECT NEARBY ANNOTATION
         * =====================================================
         */
        for (const run of unresolvedRuns) {
            if (inferredIds.has(run.id)) {
                continue;
            }
            const annotationInference = this.inferFromNearbyAnnotation(run, centerlineById, entityById, annotations);
            if (annotationInference) {
                inferredRuns.push(annotationInference);
                inferredIds.add(run.id);
            }
        }
        const stillUnresolvedRuns = unresolvedRuns.filter((run) => !inferredIds.has(run.id));
        return {
            inferredRuns,
            stillUnresolvedRuns,
        };
    }
    inferFromResolvedNeighbor(run, resolvedRuns, centerlineById, entityById) {
        const runSystemId = this.getRunSystemId(run, centerlineById);
        if (!runSystemId) {
            return undefined;
        }
        const runLayers = this.getRunLayers(run, centerlineById, entityById);
        const candidates = [];
        for (const resolved of resolvedRuns) {
            const resolvedSystemId = this.getRunSystemId(resolved, centerlineById);
            if (!resolvedSystemId ||
                resolvedSystemId !==
                    runSystemId) {
                continue;
            }
            if (resolved.confidence <
                MIN_NEIGHBOR_CONFIDENCE) {
                continue;
            }
            const resolvedLayers = this.getRunLayers(resolved, centerlineById, entityById);
            if (!this.layerSetsCompatible(runLayers, resolvedLayers)) {
                continue;
            }
            const angleDifference = this.parallelAngleDifference(run.angleDeg, resolved.angleDeg);
            if (angleDifference >
                MAX_ANGLE_DIFFERENCE_DEG) {
                continue;
            }
            const geometryDifferenceMm = Math.abs(run.geometryWidthMm -
                resolved.widthMm);
            if (geometryDifferenceMm >
                MAX_GEOMETRY_DIFFERENCE_MM) {
                continue;
            }
            const distanceMm = this.distanceBetweenRuns(run, resolved);
            if (distanceMm >
                MAX_RUN_DISTANCE_MM) {
                continue;
            }
            const endpointGapMm = this.closestEndpointDistance(run, resolved);
            if (endpointGapMm >
                MAX_RUN_DISTANCE_MM) {
                continue;
            }
            const distanceScore = distanceMm /
                MAX_RUN_DISTANCE_MM;
            const geometryScore = geometryDifferenceMm /
                MAX_GEOMETRY_DIFFERENCE_MM;
            const score = distanceScore *
                0.45 +
                geometryScore *
                    0.55;
            candidates.push({
                source: resolved,
                distanceMm,
                geometryDifferenceMm,
                score,
            });
        }
        const best = candidates
            .sort((first, second) => first.score -
            second.score)[0];
        if (!best) {
            return undefined;
        }
        const confidence = this.neighborConfidence(best.source.confidence, best.distanceMm, best.geometryDifferenceMm);
        if (confidence <
            MIN_INFERRED_CONFIDENCE) {
            return undefined;
        }
        return {
            ...run,
            widthMm: best.source.widthMm,
            heightMm: best.source.heightMm,
            dimensionSource: "neighbor-run",
            sourceRunId: best.source.id,
            distanceMm: best.distanceMm,
            confidence,
        };
    }
    inferFromNearbyAnnotation(run, centerlineById, entityById, annotations) {
        const runSystemId = this.getRunSystemId(run, centerlineById);
        if (!runSystemId) {
            return undefined;
        }
        const runLayers = this.getRunLayers(run, centerlineById, entityById);
        const candidates = [];
        for (const annotation of annotations) {
            if (!annotation.layer
                .toUpperCase()
                .includes("TUBULATURA")) {
                continue;
            }
            const annotationLayer = this.normalizeLayer(annotation.layer);
            if (!runLayers.some((runLayer) => this.layersCompatible(runLayer, annotationLayer))) {
                continue;
            }
            const annotationPoint = {
                x: annotation.x,
                y: annotation.y,
                z: annotation.z,
            };
            const nearestOwner = this.findNearestCompatibleCenterline(annotationPoint, annotationLayer, centerlineById, entityById, runSystemId);
            if (!nearestOwner ||
                !run.centerlineIds.includes(nearestOwner.id)) {
                continue;
            }
            const geometryDifferenceMm = Math.abs(run.geometryWidthMm -
                annotation.widthMm);
            if (geometryDifferenceMm >
                MAX_GEOMETRY_DIFFERENCE_MM) {
                continue;
            }
            const projection = this.projectPointToRun(annotationPoint, run);
            if (!projection) {
                continue;
            }
            /*
             * A run annotation must sit on the run corridor itself.
             * We no longer allow a label ~2 m away to resolve a run
             * merely because it is the nearest compatible label.
             *
             * The lateral corridor is derived from CAD geometry width.
             */
            const maxLocalLateralDistanceMm = Math.min(MAX_ANNOTATION_DISTANCE_MM, Math.max(700, run.geometryWidthMm *
                1.35));
            if (projection.lateralDistanceMm >
                maxLocalLateralDistanceMm) {
                continue;
            }
            /*
             * Annotation should project onto the run span.
             * Small endpoint overflow is tolerated because text anchors
             * are not always placed exactly over the duct body.
             */
            const maxEndpointOverflowMm = Math.max(300, run.geometryWidthMm);
            if (projection.longitudinalOverflowMm >
                maxEndpointOverflowMm) {
                continue;
            }
            const distanceMm = Math.hypot(projection.lateralDistanceMm, projection.longitudinalOverflowMm);
            const score = (projection.lateralDistanceMm /
                maxLocalLateralDistanceMm) *
                0.45 +
                (projection.longitudinalOverflowMm /
                    maxEndpointOverflowMm) *
                    0.15 +
                (geometryDifferenceMm /
                    MAX_GEOMETRY_DIFFERENCE_MM) *
                    0.4;
            candidates.push({
                annotation,
                distanceMm,
                geometryDifferenceMm,
                score,
            });
        }
        const best = candidates
            .sort((first, second) => first.score -
            second.score)[0];
        if (!best) {
            return undefined;
        }
        const confidence = this.annotationConfidence(best.annotation.confidence, best.distanceMm, best.geometryDifferenceMm);
        if (confidence <
            MIN_INFERRED_CONFIDENCE) {
            return undefined;
        }
        return {
            ...run,
            widthMm: best.annotation.widthMm,
            heightMm: best.annotation.heightMm,
            dimensionSource: "nearby-annotation",
            annotationId: best.annotation.id,
            distanceMm: best.distanceMm,
            confidence,
        };
    }
    neighborConfidence(sourceConfidence, distanceMm, geometryDifferenceMm) {
        const distanceQuality = 1 -
            Math.min(1, distanceMm /
                MAX_RUN_DISTANCE_MM);
        const geometryQuality = 1 -
            Math.min(1, geometryDifferenceMm /
                MAX_GEOMETRY_DIFFERENCE_MM);
        return Number((sourceConfidence *
            0.5 +
            distanceQuality *
                0.2 +
            geometryQuality *
                0.3).toFixed(3));
    }
    annotationConfidence(annotationConfidence, distanceMm, geometryDifferenceMm) {
        const distanceQuality = 1 -
            Math.min(1, distanceMm /
                MAX_ANNOTATION_DISTANCE_MM);
        const geometryQuality = 1 -
            Math.min(1, geometryDifferenceMm /
                MAX_GEOMETRY_DIFFERENCE_MM);
        return Number((annotationConfidence *
            0.45 +
            distanceQuality *
                0.2 +
            geometryQuality *
                0.35).toFixed(3));
    }
    getRunSystemId(run, centerlineById) {
        const systems = new Set();
        for (const centerlineId of run.centerlineIds) {
            const systemId = centerlineById.get(centerlineId)?.systemId;
            if (systemId) {
                systems.add(systemId);
            }
        }
        if (systems.size !==
            1) {
            return undefined;
        }
        return [
            ...systems,
        ][0];
    }
    findNearestCompatibleCenterline(point, annotationLayer, centerlineById, entityById, systemId) {
        let best;
        let bestDistance = Number.POSITIVE_INFINITY;
        for (const centerline of centerlineById.values()) {
            if (centerline.systemId !==
                systemId) {
                continue;
            }
            const layers = new Set();
            for (const entityId of centerline.sourceEntityIds) {
                const layer = entityById.get(entityId)?.layer;
                if (typeof layer !==
                    "string") {
                    continue;
                }
                layers.add(this.normalizeLayer(layer));
            }
            const compatible = [
                ...layers,
            ].some((layer) => this.layersCompatible(layer, annotationLayer));
            if (!compatible) {
                continue;
            }
            const distance = this.distancePointToSegment(point, centerline.start, centerline.end);
            if (distance <
                bestDistance) {
                bestDistance =
                    distance;
                best =
                    centerline;
            }
        }
        if (bestDistance >
            MAX_ANNOTATION_DISTANCE_MM) {
            return undefined;
        }
        return best;
    }
    closestEndpointDistance(first, second) {
        return Math.min(Math.hypot(first.start.x -
            second.start.x, first.start.y -
            second.start.y), Math.hypot(first.start.x -
            second.end.x, first.start.y -
            second.end.y), Math.hypot(first.end.x -
            second.start.x, first.end.y -
            second.start.y), Math.hypot(first.end.x -
            second.end.x, first.end.y -
            second.end.y));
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
    layerSetsCompatible(first, second) {
        return first.some((firstLayer) => second.some((secondLayer) => this.layersCompatible(firstLayer, secondLayer)));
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
    distanceBetweenRuns(first, second) {
        return Math.min(this.distancePointToSegment(first.start, second.start, second.end), this.distancePointToSegment(first.end, second.start, second.end), this.distancePointToSegment(second.start, first.start, first.end), this.distancePointToSegment(second.end, first.start, first.end));
    }
    projectPointToRun(point, run) {
        const dx = run.end.x -
            run.start.x;
        const dy = run.end.y -
            run.start.y;
        const length = Math.hypot(dx, dy);
        if (length <
            0.001) {
            return undefined;
        }
        const ux = dx /
            length;
        const uy = dy /
            length;
        const vx = point.x -
            run.start.x;
        const vy = point.y -
            run.start.y;
        const longitudinal = vx * ux +
            vy * uy;
        const lateral = Math.abs(vx *
            -uy +
            vy *
                ux);
        const t = longitudinal /
            length;
        const longitudinalOverflowMm = longitudinal < 0
            ? -longitudinal
            : longitudinal > length
                ? longitudinal - length
                : 0;
        return {
            t,
            lateralDistanceMm: lateral,
            longitudinalOverflowMm,
        };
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
            return Math.hypot(point.x -
                start.x, point.y -
                start.y);
        }
        const t = Math.max(0, Math.min(1, ((point.x -
            start.x) *
            dx +
            (point.y -
                start.y) *
                dy) /
            lengthSquared));
        const projectedX = start.x +
            t * dx;
        const projectedY = start.y +
            t * dy;
        return Math.hypot(point.x -
            projectedX, point.y -
            projectedY);
    }
}
//# sourceMappingURL=duct-straight-run-inference-resolver.js.map