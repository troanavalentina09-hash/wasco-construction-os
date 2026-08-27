const MIN_TURN_ANGLE_DEG = 35;
const MAX_TURN_ANGLE_DEG = 100;
/*
 * Intersection may sit beyond the ends of the straight centerlines
 * because the actual elbow occupies the space between those tangency
 * points.
 */
const ABSOLUTE_MAX_EXTENSION_MM = 1400;
const MIN_DYNAMIC_EXTENSION_MM = 250;
const WIDTH_EXTENSION_FACTOR = 1.6;
/*
 * Small tolerance that allows the virtual intersection to land
 * marginally inside a straight segment because of CAD noise / pairing.
 */
const ENDPOINT_INTERIOR_TOLERANCE_MM = 150;
/*
 * Candidates sharing effectively the same virtual corner are grouped.
 * If more than two unique centerlines participate there, the location
 * is a branch / tee / cross, not a simple elbow.
 */
const JUNCTION_CLUSTER_MM = 200;
/*
 * Un cot rectangular simplu păstrează aceeași secțiune vizibilă
 * înainte și după schimbarea de direcție. Geometria este doar
 * confirmare, dar diferențe foarte mari de lățime indică de obicei
 * două trasee distincte, o ramificație sau pairing greșit.
 */
const MAX_ELBOW_GEOMETRY_WIDTH_DIFFERENCE_MM = 175;
const MAX_ELBOW_GEOMETRY_WIDTH_RATIO = 1.35;
/*
 * Distanța dintre capetele celor două porți trebuie să fie
 * compatibilă cu raza unui cot real. Intersecțiile virtuale foarte
 * îndepărtate sunt principala sursă de RC false în planuri dense.
 */
