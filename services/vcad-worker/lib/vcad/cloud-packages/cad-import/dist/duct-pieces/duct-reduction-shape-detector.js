import { DuctJunctionTopologyBuilder, } from "./duct-junction-topology-builder.js";
const MAX_PARALLEL_ANGLE_DIFFERENCE_DEG = 8;
const MIN_TRANSITION_LENGTH_MM = 20;
const MAX_TRANSITION_LENGTH_MM = 2500;
const MAX_AXIS_OFFSET_MM = 1000;
const EXPECTED_BOUNDARY_TOLERANCE_MM = 125;
const GRAPH_SNAP_MM = 10;
const MAX_PATH_EDGES = 4;
const MIN_PATH_SEGMENT_MM = 10;
const MAX_PATH_SEGMENT_MM = 3000;
const MAX_PATH_LENGTH_MM = 4000;
const POSITION_DEDUP_MM = 150;
export class DuctReductionShapeDetector {
    detect(centerlines, entities) {
        const geometrySegments = this.extractGeometrySegments(entities);
        const graph = this.buildGraph(geometrySegments);
        const branchJunctions = new DuctJunctionTopologyBuilder()
            .build(centerlines)
            .filter((junction) => junction.arms.length >=
            3);
        const rawCandidates = [];
        let centerlinePairsChecked = 0;
        let nearbyParallelPairs = 0;
        let boundaryEndpointPairs = 0;
        let pathMatchedPairs = 0;
        let rejectedByBranchJunction = 0;
        for (let i = 0; i < centerlines.length; i++) {
            const first = centerlines[i];
            if (!first) {
                continue;
            }
            for (let j = i + 1; j < centerlines.length; j++) {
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
                const angleDifference = this.parallelAngleDifference(this.segmentAngleDeg(first.start, first.end), this.segmentAngleDeg(second.start, second.end));
                if (angleDifference >
                    MAX_PARALLEL_ANGLE_DIFFERENCE_DEG) {
                    continue;
                }
                const endpointPair = this.closestEndpointPair(first, second);
                /*
                 * Lungimea axială dintre cele două
                 * secțiuni, nu distanța euclidiană.
                 */
                const direction = this.unitDirection(first.start, first.end);
                if (!direction) {
                    continue;
                }
                const vector = {
                    x: endpointPair.secondPoint.x -
                        endpointPair.firstPoint.x,
                    y: endpointPair.secondPoint.y -
                        endpointPair.firstPoint.y,
                };
                const preliminaryAxialLength = Math.abs(vector.x *
                    direction.x +
                    vector.y *
                        direction.y);
                if (preliminaryAxialLength <
                    MIN_TRANSITION_LENGTH_MM ||
                    preliminaryAxialLength >
                        MAX_TRANSITION_LENGTH_MM) {
                    continue;
                }
                const normal = {
                    x: -direction.y,
                    y: direction.x,
                };
                const axisOffset = Math.abs(vector.x *
                    normal.x +
                    vector.y *
                        normal.y);
                if (axisOffset >
                    MAX_AXIS_OFFSET_MM) {
                    continue;
                }
                nearbyParallelPairs +=
                    1;
                /*
                 * Construim cele patru puncte teoretice
                 * de boundary ale celor două secțiuni.
                 *
                 * Folosim widthMm geometric, nu
                 * dimensiunea nominală din text.
                 */
                const firstBoundaryA = this.offsetPoint(endpointPair.firstPoint, normal, first.widthMm / 2);
                const firstBoundaryB = this.offsetPoint(endpointPair.firstPoint, normal, -first.widthMm / 2);
                const secondBoundaryA = this.offsetPoint(endpointPair.secondPoint, normal, second.widthMm / 2);
                const secondBoundaryB = this.offsetPoint(endpointPair.secondPoint, normal, -second.widthMm / 2);
                boundaryEndpointPairs +=
                    1;
                /*
                 * Încercăm ambele topologii:
                 *
                 * DIRECT:
                 * A1 -> A2
                 * B1 -> B2
                 *
                 * CROSS:
                 * A1 -> B2
                 * B1 -> A2
                 */
                const directFirst = this.findBoundaryPath(firstBoundaryA, secondBoundaryA, graph);
                const directSecond = this.findBoundaryPath(firstBoundaryB, secondBoundaryB, graph);
                const crossedFirst = this.findBoundaryPath(firstBoundaryA, secondBoundaryB, graph);
                const crossedSecond = this.findBoundaryPath(firstBoundaryB, secondBoundaryA, graph);
                const directValid = directFirst &&
                    directSecond;
                const crossedValid = crossedFirst &&
                    crossedSecond;
                if (!directValid &&
                    !crossedValid) {
                    continue;
                }
                const directError = directValid
                    ? this.pathPairError(directFirst, directSecond)
                    : Number.POSITIVE_INFINITY;
                const crossedError = crossedValid
                    ? this.pathPairError(crossedFirst, crossedSecond)
                    : Number.POSITIVE_INFINITY;
                const useDirect = directError <=
                    crossedError;
                const firstPath = useDirect
                    ? directFirst
                    : crossedFirst;
                const secondPath = useDirect
                    ? directSecond
                    : crossedSecond;
                /*
                 * Evităm situația în care ambele
                 * muchii sunt aceeași geometrie CAD.
                 */
                if (this.samePath(firstPath, secondPath)) {
                    continue;
                }
                /*
                 * Limitele fizice ale reducției sunt
                 * definite de geometria muchiilor.
                 *
                 * Punctele mediane ale muchiilor
                 * reconstruiesc centrul secțiunilor
                 * de la capetele piesei.
                 */
                const firstSectionCenter = this.midpoint(firstPath.start, secondPath.start);
                const secondSectionCenter = this.midpoint(firstPath.end, secondPath.end);
                const sectionVector = {
                    x: secondSectionCenter.x -
                        firstSectionCenter.x,
                    y: secondSectionCenter.y -
                        firstSectionCenter.y,
                };
                const geometryLengthMm = Math.abs(sectionVector.x *
                    direction.x +
                    sectionVector.y *
                        direction.y);
                const axisOffsetMm = Math.abs(sectionVector.x *
                    normal.x +
                    sectionVector.y *
                        normal.y);
                if (geometryLengthMm <
                    MIN_TRANSITION_LENGTH_MM ||
                    geometryLengthMm >
                        MAX_TRANSITION_LENGTH_MM) {
                    continue;
                }
                if (axisOffsetMm >
                    MAX_AXIS_OFFSET_MM) {
                    continue;
                }
                const position = this.midpoint(firstSectionCenter, secondSectionCenter);
                /*
                 * Cele două brațe principale ale unui
                 * teu pot arăta local ca două secțiuni
                 * paralele unite prin muchii.
                 *
                 * Geometria aparține teului RTE/RTR
                 * și nu trebuie emisă din nou ca RR.
                 */
                if (this.isBranchJunctionCandidate(first, second, position, geometryLengthMm, branchJunctions)) {
                    rejectedByBranchJunction +=
                        1;
                    continue;
                }
                pathMatchedPairs +=
                    1;
                const endpointError = firstPath.startErrorMm +
                    firstPath.endErrorMm +
                    secondPath.startErrorMm +
                    secondPath.endErrorMm;
                const endpointQuality = 1 -
                    Math.min(1, endpointError /
                        (EXPECTED_BOUNDARY_TOLERANCE_MM *
                            4));
                const edgeQuality = 1 -
                    Math.min(1, (firstPath.segments.length +
                        secondPath.segments.length -
                        2) /
                        6);
                const confidence = Number((endpointQuality *
                    0.7 +
                    edgeQuality *
                        0.3).toFixed(3));
                const sourceEntityIds = [
                    ...new Set([
                        ...first.boundaryEntityIds.first,
                        ...first.boundaryEntityIds.second,
                        ...second.boundaryEntityIds.first,
                        ...second.boundaryEntityIds.second,
                        ...firstPath.segments.map((segment) => segment.entityId),
                        ...secondPath.segments.map((segment) => segment.entityId),
                    ]),
                ];
                rawCandidates.push({
                    id: `RR-SHAPE-${String(rawCandidates.length +
                        1).padStart(5, "0")}`,
                    systemId: first.systemId,
                    firstCenterlineId: first.id,
                    secondCenterlineId: second.id,
                    firstGeometryWidthMm: first.widthMm,
                    secondGeometryWidthMm: second.widthMm,
                    firstSectionCenter,
                    secondSectionCenter,
                    position,
                    geometryLengthMm,
                    axisOffsetMm,
                    firstBoundaryPathEntityIds: [
                        ...new Set(firstPath.segments.map((segment) => segment.entityId)),
                    ],
                    secondBoundaryPathEntityIds: [
                        ...new Set(secondPath.segments.map((segment) => segment.entityId)),
                    ],
                    sourceEntityIds,
                    confidence,
                    evidence: [
                        "reduction-shape",
                        `centerline-1:${first.id}`,
                        `centerline-2:${second.id}`,
                        `geometry-width-1:${Math.round(first.widthMm)}mm`,
                        `geometry-width-2:${Math.round(second.widthMm)}mm`,
                        `geometry-length:${Math.round(geometryLengthMm)}mm`,
                        `axis-offset:${Math.round(axisOffsetMm)}mm`,
                        `preliminary-centerline-length:${Math.round(preliminaryAxialLength)}mm`,
                        `preliminary-centerline-offset:${Math.round(axisOffset)}mm`,
                        `boundary-path-1:${firstPath.segments.length}-segments`,
                        `boundary-path-2:${secondPath.segments.length}-segments`,
                        `boundary-mode:${useDirect
                            ? "direct"
                            : "crossed"}`,
                        `position:${Math.round(position.x)},${Math.round(position.y)}`,
                    ],
                });
            }
        }
        /*
         * Un capăt fizic de centerline poate aparține
         * unei singure reducții.
         *
         * Această regulă elimină candidații care trec
         * peste mai multe tranziții locale.
         */
        const localCandidates = this.selectLocalPortCandidates(rawCandidates, centerlines);
        const candidates = this.deduplicate(localCandidates);
        return {
            candidates,
            centerlinePairsChecked,
            nearbyParallelPairs,
            boundaryEndpointPairs,
            pathMatchedPairs,
            rejectedByBranchJunction,
            deduplicatedCandidates: candidates.length,
        };
    }
    isBranchJunctionCandidate(first, second, position, geometryLengthMm, junctions) {
        for (const junction of junctions) {
            if (junction.systemId !==
                first.systemId) {
                continue;
            }
            const armCenterlineIds = new Set(junction.arms.map((arm) => arm.centerlineId));
            if (!armCenterlineIds.has(first.id) ||
                !armCenterlineIds.has(second.id)) {
                continue;
            }
            const allowedDistanceMm = geometryLengthMm /
                2 +
                Math.max(first.widthMm, second.widthMm) /
                    2 +
                POSITION_DEDUP_MM;
            if (this.distance(position, junction.position) <=
                allowedDistanceMm) {
                return true;
            }
        }
        return false;
    }
    findBoundaryPath(expectedStart, expectedEnd, graph) {
        const startNodes = this.findNearbyGraphNodes(expectedStart, graph);
        const endNodes = this.findNearbyGraphNodes(expectedEnd, graph);
        if (startNodes.length ===
            0 ||
            endNodes.length ===
                0) {
            return undefined;
        }
        const endKeys = new Set(endNodes.map((item) => item.key));
        let best;
        let bestScore = Number.POSITIVE_INFINITY;
        for (const startNode of startNodes) {
            const stack = [
                {
                    key: startNode.key,
                    point: startNode.point,
                    segments: [],
                    visitedEntities: new Set(),
                    totalLengthMm: 0,
                },
            ];
            while (stack.length >
                0) {
                const current = stack.pop();
                if (!current) {
                    continue;
                }
                if (current.segments.length >
                    0 &&
                    endKeys.has(current.key)) {
                    const endPoint = current.point;
                    const startErrorMm = this.distance(startNode.point, expectedStart);
                    const endErrorMm = this.distance(endPoint, expectedEnd);
                    const score = startErrorMm +
                        endErrorMm +
                        current.totalLengthMm *
                            0.01 +
                        current.segments.length *
                            5;
                    if (score <
                        bestScore) {
                        bestScore =
                            score;
                        best = {
                            segments: current.segments,
                            start: startNode.point,
                            end: endPoint,
                            lengthMm: current.totalLengthMm,
                            startErrorMm,
                            endErrorMm,
                        };
                    }
                    continue;
                }
                if (current.segments.length >=
                    MAX_PATH_EDGES) {
                    continue;
                }
                const edges = graph.get(current.key) ??
                    [];
                for (const edge of edges) {
                    if (current.visitedEntities.has(edge.segment.id)) {
                        continue;
                    }
                    const newLength = current.totalLengthMm +
                        edge.segment.lengthMm;
                    if (newLength >
                        MAX_PATH_LENGTH_MM) {
                        continue;
                    }
                    const nextKey = this.pointKey(edge.to);
                    const visited = new Set(current.visitedEntities);
                    visited.add(edge.segment.id);
                    stack.push({
                        key: nextKey,
                        point: edge.to,
                        segments: [
                            ...current.segments,
                            edge.segment,
                        ],
                        visitedEntities: visited,
                        totalLengthMm: newLength,
                    });
                }
            }
        }
        return best;
    }
    findNearbyGraphNodes(expected, graph) {
        const result = [];
        for (const [key, edges,] of graph) {
            const firstEdge = edges[0];
            if (!firstEdge) {
                continue;
            }
            const point = this.pointFromKey(key);
            const distanceMm = this.distance(point, expected);
            if (distanceMm >
                EXPECTED_BOUNDARY_TOLERANCE_MM) {
                continue;
            }
            result.push({
                key,
                point,
                distanceMm,
            });
        }
        return result.sort((first, second) => first.distanceMm -
            second.distanceMm);
    }
    buildGraph(segments) {
        const graph = new Map();
        for (const segment of segments) {
            if (segment.lengthMm <
                MIN_PATH_SEGMENT_MM ||
                segment.lengthMm >
                    MAX_PATH_SEGMENT_MM) {
                continue;
            }
            const startKey = this.pointKey(segment.start);
            const endKey = this.pointKey(segment.end);
            this.addGraphEdge(graph, startKey, {
                segment,
                from: segment.start,
                to: segment.end,
            });
            this.addGraphEdge(graph, endKey, {
                segment,
                from: segment.end,
                to: segment.start,
            });
        }
        return graph;
    }
    addGraphEdge(graph, key, edge) {
        const list = graph.get(key);
        if (list) {
            list.push(edge);
            return;
        }
        graph.set(key, [edge]);
    }
    extractGeometrySegments(entities) {
        const result = [];
        let counter = 1;
        for (const entity of entities) {
            if (entity.points.length <
                2) {
                continue;
            }
            for (let index = 1; index < entity.points.length; index++) {
                const start = entity.points[index - 1];
                const end = entity.points[index];
                if (!start ||
                    !end) {
                    continue;
                }
                const lengthMm = this.distance(start, end);
                if (lengthMm <
                    0.001) {
                    continue;
                }
                result.push({
                    id: `GSEG:${counter++}`,
                    entityId: entity.id,
                    start,
                    end,
                    lengthMm,
                });
            }
        }
        return result;
    }
    selectLocalPortCandidates(candidates, centerlines) {
        const centerlineById = new Map(centerlines.map((centerline) => [
            centerline.id,
            centerline,
        ]));
        const ports = candidates.map((candidate) => {
            const firstCenterline = centerlineById.get(candidate.firstCenterlineId);
            const secondCenterline = centerlineById.get(candidate.secondCenterlineId);
            if (!firstCenterline ||
                !secondCenterline) {
                return {
                    candidate,
                    firstPort: `${candidate.firstCenterlineId}:unknown`,
                    secondPort: `${candidate.secondCenterlineId}:unknown`,
                };
            }
            const firstPort = this.centerlinePortKey(firstCenterline, candidate.firstSectionCenter);
            const secondPort = this.centerlinePortKey(secondCenterline, candidate.secondSectionCenter);
            return {
                candidate,
                firstPort,
                secondPort,
            };
        });
        ports.sort((first, second) => {
            const confidenceDifference = second.candidate.confidence -
                first.candidate.confidence;
            if (Math.abs(confidenceDifference) >
                0.02) {
                return confidenceDifference;
            }
            const firstEdges = first.candidate
                .firstBoundaryPathEntityIds
                .length +
                first.candidate
                    .secondBoundaryPathEntityIds
                    .length;
            const secondEdges = second.candidate
                .firstBoundaryPathEntityIds
                .length +
                second.candidate
                    .secondBoundaryPathEntityIds
                    .length;
            if (firstEdges !==
                secondEdges) {
                return (firstEdges -
                    secondEdges);
            }
            return (first.candidate.geometryLengthMm -
                second.candidate.geometryLengthMm);
        });
        const occupiedPorts = new Set();
        const selected = [];
        for (const item of ports) {
            if (occupiedPorts.has(item.firstPort) ||
                occupiedPorts.has(item.secondPort)) {
                continue;
            }
            occupiedPorts.add(item.firstPort);
            occupiedPorts.add(item.secondPort);
            selected.push(item.candidate);
        }
        return selected;
    }
    centerlinePortKey(centerline, sectionCenter) {
        const startDistance = this.distance(sectionCenter, centerline.start);
        const endDistance = this.distance(sectionCenter, centerline.end);
        return (startDistance <=
            endDistance
            ? `${centerline.id}:start`
            : `${centerline.id}:end`);
    }
    deduplicate(candidates) {
        const sorted = [...candidates].sort((first, second) => second.confidence -
            first.confidence);
        const result = [];
        for (const candidate of sorted) {
            const duplicate = result.some((existing) => {
                if (existing.systemId !==
                    candidate.systemId) {
                    return false;
                }
                if (this.distance(existing.position, candidate.position) >
                    POSITION_DEDUP_MM) {
                    return false;
                }
                return true;
            });
            if (duplicate) {
                continue;
            }
            result.push(candidate);
        }
        return result.map((candidate, index) => ({
            ...candidate,
            id: `RR-SHAPE-${String(index + 1).padStart(5, "0")}`,
        }));
    }
    samePath(first, second) {
        const firstIds = new Set(first.segments.map((segment) => segment.id));
        return second.segments.every((segment) => firstIds.has(segment.id));
    }
    pathPairError(first, second) {
        return (first.startErrorMm +
            first.endErrorMm +
            second.startErrorMm +
            second.endErrorMm);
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
    offsetPoint(point, normal, distanceMm) {
        return {
            x: point.x +
                normal.x *
                    distanceMm,
            y: point.y +
                normal.y *
                    distanceMm,
            z: point.z ??
                0,
        };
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
    pointKey(point) {
        return [
            Math.round(point.x /
                GRAPH_SNAP_MM),
            Math.round(point.y /
                GRAPH_SNAP_MM),
        ].join(":");
    }
    pointFromKey(key) {
        const [rawX, rawY,] = key.split(":");
        return {
            x: Number(rawX) *
                GRAPH_SNAP_MM,
            y: Number(rawY) *
                GRAPH_SNAP_MM,
            z: 0,
        };
    }
    midpoint(first, second) {
        return {
            x: (first.x +
                second.x) /
                2,
            y: (first.y +
                second.y) /
                2,
            z: ((first.z ??
                0) +
                (second.z ??
                    0)) /
                2,
        };
    }
    distance(first, second) {
        return Math.hypot(first.x -
            second.x, first.y -
            second.y);
    }
}
//# sourceMappingURL=duct-reduction-shape-detector.js.map