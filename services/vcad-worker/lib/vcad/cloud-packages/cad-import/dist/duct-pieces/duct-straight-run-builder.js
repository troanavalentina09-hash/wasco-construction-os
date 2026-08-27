import { DuctJunctionTopologyBuilder, } from "./duct-junction-topology-builder.js";
const ANGLE_TOLERANCE_DEG = 3;
const OFFSET_TOLERANCE_MM = 75;
/*
 * Un gol mai mare nu este tratat ca o simplă
 * fragmentare a aceleiași axe. El poate conține
 * un cot, teu, reducție, ventilator, clapetă sau
 * alt echipament, deci începe un tronson nou.
 */
const GAP_TOLERANCE_MM = 25;
/*
 * Două centerline-uri pot avea mici abateri
 * geometrice din cauza desenului CAD.
 *
 * O diferență mai mare indică însă o schimbare
 * reală de secțiune și trebuie să oprească run-ul
 * înaintea reducției.
 */
const MIN_WIDTH_TOLERANCE_MM = 25;
const WIDTH_TOLERANCE_RATIO = 0.05;
const MIN_BRANCH_ARMS = 3;
export class DuctStraightRunBuilder {
    build(centerlines) {
        const junctions = new DuctJunctionTopologyBuilder().build(centerlines);
        const branchBarriers = this.createBranchBarriers(junctions);
        const visited = new Set();
        const runs = [];
        for (const seed of centerlines) {
            if (visited.has(seed.id)) {
                continue;
            }
            const group = this.collectRun(seed, centerlines, branchBarriers, visited);
            if (group.length ===
                0) {
                continue;
            }
            const run = this.createRun(group, runs.length);
            runs.push(run);
        }
        return runs;
    }
    collectRun(seed, centerlines, branchBarriers, visited) {
        const group = [];
        const queue = [seed];
        while (queue.length >
            0) {
            const current = queue.shift();
            if (!current) {
                continue;
            }
            if (visited.has(current.id)) {
                continue;
            }
            visited.add(current.id);
            group.push(current);
            for (const candidate of centerlines) {
                if (visited.has(candidate.id)) {
                    continue;
                }
                if (!this.sameRun(current, candidate, branchBarriers)) {
                    continue;
                }
                queue.push(candidate);
            }
        }
        return group;
    }
    sameRun(first, second, branchBarriers) {
        /*
         * Un run aparține obligatoriu unui singur
         * sistem MEP. Geometria coliniară din alt
         * sistem nu este vecin valid.
         */
        if (first.systemId !==
            second.systemId) {
            return false;
        }
        const firstAngle = this.angle(first.start, first.end);
        const secondAngle = this.angle(second.start, second.end);
        if (this.parallelAngleDifference(firstAngle, secondAngle) >
            ANGLE_TOLERANCE_DEG) {
            return false;
        }
        if (!this.compatibleWidths(first.widthMm, second.widthMm)) {
            return false;
        }
        /*
         * Dacă ambele axe sunt brațe ale aceleiași
         * jonctiuni cu cel puțin trei brațe, între
         * ele există un teu / RTR / ramificație.
         * Tronsoanele drepte trebuie să se oprească
         * la piesă, chiar dacă axele sunt coliniare.
         */
        if (this.hasBranchBarrier(first, second, branchBarriers)) {
            return false;
        }
        const direction = this.unitDirection(first.start, first.end);
        if (!direction) {
            return false;
        }
        const offset = Math.min(this.distancePointToLine(second.start, first.start, direction), this.distancePointToLine(second.end, first.start, direction));
        if (offset >
            OFFSET_TOLERANCE_MM) {
            return false;
        }
        const gap = this.segmentGap(first, second);
        return (gap <=
            GAP_TOLERANCE_MM);
    }
    createRun(segments, index) {
        const reference = segments[0];
        if (!reference) {
            throw new Error("Cannot create duct run from empty segment list.");
        }
        const direction = this.unitDirection(reference.start, reference.end);
        if (!direction) {
            throw new Error(`Invalid centerline ${reference.id}.`);
        }
        const origin = reference.start;
        const projected = [];
        for (const segment of segments) {
            for (const point of [
                segment.start,
                segment.end,
            ]) {
                projected.push({
                    point,
                    value: (point.x -
                        origin.x) *
                        direction.x +
                        (point.y -
                            origin.y) *
                            direction.y,
                });
            }
        }
        projected.sort((first, second) => first.value -
            second.value);
        const first = projected[0];
        const last = projected[projected.length -
            1];
        if (!first ||
            !last) {
            throw new Error("Invalid projected duct run.");
        }
        const lengthMm = Math.max(0, last.value -
            first.value);
        const geometryWidthMm = this.median(segments.map((segment) => segment.widthMm));
        return {
            id: `RUN-${String(index + 1).padStart(4, "0")}`,
            centerlineIds: segments.map((segment) => segment.id),
            start: first.point,
            end: last.point,
            lengthMm,
            angleDeg: this.angle(first.point, last.point),
            geometryWidthMm,
            systemId: reference.systemId,
        };
    }
    compatibleWidths(firstWidthMm, secondWidthMm) {
        const referenceWidthMm = Math.max(firstWidthMm, secondWidthMm);
        const toleranceMm = Math.max(MIN_WIDTH_TOLERANCE_MM, referenceWidthMm *
            WIDTH_TOLERANCE_RATIO);
        return (Math.abs(firstWidthMm -
            secondWidthMm) <=
            toleranceMm);
    }
    hasBranchBarrier(first, second, branchBarriers) {
        return branchBarriers.has(this.branchBarrierKey(first.systemId, first.id, second.id));
    }
    createBranchBarriers(junctions) {
        const result = new Set();
        for (const junction of junctions) {
            if (junction.arms.length <
                MIN_BRANCH_ARMS) {
                continue;
            }
            for (let firstIndex = 0; firstIndex <
                junction.arms.length; firstIndex++) {
                const firstArm = junction.arms[firstIndex];
                if (!firstArm) {
                    continue;
                }
                for (let secondIndex = firstIndex + 1; secondIndex <
                    junction.arms.length; secondIndex++) {
                    const secondArm = junction.arms[secondIndex];
                    if (!secondArm) {
                        continue;
                    }
                    result.add(this.branchBarrierKey(junction.systemId, firstArm.centerlineId, secondArm.centerlineId));
                }
            }
        }
        return result;
    }
    branchBarrierKey(systemId, firstCenterlineId, secondCenterlineId) {
        const orderedIds = [
            firstCenterlineId,
            secondCenterlineId,
        ].sort();
        return (`${systemId}:` +
            orderedIds.join("|"));
    }
    segmentGap(first, second) {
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
        const secondStart = project(second.start);
        const secondEnd = project(second.end);
        const secondMin = Math.min(secondStart, secondEnd);
        const secondMax = Math.max(secondStart, secondEnd);
        if (secondMax >=
            0 &&
            secondMin <=
                firstLength) {
            return 0;
        }
        if (secondMin >
            firstLength) {
            return (secondMin -
                firstLength);
        }
        return Math.abs(secondMax);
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
    median(values) {
        const sorted = [...values].sort((a, b) => a - b);
        const middle = Math.floor(sorted.length /
            2);
        if (sorted.length %
            2 ===
            0) {
            return ((sorted[middle - 1] ??
                0) +
                (sorted[middle] ??
                    0)) /
                2;
        }
        return (sorted[middle] ??
            0);
    }
}
//# sourceMappingURL=duct-straight-run-builder.js.map