const MIN_MAX_PORT_GAP_MM = 350;
const MAX_PORT_GAP_WIDTH_FACTOR = 2.25;
const EPSILON = 1e-9;
export class DuctRectangularElbowShapeDetector {
    detect(centerlines) {
        const preliminary = [];
        let centerlinePairsChecked = 0;
        let sameSystemPairs = 0;
        let nonParallelPairs = 0;
        let intersectionMatchedPairs = 0;
        let rejectedInteriorIntersection = 0;
        let rejectedByExtension = 0;
        for (let firstIndex = 0; firstIndex <
            centerlines.length; firstIndex += 1) {
            const first = centerlines[firstIndex];
            if (!first) {
                continue;
            }
            for (let secondIndex = firstIndex + 1; secondIndex <
                centerlines.length; secondIndex += 1) {
                const second = centerlines[secondIndex];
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
                const firstDirection = this.direction(first.start, first.end);
                const secondDirection = this.direction(second.start, second.end);
                if (!firstDirection ||
                    !secondDirection) {
                    continue;
                }
                const angleDeg = this.undirectedAngleDeg(firstDirection, secondDirection);
                if (angleDeg <
                    MIN_TURN_ANGLE_DEG ||
                    angleDeg >
                        MAX_TURN_ANGLE_DEG) {
                    continue;
                }
                nonParallelPairs +=
                    1;
                /*
                 * Un RC simplu nu este o reducție. Dacă cele două axe
                 * provin din canale cu lățimi geometric foarte diferite,
                 * nu generăm cot numai din intersecția lor virtuală.
                 */
                const geometryWidthDifferenceMm = Math.abs(first.widthMm -
                    second.widthMm);
                const minimumGeometryWidthMm = Math.max(1, Math.min(first.widthMm, second.widthMm));
                const geometryWidthRatio = Math.max(first.widthMm, second.widthMm) /
                    minimumGeometryWidthMm;
                if (geometryWidthDifferenceMm >
                    MAX_ELBOW_GEOMETRY_WIDTH_DIFFERENCE_MM &&
                    geometryWidthRatio >
                        MAX_ELBOW_GEOMETRY_WIDTH_RATIO) {
                    continue;
                }
                const intersection = this.lineIntersection(first.start, firstDirection, second.start, secondDirection);
                if (!intersection) {
                    continue;
                }
                const firstPortResult = this.resolvePort(first, intersection);
                const secondPortResult = this.resolvePort(second, intersection);
                if (!firstPortResult ||
                    !secondPortResult) {
                    rejectedInteriorIntersection +=
                        1;
                    continue;
                }
                const dynamicMaxExtensionMm = Math.min(ABSOLUTE_MAX_EXTENSION_MM, Math.max(MIN_DYNAMIC_EXTENSION_MM, Math.max(first.widthMm, second.widthMm) *
                    WIDTH_EXTENSION_FACTOR));
                if (firstPortResult.extensionMm >
                    dynamicMaxExtensionMm ||
                    secondPortResult.extensionMm >
                        dynamicMaxExtensionMm) {
                    rejectedByExtension +=
                        1;
                    continue;
                }
                intersectionMatchedPairs +=
                    1;
                const portGapMm = this.distance(firstPortResult.point, secondPortResult.point);
                const maxPortGapMm = Math.max(MIN_MAX_PORT_GAP_MM, Math.max(first.widthMm, second.widthMm) *
                    MAX_PORT_GAP_WIDTH_FACTOR);
                if (portGapMm >
                    maxPortGapMm) {
                    rejectedByExtension +=
                        1;
                    continue;
                }
                const maxExtensionMm = Math.max(firstPortResult.extensionMm, secondPortResult.extensionMm);
                const extensionQuality = 1 -
                    Math.min(1, maxExtensionMm /
                        Math.max(1, dynamicMaxExtensionMm));
                const confidence = Number(Math.min(0.99, (0.68 +
                    extensionQuality *
                        0.27 +
                    (angleDeg >= 40 &&
                        angleDeg <= 95
                        ? 0.04
                        : 0))).toFixed(3));
                preliminary.push({
                    id: "",
                    systemId: first.systemId,
                    firstCenterlineId: first.id,
                    secondCenterlineId: second.id,
                    junction: intersection,
                    firstPort: firstPortResult.port,
                    secondPort: secondPortResult.port,
                    firstPortPoint: firstPortResult.point,
                    secondPortPoint: secondPortResult.point,
                    firstGeometryWidthMm: first.widthMm,
                    secondGeometryWidthMm: second.widthMm,
                    angleDeg: Number(angleDeg.toFixed(3)),
                    firstExtensionMm: firstPortResult.extensionMm,
                    secondExtensionMm: secondPortResult.extensionMm,
                    portGapMm,
                    sourceEntityIds: [
                        ...first.sourceEntityIds,
                        ...second.sourceEntityIds,
                    ].filter((value, index, values) => values.indexOf(value) ===
                        index),
                    confidence,
                    evidence: [
                        "same-system",
                        "non-parallel-centerlines",
                        "virtual-centerline-intersection",
                        `angle=${angleDeg.toFixed(1)}deg`,
                        `extensions=${Math.round(firstPortResult.extensionMm)}/${Math.round(secondPortResult.extensionMm)}mm`,
                        `max-extension=${Math.round(dynamicMaxExtensionMm)}mm`,
                        `port-gap=${Math.round(portGapMm)}/${Math.round(maxPortGapMm)}mm`,
                        `geometry-width-diff=${Math.round(geometryWidthDifferenceMm)}mm`,
                    ],
                });
            }
        }
        const { accepted, rejectedBranchJunctions, } = this.rejectBranchJunctions(preliminary);
        const candidates = accepted
            .sort((first, second) => first.systemId.localeCompare(second.systemId) ||
            first.junction.x -
                second.junction.x ||
            first.junction.y -
                second.junction.y)
            .map((candidate, index) => ({
            ...candidate,
            id: `RC-SHAPE-${String(index + 1).padStart(5, "0")}`,
        }));
        return {
            centerlinePairsChecked,
            sameSystemPairs,
            nonParallelPairs,
            intersectionMatchedPairs,
            rejectedInteriorIntersection,
            rejectedByExtension,
            rejectedBranchJunctions,
            candidates,
        };
    }
    rejectBranchJunctions(candidates) {
        const visited = new Set();
        const accepted = [];
        let rejectedBranchJunctions = 0;
        for (let index = 0; index <
            candidates.length; index += 1) {
            if (visited.has(index)) {
                continue;
            }
            const seed = candidates[index];
            if (!seed) {
                continue;
            }
            const clusterIndexes = [];
            const queue = [
                index,
            ];
            visited.add(index);
            while (queue.length >
                0) {
                const currentIndex = queue.shift();
                if (currentIndex ===
                    undefined) {
                    break;
                }
                const current = candidates[currentIndex];
                if (!current) {
                    continue;
                }
                clusterIndexes.push(currentIndex);
                for (let otherIndex = 0; otherIndex <
                    candidates.length; otherIndex += 1) {
                    if (visited.has(otherIndex)) {
                        continue;
                    }
                    const other = candidates[otherIndex];
                    if (!other ||
                        other.systemId !==
                            seed.systemId) {
                        continue;
                    }
                    if (this.distance(current.junction, other.junction) >
                        JUNCTION_CLUSTER_MM) {
                        continue;
                    }
                    visited.add(otherIndex);
                    queue.push(otherIndex);
                }
            }
            const uniqueCenterlineIds = new Set();
            for (const clusterIndex of clusterIndexes) {
                const candidate = candidates[clusterIndex];
                if (!candidate) {
                    continue;
                }
                uniqueCenterlineIds.add(candidate.firstCenterlineId);
                uniqueCenterlineIds.add(candidate.secondCenterlineId);
            }
            if (uniqueCenterlineIds.size >
                2) {
                rejectedBranchJunctions +=
                    clusterIndexes.length;
                continue;
            }
            for (const clusterIndex of clusterIndexes) {
                const candidate = candidates[clusterIndex];
                if (candidate) {
                    accepted.push(candidate);
                }
            }
        }
        return {
            accepted,
            rejectedBranchJunctions,
        };
    }
    resolvePort(centerline, intersection) {
        const direction = this.direction(centerline.start, centerline.end);
        if (!direction) {
            return undefined;
        }
        const lengthMm = this.distance(centerline.start, centerline.end);
        const projectionMm = (intersection.x -
            centerline.start.x) *
            direction.x +
            (intersection.y -
                centerline.start.y) *
                direction.y;
        /*
         * If the virtual corner is materially inside the straight segment,
         * these centerlines cross; they do not form an elbow.
         */
        if (projectionMm >
            ENDPOINT_INTERIOR_TOLERANCE_MM &&
            projectionMm <
                lengthMm -
                    ENDPOINT_INTERIOR_TOLERANCE_MM) {
            return undefined;
        }
        if (projectionMm <=
            lengthMm / 2) {
            return {
                port: "start",
                point: centerline.start,
                extensionMm: Math.max(0, -projectionMm),
            };
        }
        return {
            port: "end",
            point: centerline.end,
            extensionMm: Math.max(0, projectionMm -
                lengthMm),
        };
    }
    lineIntersection(firstPoint, firstDirection, secondPoint, secondDirection) {
        const denominator = this.cross(firstDirection, secondDirection);
        if (Math.abs(denominator) <
            EPSILON) {
            return undefined;
        }
        const delta = {
            x: secondPoint.x -
                firstPoint.x,
            y: secondPoint.y -
                firstPoint.y,
        };
        const firstParameter = this.cross(delta, secondDirection) /
            denominator;
        return {
            x: firstPoint.x +
                firstDirection.x *
                    firstParameter,
            y: firstPoint.y +
                firstDirection.y *
                    firstParameter,
            z: ((firstPoint.z ??
                0) +
                (secondPoint.z ??
                    0)) /
                2,
        };
    }
    undirectedAngleDeg(first, second) {
        const dot = Math.abs(first.x *
            second.x +
            first.y *
                second.y);
        const clamped = Math.max(-1, Math.min(1, dot));
        return (Math.acos(clamped) *
            180 /
            Math.PI);
    }
    direction(start, end) {
        const dx = end.x -
            start.x;
        const dy = end.y -
            start.y;
        const length = Math.hypot(dx, dy);
        if (length <
            EPSILON) {
            return undefined;
        }
        return {
            x: dx /
                length,
            y: dy /
                length,
        };
    }
    cross(first, second) {
        return (first.x *
            second.y -
            first.y *
                second.x);
    }
    distance(first, second) {
        return Math.hypot(first.x -
            second.x, first.y -
            second.y);
    }
}
//# sourceMappingURL=duct-rectangular-elbow-shape-detector.js.map