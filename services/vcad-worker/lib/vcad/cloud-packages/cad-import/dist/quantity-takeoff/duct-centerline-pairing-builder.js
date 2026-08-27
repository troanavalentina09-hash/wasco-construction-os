/*
 * ============================================================
 * BOUNDARY CHAIN
 * ============================================================
 */
const CHAIN_ANGLE_TOLERANCE_DEG = 1;
const CHAIN_COLLINEAR_TOLERANCE_MM = 5;
const CHAIN_GAP_TOLERANCE_MM = 25;
/*
 * ============================================================
 * PAIRING
 * ============================================================
 */
const PAIR_ANGLE_TOLERANCE_DEG = 1;
const MIN_DUCT_WIDTH_MM = 150;
const MAX_DUCT_WIDTH_MM = 3000;
const MIN_OVERLAP_RATIO = 0.8;
const MIN_OVERLAP_LENGTH_MM = 150;
const MIN_LENGTH_RATIO = 0.5;
export class DuctCenterlinePairingBuilder {
    build(system, entities) {
        const segments = this.extractSegments(system, entities);
        if (segments.length ===
            0) {
            return this.emptyResult(system.id);
        }
        const chains = this.buildBoundaryChains(segments);
        const candidates = this.buildPairCandidates(chains);
        const selectedPairs = this.selectPairs(chains, candidates);
        const centerlines = [];
        const widths = [];
        const usedChainIds = new Set();
        let pairedLength = 0;
        let pairedSegments = 0;
        for (let index = 0; index <
            selectedPairs.length; index++) {
            const pair = selectedPairs[index];
            if (!pair) {
                continue;
            }
            const centerline = this.createCenterline(system.id, index + 1, pair);
            if (!centerline) {
                continue;
            }
            centerlines.push(centerline);
            widths.push({
                widthMm: centerline.widthMm,
                lengthMm: centerline.lengthMm,
            });
            pairedLength +=
                centerline.lengthMm;
            pairedSegments +=
                pair.first.segments.length +
                    pair.second.segments.length;
            usedChainIds.add(pair.first.id);
            usedChainIds.add(pair.second.id);
        }
        let rejectedSingleLength = 0;
        let singleSegments = 0;
        for (const chain of chains) {
            if (usedChainIds.has(chain.id)) {
                continue;
            }
            rejectedSingleLength +=
                chain.length;
            singleSegments +=
                chain.segments.length;
        }
        if (centerlines.length >
            0) {
            return {
                systemId: system.id,
                mode: "double-line",
                centerlineLength: pairedLength,
                pairedLength,
                rejectedSingleLength,
                pairedSegments,
                singleSegments,
                totalSegments: segments.length,
                widths,
                centerlines,
            };
        }
        return {
            systemId: system.id,
            mode: "single-line",
            centerlineLength: segments.reduce((total, segment) => total +
                segment.length, 0),
            pairedLength: 0,
            rejectedSingleLength: 0,
            pairedSegments: 0,
            singleSegments: segments.length,
            totalSegments: segments.length,
            widths: [],
            centerlines: [],
        };
    }
    /*
     * ============================================================
     * SEGMENT EXTRACTION
     * ============================================================
     */
    extractSegments(system, entities) {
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
        const result = [];
        let counter = 1;
        for (const entityId of entityIds) {
            const entity = entityById.get(entityId);
            if (!entity) {
                continue;
            }
            for (let index = 1; index <
                entity.points.length; index++) {
                const start = entity.points[index - 1];
                const end = entity.points[index];
                if (!start ||
                    !end) {
                    continue;
                }
                const dx = end.x -
                    start.x;
                const dy = end.y -
                    start.y;
                const length = Math.hypot(dx, dy);
                if (length <
                    0.001) {
                    continue;
                }
                const ux = dx /
                    length;
                const uy = dy /
                    length;
                let angleDeg = Math.atan2(uy, ux) *
                    180 /
                    Math.PI;
                if (angleDeg <
                    0) {
                    angleDeg +=
                        180;
                }
                if (angleDeg >=
                    180) {
                    angleDeg -=
                        180;
                }
                result.push({
                    id: `SEG:${counter++}`,
                    entityId,
                    start,
                    end,
                    length,
                    ux,
                    uy,
                    angleDeg,
                });
            }
        }
        return result;
    }
    /*
     * ============================================================
     * BOUNDARY CHAINS
     * ============================================================
     */
    buildBoundaryChains(segments) {
        const parent = segments.map((_, index) => index);
        const find = (index) => {
            if (parent[index] !==
                index) {
                parent[index] =
                    find(parent[index]);
            }
            return parent[index];
        };
        const union = (first, second) => {
            const firstRoot = find(first);
            const secondRoot = find(second);
            if (firstRoot ===
                secondRoot) {
                return;
            }
            parent[secondRoot] =
                firstRoot;
        };
        for (let i = 0; i <
            segments.length; i++) {
            const first = segments[i];
            if (!first) {
                continue;
            }
            for (let j = i + 1; j <
                segments.length; j++) {
                const second = segments[j];
                if (!second) {
                    continue;
                }
                if (!this.canJoinChain(first, second)) {
                    continue;
                }
                union(i, j);
            }
        }
        const groups = new Map();
        for (let index = 0; index <
            segments.length; index++) {
            const segment = segments[index];
            if (!segment) {
                continue;
            }
            const root = find(index);
            const current = groups.get(root) ?? [];
            current.push(segment);
            groups.set(root, current);
        }
        const result = [];
        let counter = 1;
        for (const group of groups.values()) {
            const chain = this.createChain(`CHAIN:${counter++}`, group);
            if (chain) {
                result.push(chain);
            }
        }
        return result;
    }
    canJoinChain(first, second) {
        if (this.angleDifference(first.angleDeg, second.angleDeg) >
            CHAIN_ANGLE_TOLERANCE_DEG) {
            return false;
        }
        const lineDistance = Math.min(this.distancePointToInfiniteLine(second.start, first.start, first.ux, first.uy), this.distancePointToInfiniteLine(second.end, first.start, first.ux, first.uy));
        if (lineDistance >
            CHAIN_COLLINEAR_TOLERANCE_MM) {
            return false;
        }
        const firstRange = this.projectSegment(first, first.start, first.ux, first.uy);
        const secondRange = this.projectSegment(second, first.start, first.ux, first.uy);
        const gap = this.intervalGap(firstRange.min, firstRange.max, secondRange.min, secondRange.max);
        return (gap <=
            CHAIN_GAP_TOLERANCE_MM);
    }
    createChain(id, segments) {
        const reference = segments[0];
        if (!reference) {
            return undefined;
        }
        let ux = reference.ux;
        let uy = reference.uy;
        /*
         * Toate segmentele trebuie orientate
         * în aceeași direcție înainte de mediere.
         */
        let sumX = 0;
        let sumY = 0;
        for (const segment of segments) {
            const dot = segment.ux *
                ux +
                segment.uy *
                    uy;
            if (dot >=
                0) {
                sumX +=
                    segment.ux *
                        segment.length;
                sumY +=
                    segment.uy *
                        segment.length;
            }
            else {
                sumX -=
                    segment.ux *
                        segment.length;
                sumY -=
                    segment.uy *
                        segment.length;
            }
        }
        const directionLength = Math.hypot(sumX, sumY);
        if (directionLength <
            0.001) {
            return undefined;
        }
        ux =
            sumX /
                directionLength;
        uy =
            sumY /
                directionLength;
        const origin = reference.start;
        let minimum = Number.POSITIVE_INFINITY;
        let maximum = Number.NEGATIVE_INFINITY;
        let offsetSum = 0;
        let offsetWeight = 0;
        const nx = -uy;
        const ny = ux;
        for (const segment of segments) {
            for (const point of [
                segment.start,
                segment.end,
            ]) {
                const projection = this.projectPoint(point, origin, ux, uy);
                minimum =
                    Math.min(minimum, projection);
                maximum =
                    Math.max(maximum, projection);
            }
            const midpoint = {
                x: (segment.start.x +
                    segment.end.x) /
                    2,
                y: (segment.start.y +
                    segment.end.y) /
                    2,
            };
            const offset = (midpoint.x -
                origin.x) *
                nx +
                (midpoint.y -
                    origin.y) *
                    ny;
            offsetSum +=
                offset *
                    segment.length;
            offsetWeight +=
                segment.length;
        }
        const offset = offsetWeight >
            0
            ? offsetSum /
                offsetWeight
            : 0;
        const start = {
            x: origin.x +
                ux *
                    minimum +
                nx *
                    offset,
            y: origin.y +
                uy *
                    minimum +
                ny *
                    offset,
            z: origin.z ??
                0,
        };
        const end = {
            x: origin.x +
                ux *
                    maximum +
                nx *
                    offset,
            y: origin.y +
                uy *
                    maximum +
                ny *
                    offset,
            z: origin.z ??
                0,
        };
        let angleDeg = Math.atan2(uy, ux) *
            180 /
            Math.PI;
        if (angleDeg <
            0) {
            angleDeg +=
                180;
        }
        if (angleDeg >=
            180) {
            angleDeg -=
                180;
        }
        return {
            id,
            segments,
            sourceEntityIds: [
                ...new Set(segments.map((segment) => segment.entityId)),
            ],
            start,
            end,
            length: Math.max(0, maximum -
                minimum),
            ux,
            uy,
            angleDeg,
        };
    }
    /*
     * ============================================================
     * PAIR CANDIDATES
     * ============================================================
     */
    buildPairCandidates(chains) {
        const result = [];
        for (let i = 0; i <
            chains.length; i++) {
            const first = chains[i];
            if (!first) {
                continue;
            }
            for (let j = i + 1; j <
                chains.length; j++) {
                const second = chains[j];
                if (!second) {
                    continue;
                }
                const candidate = this.evaluatePair(first, second);
                if (candidate) {
                    result.push(candidate);
                }
            }
        }
        return result;
    }
    evaluatePair(first, second) {
        if (this.angleDifference(first.angleDeg, second.angleDeg) >
            PAIR_ANGLE_TOLERANCE_DEG) {
            return undefined;
        }
        const width = this.parallelDistance(first, second);
        if (width <
            MIN_DUCT_WIDTH_MM ||
            width >
                MAX_DUCT_WIDTH_MM) {
            return undefined;
        }
        const ranges = this.commonProjection(first, second);
        const overlapStart = Math.max(ranges.firstMin, ranges.secondMin);
        const overlapEnd = Math.min(ranges.firstMax, ranges.secondMax);
        const overlapLength = Math.max(0, overlapEnd -
            overlapStart);
        if (overlapLength <
            MIN_OVERLAP_LENGTH_MM) {
            return undefined;
        }
        const minimumLength = Math.min(first.length, second.length);
        const maximumLength = Math.max(first.length, second.length);
        if (minimumLength <
            0.001 ||
            maximumLength <
                0.001) {
            return undefined;
        }
        const overlapRatio = overlapLength /
            minimumLength;
        if (overlapRatio <
            MIN_OVERLAP_RATIO) {
            return undefined;
        }
        const lengthRatio = minimumLength /
            maximumLength;
        if (lengthRatio <
            MIN_LENGTH_RATIO) {
            return undefined;
        }
        /*
         * Scor:
         * - overlap mare = bun
         * - lungimi asemănătoare = bun
         * - lățime mai mică = preferată
         *   când există mai multe margini paralele.
         */
        const score = overlapRatio *
            1000 +
            lengthRatio *
                500 -
            width /
                10;
        return {
            first,
            second,
            width,
            overlapStart,
            overlapEnd,
            overlapLength,
            overlapRatio,
            lengthRatio,
            score,
        };
    }
    /*
     * ============================================================
     * PAIR SELECTION
     * ============================================================
     */
    selectPairs(chains, candidates) {
        const byChain = new Map();
        for (const chain of chains) {
            byChain.set(chain.id, []);
        }
        for (const candidate of candidates) {
            byChain.get(candidate.first.id)?.push(candidate);
            byChain.get(candidate.second.id)?.push(candidate);
        }
        for (const list of byChain.values()) {
            list.sort((first, second) => second.score -
                first.score);
        }
        const bestByChain = new Map();
        for (const [chainId, list,] of byChain) {
            const best = list[0];
            if (best) {
                bestByChain.set(chainId, best);
            }
        }
        const selected = [];
        const used = new Set();
        /*
         * Etapa 1:
         * mutual-best.
         */
        for (const candidate of candidates) {
            const firstBest = bestByChain.get(candidate.first.id);
            const secondBest = bestByChain.get(candidate.second.id);
            if (firstBest !==
                candidate ||
                secondBest !==
                    candidate) {
                continue;
            }
            if (used.has(candidate.first.id) ||
                used.has(candidate.second.id)) {
                continue;
            }
            selected.push(candidate);
            used.add(candidate.first.id);
            used.add(candidate.second.id);
        }
        /*
         * Etapa 2:
         * perechi rămase, după scor,
         * one-to-one.
         */
        const remaining = [...candidates].sort((first, second) => second.score -
            first.score);
        for (const candidate of remaining) {
            if (used.has(candidate.first.id) ||
                used.has(candidate.second.id)) {
                continue;
            }
            selected.push(candidate);
            used.add(candidate.first.id);
            used.add(candidate.second.id);
        }
        return selected;
    }
    /*
     * ============================================================
     * CENTERLINE
     * ============================================================
     */
    createCenterline(systemId, index, pair) {
        const first = pair.first;
        const second = pair.second;
        const origin = first.start;
        const ux = first.ux;
        const uy = first.uy;
        const nx = -uy;
        const ny = ux;
        const firstOffset = this.chainOffset(first, origin, nx, ny);
        const secondOffset = this.chainOffset(second, origin, nx, ny);
        const centerOffset = (firstOffset +
            secondOffset) /
            2;
        const start = {
            x: origin.x +
                ux *
                    pair.overlapStart +
                nx *
                    centerOffset,
            y: origin.y +
                uy *
                    pair.overlapStart +
                ny *
                    centerOffset,
            z: origin.z ??
                0,
        };
        const end = {
            x: origin.x +
                ux *
                    pair.overlapEnd +
                nx *
                    centerOffset,
            y: origin.y +
                uy *
                    pair.overlapEnd +
                ny *
                    centerOffset,
            z: origin.z ??
                0,
        };
        const firstEntity = first.sourceEntityIds[0];
        const secondEntity = second.sourceEntityIds[0];
        if (!firstEntity ||
            !secondEntity) {
            return undefined;
        }
        return {
            id: `CL:${systemId}:${index}`,
            systemId,
            start,
            end,
            lengthMm: pair.overlapLength,
            widthMm: pair.width,
            sourceEntityIds: [
                firstEntity,
                secondEntity,
            ],
            boundaryEntityIds: {
                first: [
                    ...first.sourceEntityIds,
                ],
                second: [
                    ...second.sourceEntityIds,
                ],
            },
        };
    }
    /*
     * ============================================================
     * GEOMETRY
     * ============================================================
     */
    commonProjection(first, second) {
        const origin = first.start;
        const ux = first.ux;
        const uy = first.uy;
        const firstA = this.projectPoint(first.start, origin, ux, uy);
        const firstB = this.projectPoint(first.end, origin, ux, uy);
        const secondA = this.projectPoint(second.start, origin, ux, uy);
        const secondB = this.projectPoint(second.end, origin, ux, uy);
        return {
            firstMin: Math.min(firstA, firstB),
            firstMax: Math.max(firstA, firstB),
            secondMin: Math.min(secondA, secondB),
            secondMax: Math.max(secondA, secondB),
        };
    }
    parallelDistance(first, second) {
        const nx = -first.uy;
        const ny = first.ux;
        const firstMid = {
            x: (first.start.x +
                first.end.x) /
                2,
            y: (first.start.y +
                first.end.y) /
                2,
        };
        const secondMid = {
            x: (second.start.x +
                second.end.x) /
                2,
            y: (second.start.y +
                second.end.y) /
                2,
        };
        return Math.abs((secondMid.x -
            firstMid.x) *
            nx +
            (secondMid.y -
                firstMid.y) *
                ny);
    }
    chainOffset(chain, origin, nx, ny) {
        const midpoint = {
            x: (chain.start.x +
                chain.end.x) /
                2,
            y: (chain.start.y +
                chain.end.y) /
                2,
        };
        return ((midpoint.x -
            origin.x) *
            nx +
            (midpoint.y -
                origin.y) *
                ny);
    }
    projectSegment(segment, origin, ux, uy) {
        const first = this.projectPoint(segment.start, origin, ux, uy);
        const second = this.projectPoint(segment.end, origin, ux, uy);
        return {
            min: Math.min(first, second),
            max: Math.max(first, second),
        };
    }
    projectPoint(point, origin, ux, uy) {
        return ((point.x -
            origin.x) *
            ux +
            (point.y -
                origin.y) *
                uy);
    }
    distancePointToInfiniteLine(point, origin, ux, uy) {
        const nx = -uy;
        const ny = ux;
        return Math.abs((point.x -
            origin.x) *
            nx +
            (point.y -
                origin.y) *
                ny);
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
    angleDifference(first, second) {
        const difference = Math.abs(first -
            second);
        return Math.min(difference, 180 -
            difference);
    }
    emptyResult(systemId) {
        return {
            systemId,
            mode: "empty",
            centerlineLength: 0,
            pairedLength: 0,
            rejectedSingleLength: 0,
            pairedSegments: 0,
            singleSegments: 0,
            totalSegments: 0,
            widths: [],
            centerlines: [],
        };
    }
}
//# sourceMappingURL=duct-centerline-pairing-builder.js.map