const MIN_DIRECT_CONFIDENCE = 0.6;
const MIN_INFERRED_CONFIDENCE = 0.7;
const MAX_GEOMETRY_DIFFERENCE_MM = 125;
const MIN_REDUCTION_LENGTH_MM = 30;
const MAX_REDUCTION_LENGTH_MM = 2000;
const MAX_RUN_ENDPOINT_DISTANCE_MM = 1200;
const MAX_CONNECTOR_ENDPOINT_DISTANCE_MM = 125;
const MAX_PARALLEL_ANGLE_DIFFERENCE_DEG = 8;
export class DuctReductionGeometryDetector {
    detect(runs, centerlines, entities) {
        const trustedRuns = runs.filter((run) => this.isTrustedRun(run));
        const lineEntities = this.extractLines(entities);
        const centerlineById = new Map(centerlines.map((centerline) => [
            centerline.id,
            centerline,
        ]));
        const pieces = [];
        let runPairsChecked = 0;
        let nearbyRunPairs = 0;
        let geometricCandidates = 0;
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
                runPairsChecked +=
                    1;
                if (this.sameSection(first, second)) {
                    continue;
                }
                const angleDifference = this.parallelAngleDifference(first.angleDeg, second.angleDeg);
                if (angleDifference >
                    MAX_PARALLEL_ANGLE_DIFFERENCE_DEG) {
                    continue;
                }
                const endpointPair = this.closestRunEndpoints(first, second);
                if (endpointPair.distanceMm >
                    MAX_RUN_ENDPOINT_DISTANCE_MM) {
                    continue;
                }
                nearbyRunPairs +=
                    1;
                const transition = this.findTransitionGeometry(endpointPair.firstPoint, endpointPair.secondPoint, lineEntities);
                if (!transition) {
                    continue;
                }
                geometricCandidates +=
                    1;
                if (transition.lengthMm <
                    MIN_REDUCTION_LENGTH_MM ||
                    transition.lengthMm >
                        MAX_REDUCTION_LENGTH_MM) {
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
                const confidence = this.calculateConfidence(first, second, transition.lengthMm, transition.connectorCount);
                const sourceEntityIds = this.collectSourceEntityIds(first, second, transition.entityIds, centerlineById);
                pieces.push({
                    id: `DUCT-RR-GEO-${String(pieces.length +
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
                        L: Math.round(transition.lengthMm),
                    },
                    unit: "buc",
                    quantity: 1,
                    sourceEntityIds,
                    confidence,
                    evidence: [
                        `geometry-detected`,
                        `run-1:${first.id}`,
                        `run-2:${second.id}`,
                        `section-1:${first.widthMm}x${first.heightMm}`,
                        `section-2:${second.widthMm}x${second.heightMm}`,
                        `transition-length:${Math.round(transition.lengthMm)}mm`,
                        `connector-count:${transition.connectorCount}`,
                        `transition-entities:${transition.entityIds.join(",")}`,
                    ],
                });
            }
        }
        return {
            pieces,
            runPairsChecked,
            nearbyRunPairs,
            geometricCandidates,
            acceptedPieces: pieces.length,
        };
    }
    findTransitionGeometry(firstPoint, secondPoint, lines) {
        const candidateLines = lines.filter((line) => this.lineNearEitherPoint(line, firstPoint, secondPoint));
        if (candidateLines.length <
            2) {
            return undefined;
        }
        /*
         * O reducție rectangulară desenată 2D
         * are de regulă două muchii oblice/laterale
         * care leagă cele două secțiuni.
         */
        const connectors = candidateLines.filter((line) => this.connectsEndpointZones(line, firstPoint, secondPoint));
        if (connectors.length <
            2) {
            return undefined;
        }
        const lengths = connectors
            .map((line) => line.lengthMm)
            .sort((first, second) => first -
            second);
        const representativeLength = this.median(lengths);
        /*
         * Lungimea muchiei oblice nu este neapărat
         * lungimea axială a reducției.
         *
         * Calculăm proiecția dintre centrele
         * celor două capete de run.
         */
        const axialLength = this.distance(firstPoint, secondPoint);
        const lengthMm = axialLength >
            0
            ? axialLength
            : representativeLength;
        return {
            lengthMm,
            connectorCount: connectors.length,
            entityIds: connectors.map((line) => line.id),
        };
    }
    connectsEndpointZones(line, firstPoint, secondPoint) {
        const startToFirst = this.distance(line.start, firstPoint);
        const endToFirst = this.distance(line.end, firstPoint);
        const startToSecond = this.distance(line.start, secondPoint);
        const endToSecond = this.distance(line.end, secondPoint);
        const forward = startToFirst <=
            MAX_CONNECTOR_ENDPOINT_DISTANCE_MM &&
            endToSecond <=
                MAX_CONNECTOR_ENDPOINT_DISTANCE_MM;
        const reverse = endToFirst <=
            MAX_CONNECTOR_ENDPOINT_DISTANCE_MM &&
            startToSecond <=
                MAX_CONNECTOR_ENDPOINT_DISTANCE_MM;
        return (forward ||
            reverse);
    }
    lineNearEitherPoint(line, firstPoint, secondPoint) {
        const distances = [
            this.distance(line.start, firstPoint),
            this.distance(line.end, firstPoint),
            this.distance(line.start, secondPoint),
            this.distance(line.end, secondPoint),
        ];
        return (Math.min(...distances) <=
            MAX_RUN_ENDPOINT_DISTANCE_MM);
    }
    extractLines(entities) {
        const lines = [];
        for (const entity of entities) {
            const candidate = entity;
            if (candidate.type !==
                "LINE" &&
                candidate.type !==
                    "Line" &&
                candidate.type !==
                    "line") {
                continue;
            }
            if (!candidate.id ||
                !candidate.points ||
                candidate.points.length <
                    2) {
                continue;
            }
            const start = candidate.points[0];
            const end = candidate.points[candidate.points.length -
                1];
            if (!start ||
                !end) {
                continue;
            }
            lines.push({
                id: candidate.id,
                start,
                end,
                lengthMm: this.distance(start, end),
            });
        }
        return lines;
    }
    collectSourceEntityIds(first, second, transitionEntityIds, centerlineById) {
        const ids = new Set();
        for (const run of [
            first,
            second,
        ]) {
            for (const centerlineId of run.centerlineIds) {
                const centerline = centerlineById.get(centerlineId);
                if (!centerline) {
                    continue;
                }
                for (const entityId of centerline.sourceEntityIds) {
                    ids.add(entityId);
                }
            }
        }
        for (const entityId of transitionEntityIds) {
            ids.add(entityId);
        }
        return [
            ...ids,
        ];
    }
    closestRunEndpoints(first, second) {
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
    parallelAngleDifference(first, second) {
        const difference = Math.abs(first -
            second) %
            180;
        return Math.min(difference, 180 -
            difference);
    }
    calculateConfidence(first, second, lengthMm, connectorCount) {
        const sourceConfidence = Math.min(first.confidence, second.confidence);
        const connectorQuality = Math.min(1, connectorCount /
            2);
        const lengthQuality = lengthMm >=
            MIN_REDUCTION_LENGTH_MM &&
            lengthMm <=
                MAX_REDUCTION_LENGTH_MM
            ? 1
            : 0;
        return Number((sourceConfidence *
            0.65 +
            connectorQuality *
                0.25 +
            lengthQuality *
                0.1).toFixed(3));
    }
    median(values) {
        if (values.length ===
            0) {
            return 0;
        }
        const sorted = [...values].sort((first, second) => first -
            second);
        const middle = Math.floor(sorted.length /
            2);
        if (sorted.length %
            2 ===
            0) {
            return ((sorted[middle -
                1] ??
                0) +
                (sorted[middle] ??
                    0)) /
                2;
        }
        return (sorted[middle] ??
            0);
    }
    distance(first, second) {
        return Math.hypot(first.x -
            second.x, first.y -
            second.y);
    }
}
//# sourceMappingURL=duct-reduction-geometry-detector.js.map