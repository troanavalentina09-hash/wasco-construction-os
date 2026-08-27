/*
 * Zonele sunt topologice.
 *
 * Nu folosim dimensiunile nominale pentru a decide
 * dacă putem continua printr-un tronson.
 */
const DEFAULT_ENDPOINT_SNAP_MM = 125;
const DEFAULT_MAX_ANGLE_DIFFERENCE_DEG = 8;
const DEFAULT_MAX_ZONE_LENGTH_MM = 12000;
const DEFAULT_REDUCTION_STOP_DISTANCE_MM = 200;
const MIN_FORWARD_DOT = 0.10;
const DIRECTION_CLUSTER_TOLERANCE_DEG = 12;
export class DuctSectionZoneBuilder {
    endpointSnapMm;
    maxAngleDifferenceDeg;
    maxZoneLengthMm;
    reductionStopDistanceMm;
    constructor(options = {}) {
        this.endpointSnapMm =
            options.endpointSnapMm ??
                DEFAULT_ENDPOINT_SNAP_MM;
        this.maxAngleDifferenceDeg =
            options.maxAngleDifferenceDeg ??
                DEFAULT_MAX_ANGLE_DIFFERENCE_DEG;
        this.maxZoneLengthMm =
            options.maxZoneLengthMm ??
                DEFAULT_MAX_ZONE_LENGTH_MM;
        this.reductionStopDistanceMm =
            options.reductionStopDistanceMm ??
                DEFAULT_REDUCTION_STOP_DISTANCE_MM;
    }
    build(shape, centerlines, reductionShapes) {
        const centerlineById = new Map(centerlines.map((centerline) => [
            centerline.id,
            centerline,
        ]));
        const firstCenterline = centerlineById.get(shape.firstCenterlineId);
        const secondCenterline = centerlineById.get(shape.secondCenterlineId);
        if (!firstCenterline ||
            !secondCenterline) {
            throw new Error(`Cannot build section zone for ${shape.id}: missing centerline`);
        }
        return {
            first: this.buildZone(shape, "first", firstCenterline, shape.firstSectionCenter, shape.secondSectionCenter, centerlines, reductionShapes),
            second: this.buildZone(shape, "second", secondCenterline, shape.secondSectionCenter, shape.firstSectionCenter, centerlines, reductionShapes),
        };
    }
    buildZone(shape, port, startCenterline, sectionCenter, oppositeSectionCenter, centerlines, reductionShapes) {
        const outward = this.outwardDirection(sectionCenter, oppositeSectionCenter);
        const outwardEndpoint = this.selectOutwardEndpoint(startCenterline, sectionCenter, outward);
        const initialAxis = this.orientAxisOutward(startCenterline, outward);
        /*
         * IMPORTANT:
         * Nu contabilizăm întreaga lungime a centerline-ului de start.
         * Zona începe în sectionCenter și merge doar spre exterior.
         *
         * Vechea implementare adăuga startCenterline.lengthMm complet,
         * ceea ce putea epuiza prematur maxZoneLengthMm.
         */
        const initialLength = this.distance(sectionCenter, outwardEndpoint);
        const state = {
            centerlineIds: [
                startCenterline.id,
            ],
            currentCenterline: startCenterline,
            currentPoint: outwardEndpoint,
            initialAxis,
            axis: initialAxis,
            lengthMm: initialLength,
            stoppedBy: "end",
        };
        const visited = new Set([
            startCenterline.id,
        ]);
        while (state.lengthMm <
            this.maxZoneLengthMm) {
            /*
             * Stop la altă reducție DOAR dacă acea reducție
             * este topologic legată de tronsonul curent.
             *
             * Nu mai oprim zona doar fiindcă există un shape
             * geometric oarecare în apropiere. După relaxarea
             * validatorului avem mai mulți candidați, iar vechiul
             * comportament fragmenta artificial zonele.
             */
            if (this.isAtTopologicallyRelatedReduction(state.currentPoint, state.currentCenterline.id, shape.id, reductionShapes)) {
                state.stoppedBy =
                    "reduction";
                break;
            }
            const connected = this.findConnectedCandidates(state, centerlines, visited);
            if (connected.length ===
                0) {
                state.stoppedBy =
                    "end";
                break;
            }
            const forward = connected.filter((candidate) => candidate.forwardDot >
                MIN_FORWARD_DOT);
            const aligned = forward.filter((candidate) => candidate.angleDifferenceDeg <=
                this.maxAngleDifferenceDeg);
            if (aligned.length ===
                0) {
                state.stoppedBy =
                    "turn";
                break;
            }
            /*
             * Mai multe entități CAD pot reprezenta aceeași
             * continuare geometrică. Nu le tratăm automat
             * drept branch.
             *
             * Branch real = există cel puțin o a doua direcție
             * topologic distinctă la același nod.
             */
            if (this.hasTrueBranch(connected, aligned)) {
                state.stoppedBy =
                    "branch";
                break;
            }
            const nextCandidate = this.selectBestContinuation(aligned);
            if (!nextCandidate) {
                state.stoppedBy =
                    "end";
                break;
            }
            const next = nextCandidate.centerline;
            const nextLength = state.lengthMm +
                next.lengthMm;
            if (nextLength >
                this.maxZoneLengthMm) {
                state.stoppedBy =
                    "max-length";
                break;
            }
            visited.add(next.id);
            state.centerlineIds.push(next.id);
            state.lengthMm =
                nextLength;
            state.currentPoint =
                this.endpointAwayFromPoint(next, state.currentPoint);
            state.currentCenterline =
                next;
            state.axis =
                nextCandidate.axis;
        }
        if (state.lengthMm >=
            this.maxZoneLengthMm &&
            state.stoppedBy ===
                "end") {
            state.stoppedBy =
                "max-length";
        }
        return {
            id: `SECTION-ZONE:${shape.id}:${port}`,
            systemId: shape.systemId,
            sourceShapeId: shape.id,
            port,
            centerlineIds: [
                ...state.centerlineIds,
            ],
            start: sectionCenter,
            end: state.currentPoint,
            axis: state.initialAxis,
            lengthMm: state.lengthMm,
            geometryWidthMm: port === "first"
                ? shape.firstGeometryWidthMm
                : shape.secondGeometryWidthMm,
            stoppedBy: state.stoppedBy,
        };
    }
    findConnectedCandidates(state, centerlines, visited) {
        const result = [];
        for (const candidate of centerlines) {
            if (visited.has(candidate.id)) {
                continue;
            }
            if (candidate.systemId !==
                state.currentCenterline.systemId) {
                continue;
            }
            const startDistance = this.distance(state.currentPoint, candidate.start);
            const endDistance = this.distance(state.currentPoint, candidate.end);
            const endpointDistanceMm = Math.min(startDistance, endDistance);
            if (endpointDistanceMm >
                this.endpointSnapMm) {
                continue;
            }
            const candidateAxis = this.directionAwayFromPoint(candidate, state.currentPoint);
            const forwardDot = candidateAxis.x *
                state.axis.x +
                candidateAxis.y *
                    state.axis.y;
            const angleDifferenceDeg = this.angleDifferenceDeg(state.axis, candidateAxis);
            result.push({
                centerline: candidate,
                axis: candidateAxis,
                endpointDistanceMm,
                angleDifferenceDeg,
                forwardDot,
            });
        }
        return result;
    }
    selectBestContinuation(candidates) {
        return [
            ...candidates,
        ].sort((first, second) => {
            /*
             * 1. direcția cea mai apropiată de axa curentă
             * 2. endpoint-ul cel mai apropiat
             * 3. continuitate geometrică drept tie-breaker slab
             */
            const angleDifference = first.angleDifferenceDeg -
                second.angleDifferenceDeg;
            if (Math.abs(angleDifference) >
                0.001) {
                return angleDifference;
            }
            const endpointDifference = first.endpointDistanceMm -
                second.endpointDistanceMm;
            if (Math.abs(endpointDifference) >
                0.001) {
                return endpointDifference;
            }
            return (second.forwardDot -
                first.forwardDot);
        })[0];
    }
    hasTrueBranch(connected, aligned) {
        if (connected.length <=
            1) {
            return false;
        }
        const best = this.selectBestContinuation(aligned);
        if (!best) {
            return false;
        }
        for (const candidate of connected) {
            if (candidate.centerline.id ===
                best.centerline.id) {
                continue;
            }
            /*
             * O entitate aproape coliniară cu best este
             * tratată ca duplicat / fragment CAD, nu branch.
             */
            const betweenDirections = this.angleDifferenceDeg(best.axis, candidate.axis);
            if (betweenDirections <=
                DIRECTION_CLUSTER_TOLERANCE_DEG) {
                continue;
            }
            /*
             * Candidate complet în spate față de axa zonei
             * reprezintă cel mai probabil tronsonul din care
             * tocmai am venit, nu o ramificație nouă.
             */
            if (candidate.forwardDot <
                -0.25) {
                continue;
            }
            return true;
        }
        return false;
    }
    isAtTopologicallyRelatedReduction(point, currentCenterlineId, currentShapeId, reductionShapes) {
        for (const shape of reductionShapes) {
            if (shape.id ===
                currentShapeId) {
                continue;
            }
            const firstRelated = shape.firstCenterlineId ===
                currentCenterlineId;
            const secondRelated = shape.secondCenterlineId ===
                currentCenterlineId;
            if (firstRelated &&
                this.distance(point, shape.firstSectionCenter) <=
                    this.reductionStopDistanceMm) {
                return true;
            }
            if (secondRelated &&
                this.distance(point, shape.secondSectionCenter) <=
                    this.reductionStopDistanceMm) {
                return true;
            }
        }
        return false;
    }
    outwardDirection(sectionCenter, oppositeSectionCenter) {
        const dx = sectionCenter.x -
            oppositeSectionCenter.x;
        const dy = sectionCenter.y -
            oppositeSectionCenter.y;
        const length = Math.hypot(dx, dy);
        if (length <
            0.001) {
            return {
                x: 1,
                y: 0,
            };
        }
        return {
            x: dx /
                length,
            y: dy /
                length,
        };
    }
    selectOutwardEndpoint(centerline, sectionCenter, outward) {
        const startVector = {
            x: centerline.start.x -
                sectionCenter.x,
            y: centerline.start.y -
                sectionCenter.y,
        };
        const endVector = {
            x: centerline.end.x -
                sectionCenter.x,
            y: centerline.end.y -
                sectionCenter.y,
        };
        const startDot = startVector.x *
            outward.x +
            startVector.y *
                outward.y;
        const endDot = endVector.x *
            outward.x +
            endVector.y *
                outward.y;
        return (endDot >=
            startDot
            ? centerline.end
            : centerline.start);
    }
    orientAxisOutward(centerline, outward) {
        const direction = this.unitDirection(centerline.start, centerline.end);
        const dot = direction.x *
            outward.x +
            direction.y *
                outward.y;
        if (dot >=
            0) {
            return direction;
        }
        return {
            x: -direction.x,
            y: -direction.y,
        };
    }
    directionAwayFromPoint(centerline, point) {
        const startDistance = this.distance(point, centerline.start);
        const endDistance = this.distance(point, centerline.end);
        if (startDistance <=
            endDistance) {
            return this.unitDirection(centerline.start, centerline.end);
        }
        return this.unitDirection(centerline.end, centerline.start);
    }
    endpointAwayFromPoint(centerline, point) {
        const startDistance = this.distance(point, centerline.start);
        const endDistance = this.distance(point, centerline.end);
        return (startDistance <=
            endDistance
            ? centerline.end
            : centerline.start);
    }
    angleDifferenceDeg(first, second) {
        const dot = Math.max(-1, Math.min(1, first.x *
            second.x +
            first.y *
                second.y));
        return (Math.acos(dot) *
            180 /
            Math.PI);
    }
    unitDirection(start, end) {
        const dx = end.x -
            start.x;
        const dy = end.y -
            start.y;
        const length = Math.hypot(dx, dy);
        if (length <
            0.001) {
            return {
                x: 1,
                y: 0,
            };
        }
        return {
            x: dx /
                length,
            y: dy /
                length,
        };
    }
    distance(first, second) {
        return Math.hypot(first.x -
            second.x, first.y -
            second.y);
    }
}
//# sourceMappingURL=duct-section-zone-builder.js.map