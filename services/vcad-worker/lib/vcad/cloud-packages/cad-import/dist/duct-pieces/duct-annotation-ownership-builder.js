const DEFAULT_MAX_LATERAL_DISTANCE_MM = 1400;
const DEFAULT_MAX_DISTANCE_MM = 2400;
const DEFAULT_ZONE_EXTENSION_MM = 700;
const DEFAULT_BACKWARD_ALLOWANCE_MM = 200;
const DEFAULT_MAX_OWNERS_PER_ANNOTATION = 4;
const DEFAULT_MAX_SECONDARY_SCORE_DELTA = 650;
const DEFAULT_MIN_SECONDARY_CONFIDENCE = 0.42;
const MIN_ANNOTATION_CONFIDENCE = 0.5;
export class DuctAnnotationOwnershipBuilder {
    maxLateralDistanceMm;
    maxDistanceMm;
    zoneExtensionMm;
    backwardAllowanceMm;
    maxOwnersPerAnnotation;
    maxSecondaryScoreDelta;
    minSecondaryConfidence;
    constructor(options = {}) {
        this.maxLateralDistanceMm =
            options.maxLateralDistanceMm ??
                DEFAULT_MAX_LATERAL_DISTANCE_MM;
        this.maxDistanceMm =
            options.maxDistanceMm ??
                DEFAULT_MAX_DISTANCE_MM;
        this.zoneExtensionMm =
            options.zoneExtensionMm ??
                DEFAULT_ZONE_EXTENSION_MM;
        this.backwardAllowanceMm =
            options.backwardAllowanceMm ??
                DEFAULT_BACKWARD_ALLOWANCE_MM;
        this.maxOwnersPerAnnotation =
            options.maxOwnersPerAnnotation ??
                DEFAULT_MAX_OWNERS_PER_ANNOTATION;
        this.maxSecondaryScoreDelta =
            options.maxSecondaryScoreDelta ??
                DEFAULT_MAX_SECONDARY_SCORE_DELTA;
        this.minSecondaryConfidence =
            options.minSecondaryConfidence ??
                DEFAULT_MIN_SECONDARY_CONFIDENCE;
    }
    build(annotations, zones, centerlines) {
        const centerlineById = new Map(centerlines.map((centerline) => [
            centerline.id,
            centerline,
        ]));
        const zoneCenterlines = new Map();
        for (const zone of zones) {
            const members = [];
            for (const centerlineId of zone.centerlineIds) {
                const centerline = centerlineById.get(centerlineId);
                if (centerline) {
                    members.push(centerline);
                }
            }
            zoneCenterlines.set(zone.id, members);
        }
        const ownerships = [];
        const unassignedAnnotationIds = [];
        let assignedAnnotations = 0;
        for (const annotation of annotations) {
            if (!this.isUsableAnnotation(annotation)) {
                unassignedAnnotationIds.push(annotation.id);
                continue;
            }
            /*
             * Best candidate PER ZONE.
             *
             * This prevents zones with fragmented centerlines
             * from receiving an artificial advantage.
             */
            const zoneCandidates = [];
            for (const zone of zones) {
                const members = zoneCenterlines.get(zone.id) ?? [];
                let bestForZone;
                for (const centerline of members) {
                    const candidate = this.evaluateCandidate(annotation, zone, centerline);
                    if (!candidate) {
                        continue;
                    }
                    if (!bestForZone ||
                        candidate.score <
                            bestForZone.score) {
                        bestForZone =
                            candidate;
                    }
                }
                if (bestForZone) {
                    zoneCandidates.push(bestForZone);
                }
            }
            zoneCandidates.sort((first, second) => first.score -
                second.score);
            const best = zoneCandidates[0];
            if (!best) {
                unassignedAnnotationIds.push(annotation.id);
                continue;
            }
            const selected = this.selectOwners(zoneCandidates);
            if (selected.length ===
                0) {
                unassignedAnnotationIds.push(annotation.id);
                continue;
            }
            assignedAnnotations +=
                1;
            for (let index = 0; index <
                selected.length; index += 1) {
                const candidate = selected[index];
                if (!candidate) {
                    continue;
                }
                const next = zoneCandidates.find((item, itemIndex) => itemIndex > index &&
                    item.zone.id !==
                        candidate.zone.id);
                const separationConfidence = next
                    ? this.scoreSeparationConfidence(candidate.score, next.score)
                    : 1;
                const lateralConfidence = 1 -
                    Math.min(1, candidate.lateralDistanceMm /
                        this.maxLateralDistanceMm);
                const distanceConfidence = 1 -
                    Math.min(1, candidate.distanceMm /
                        this.maxDistanceMm);
                const directionConfidence = this.directionConfidence(candidate.longitudinalDistanceMm, candidate.zone.lengthMm);
                const rankPenalty = index === 0
                    ? 0
                    : Math.min(0.18, index *
                        0.05);
                const confidence = Number(Math.max(0, Math.min(0.99, candidate.annotation.confidence *
                    0.34 +
                    lateralConfidence *
                        0.24 +
                    distanceConfidence *
                        0.14 +
                    directionConfidence *
                        0.16 +
                    separationConfidence *
                        0.12 -
                    rankPenalty)).toFixed(3));
                if (index > 0 &&
                    confidence <
                        this.minSecondaryConfidence) {
                    continue;
                }
                ownerships.push({
                    annotationId: candidate.annotation.id,
                    ownerZoneId: candidate.zone.id,
                    ownerCenterlineId: candidate.centerline.id,
                    systemId: candidate.zone.systemId,
                    distanceMm: candidate.distanceMm,
                    lateralDistanceMm: candidate.lateralDistanceMm,
                    longitudinalDistanceMm: candidate.longitudinalDistanceMm,
                    confidence,
                });
            }
        }
        return {
            ownerships,
            unassignedAnnotationIds,
            assigned: assignedAnnotations,
            unassigned: unassignedAnnotationIds.length,
        };
    }
    selectOwners(candidates) {
        const best = candidates[0];
        if (!best) {
            return [];
        }
        const selected = [
            best,
        ];
        const bestCenterlineIds = new Set(best.zone.centerlineIds);
        for (let index = 1; index <
            candidates.length; index += 1) {
            if (selected.length >=
                this.maxOwnersPerAnnotation) {
                break;
            }
            const candidate = candidates[index];
            if (!candidate) {
                continue;
            }
            if (candidate.score -
                best.score >
                this.maxSecondaryScoreDelta) {
                break;
            }
            /*
             * Secondary ownership is allowed only on the same
             * physical/topological duct corridor.
             *
             * This prevents one dimension text from jumping to
             * another nearby reduction zone in the same system.
             */
            const sharesCenterline = candidate.zone.centerlineIds.some((centerlineId) => bestCenterlineIds.has(centerlineId));
            if (!sharesCenterline) {
                continue;
            }
            selected.push(candidate);
        }
        return selected;
    }
    isUsableAnnotation(annotation) {
        if (!Number.isFinite(annotation.widthMm) ||
            !Number.isFinite(annotation.heightMm)) {
            return false;
        }
        if (annotation.widthMm <=
            0 ||
            annotation.heightMm <=
                0) {
            return false;
        }
        if (annotation.confidence <
            MIN_ANNOTATION_CONFIDENCE) {
            return false;
        }
        return true;
    }
    evaluateCandidate(annotation, zone, centerline) {
        if (centerline.systemId !==
            zone.systemId) {
            return undefined;
        }
        const projection = this.projectPointToSegment(annotation.position, centerline.start, centerline.end);
        if (!projection) {
            return undefined;
        }
        /*
         * Corridor width is derived from the actual CAD duct width,
         * not from the annotation dimensions.
         *
         * The global option remains an absolute safety ceiling.
         */
        const corridorLateralLimitMm = Math.min(this.maxLateralDistanceMm, Math.max(700, centerline.widthMm *
            1.35));
        if (projection.lateralDistanceMm >
            corridorLateralLimitMm) {
            return undefined;
        }
        if (projection.distanceMm >
            this.maxDistanceMm) {
            return undefined;
        }
        const longitudinalPosition = this.projectAlongZoneAxis(annotation.position, zone.start, zone.axis);
        if (longitudinalPosition <
            -this.backwardAllowanceMm) {
            return undefined;
        }
        if (longitudinalPosition >
            zone.lengthMm +
                this.zoneExtensionMm) {
            return undefined;
        }
        const beyondZoneMm = Math.max(0, longitudinalPosition -
            zone.lengthMm);
        const behindShapeMm = Math.max(0, -longitudinalPosition);
        /*
         * Geometry is NOT treated as nominal A×B truth.
         * It is only a weak ranking signal to avoid obvious
         * cross-corridor ownership when two zones are otherwise close.
         */
        const geometryDifferenceMm = Math.min(Math.abs(centerline.widthMm -
            annotation.widthMm), Math.abs(centerline.widthMm -
            annotation.heightMm));
        const geometryPenalty = Math.min(geometryDifferenceMm, 600) *
            0.22;
        const score = projection.lateralDistanceMm *
            3.0 +
            projection.distanceMm *
                0.35 +
            projection.endpointOverflowMm *
                1.4 +
            beyondZoneMm *
                2.4 +
            behindShapeMm *
                4.5 +
            geometryPenalty -
            annotation.confidence *
                500;
        return {
            annotation,
            zone,
            centerline,
            distanceMm: projection.distanceMm,
            lateralDistanceMm: projection.lateralDistanceMm,
            longitudinalDistanceMm: longitudinalPosition,
            endpointOverflowMm: projection.endpointOverflowMm,
            geometryDifferenceMm,
            score,
        };
    }
    projectPointToSegment(point, start, end) {
        const dx = end.x -
            start.x;
        const dy = end.y -
            start.y;
        const lengthSquared = dx * dx +
            dy * dy;
        if (lengthSquared <
            0.001) {
            return undefined;
        }
        const segmentLength = Math.sqrt(lengthSquared);
        const tRaw = ((point.x -
            start.x) *
            dx +
            (point.y -
                start.y) *
                dy) /
            lengthSquared;
        const tClamped = Math.max(0, Math.min(1, tRaw));
        const projectedSegment = {
            x: start.x +
                dx *
                    tClamped,
            y: start.y +
                dy *
                    tClamped,
        };
        const projectedInfiniteLine = {
            x: start.x +
                dx *
                    tRaw,
            y: start.y +
                dy *
                    tRaw,
        };
        const distanceMm = Math.hypot(point.x -
            projectedSegment.x, point.y -
            projectedSegment.y);
        const lateralDistanceMm = Math.hypot(point.x -
            projectedInfiniteLine.x, point.y -
            projectedInfiniteLine.y);
        let endpointOverflowMm = 0;
        if (tRaw <
            0) {
            endpointOverflowMm =
                -tRaw *
                    segmentLength;
        }
        else if (tRaw >
            1) {
            endpointOverflowMm =
                (tRaw -
                    1) *
                    segmentLength;
        }
        return {
            distanceMm,
            lateralDistanceMm,
            endpointOverflowMm,
        };
    }
    projectAlongZoneAxis(point, zoneStart, axis) {
        const vector = {
            x: point.x -
                zoneStart.x,
            y: point.y -
                zoneStart.y,
        };
        return (vector.x *
            axis.x +
            vector.y *
                axis.y);
    }
    directionConfidence(longitudinalDistanceMm, zoneLengthMm) {
        if (longitudinalDistanceMm <
            0) {
            return Math.max(0, 1 +
                longitudinalDistanceMm /
                    Math.max(this.backwardAllowanceMm, 1));
        }
        if (longitudinalDistanceMm <=
            zoneLengthMm) {
            return 1;
        }
        const overflow = longitudinalDistanceMm -
            zoneLengthMm;
        return Math.max(0, 1 -
            overflow /
                Math.max(this.zoneExtensionMm, 1));
    }
    scoreSeparationConfidence(bestScore, secondScore) {
        const difference = secondScore -
            bestScore;
        if (difference <=
            0) {
            return 0;
        }
        return Math.min(1, difference /
            600);
    }
}
//# sourceMappingURL=duct-annotation-ownership-builder.js.map