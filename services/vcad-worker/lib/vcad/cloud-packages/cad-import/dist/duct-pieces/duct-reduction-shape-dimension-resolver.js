import { DuctSectionZoneBuilder, } from "./duct-section-zone-builder.js";
import { DuctAnnotationOwnershipBuilder, } from "./duct-annotation-ownership-builder.js";
import { DuctReductionSectionResolver, } from "./duct-reduction-section-resolver.js";
const MIN_ASSIGNMENT_CONFIDENCE = 0.55;
const MIN_RUN_CONFIDENCE = 0.65;
const MAX_RUN_GEOMETRY_DIFF_MM = 125;
const MAX_NEIGHBOR_ANGLE_DIFF_DEG = 5;
const MAX_NEIGHBOR_DISTANCE_MM = 10000;
const MAX_NEIGHBOR_LATERAL_OFFSET_MM = 400;
/*
 * Neighbor assignment may travel only until the next
 * detected reduction on the same duct corridor.
 */
const POSITION_DEDUPLICATION_MM = 150;
export class DuctReductionShapeDimensionResolver {
    resolve(shapes, centerlines, assignments, resolvedRuns, annotations) {
        const centerlineById = new Map(centerlines.map((centerline) => [
            centerline.id,
            centerline,
        ]));
        const assignmentByCenterlineId = this.buildAssignmentIndex(assignments);
        const runByCenterlineId = this.buildRunIndex(resolvedRuns);
        const geometryProfiles = this.buildGeometryProfiles(assignments);
        const annotationInputs = annotations.map((annotation) => ({
            id: annotation.id,
            layer: annotation.layer,
            position: {
                x: annotation.x,
                y: annotation.y,
                z: annotation.z,
            },
            widthMm: annotation.widthMm,
            heightMm: annotation.heightMm,
            confidence: annotation.confidence,
            rawText: annotation.rawText,
        }));
        const zoneBuilder = new DuctSectionZoneBuilder();
        const zonesByShapeId = new Map();
        const allZones = [];
        for (const shape of shapes) {
            const zones = zoneBuilder.build(shape, centerlines, shapes);
            zonesByShapeId.set(shape.id, zones);
            allZones.push(zones.first, zones.second);
        }
        const ownershipResult = new DuctAnnotationOwnershipBuilder().build(annotationInputs, allZones, centerlines);
        const ownershipsByZoneId = this.buildOwnershipIndex(ownershipResult.ownerships);
        const zoneSectionResolver = new DuctReductionSectionResolver();
        const annotationById = new Map(annotationInputs.map((annotation) => [
            annotation.id,
            annotation,
        ]));
        const debugRecords = [];
        const resolved = [];
        let unresolvedFirst = 0;
        let unresolvedSecond = 0;
        let rejectedSameSection = 0;
        let resolvedFromAssignments = 0;
        let resolvedFromZoneAnnotations = 0;
        let resolvedFromNeighborAssignments = 0;
        let resolvedFromRuns = 0;
        for (const shape of shapes) {
            const firstCenterline = centerlineById.get(shape.firstCenterlineId);
            const secondCenterline = centerlineById.get(shape.secondCenterlineId);
            const zones = zonesByShapeId.get(shape.id);
            if (!firstCenterline ||
                !secondCenterline ||
                !zones) {
                if (!firstCenterline) {
                    unresolvedFirst += 1;
                }
                if (!secondCenterline) {
                    unresolvedSecond += 1;
                }
                debugRecords.push({
                    shapeId: shape.id,
                    systemId: shape.systemId,
                    position: shape.position,
                    geometryLengthMm: shape.geometryLengthMm,
                    axisOffsetMm: shape.axisOffsetMm,
                    geometryWidths: {
                        first: shape.firstGeometryWidthMm,
                        second: shape.secondGeometryWidthMm,
                    },
                    first: {
                        centerlineId: shape.firstCenterlineId,
                        zoneId: zones?.first.id ??
                            `SECTION-ZONE:${shape.id}:first`,
                    },
                    second: {
                        centerlineId: shape.secondCenterlineId,
                        zoneId: zones?.second.id ??
                            `SECTION-ZONE:${shape.id}:second`,
                    },
                    status: !firstCenterline &&
                        !secondCenterline
                        ? "unresolved-both"
                        : !firstCenterline
                            ? "unresolved-first"
                            : "unresolved-second",
                    confidence: shape.confidence,
                    sourceEntityIds: [
                        ...shape.sourceEntityIds,
                    ],
                });
                continue;
            }
            let firstSection = this.resolveSection(firstCenterline, zones.first, shape.firstSectionCenter, shape.secondSectionCenter, centerlines, assignmentByCenterlineId, runByCenterlineId, ownershipsByZoneId, annotationInputs, zoneSectionResolver, shape, shapes);
            let secondSection = this.resolveSection(secondCenterline, zones.second, shape.secondSectionCenter, shape.firstSectionCenter, centerlines, assignmentByCenterlineId, runByCenterlineId, ownershipsByZoneId, annotationInputs, zoneSectionResolver, shape, shapes, firstSection?.source ===
                "resolved-run"
                ? firstSection.sourceId
                : undefined);
            /*
             * FIX 3.6.15 - validated reduction geometry owns the port width.
             *
             * Section annotations are allowed to provide the height, but an
             * annotation propagated across a validated taper must not erase the
             * taper by assigning the same nominal width to both ports. Recover a
             * missing/conflicting port only from an observed same-system A×B
             * profile; never recover when both ports lack real section evidence.
             */
            if (Math.abs(shape.firstGeometryWidthMm - shape.secondGeometryWidthMm) >= 50 &&
                (firstSection || secondSection)) {
                firstSection = this.reconcileGeometryPort(firstSection, shape.firstGeometryWidthMm, shape.systemId, geometryProfiles);
                secondSection = this.reconcileGeometryPort(secondSection, shape.secondGeometryWidthMm, shape.systemId, geometryProfiles);
            }
            if (!firstSection) {
                unresolvedFirst += 1;
            }
            if (!secondSection) {
                unresolvedSecond += 1;
            }
            if (!firstSection ||
                !secondSection) {
                debugRecords.push({
                    shapeId: shape.id,
                    systemId: shape.systemId,
                    position: shape.position,
                    geometryLengthMm: shape.geometryLengthMm,
                    axisOffsetMm: shape.axisOffsetMm,
                    geometryWidths: {
                        first: shape.firstGeometryWidthMm,
                        second: shape.secondGeometryWidthMm,
                    },
                    first: this.toDebugPort(shape.firstCenterlineId, zones.first.id, firstSection, annotationById),
                    second: this.toDebugPort(shape.secondCenterlineId, zones.second.id, secondSection, annotationById),
                    status: !firstSection &&
                        !secondSection
                        ? "unresolved-both"
                        : !firstSection
                            ? "unresolved-first"
                            : "unresolved-second",
                    confidence: shape.confidence,
                    sourceEntityIds: [
                        ...shape.sourceEntityIds,
                    ],
                });
                continue;
            }
            for (const section of [
                firstSection,
                secondSection,
            ]) {
                switch (section.source) {
                    case "assignment":
                    case "zone-assignment":
                        resolvedFromAssignments += 1;
                        break;
                    case "zone-annotation":
                        resolvedFromZoneAnnotations += 1;
                        break;
                    case "neighbor-assignment":
                        resolvedFromNeighborAssignments += 1;
                        break;
                    case "resolved-run":
                        resolvedFromRuns += 1;
                        break;
                }
            }
            if (firstSection.source ===
                "resolved-run" &&
                secondSection.source ===
                    "resolved-run" &&
                firstSection.sourceId ===
                    secondSection.sourceId) {
                rejectedSameSection += 1;
                debugRecords.push({
                    shapeId: shape.id,
                    systemId: shape.systemId,
                    position: shape.position,
                    geometryLengthMm: shape.geometryLengthMm,
                    axisOffsetMm: shape.axisOffsetMm,
                    geometryWidths: {
                        first: shape.firstGeometryWidthMm,
                        second: shape.secondGeometryWidthMm,
                    },
                    first: this.toDebugPort(shape.firstCenterlineId, zones.first.id, firstSection, annotationById),
                    second: this.toDebugPort(shape.secondCenterlineId, zones.second.id, secondSection, annotationById),
                    status: "same-section",
                    confidence: shape.confidence,
                    sourceEntityIds: [
                        ...shape.sourceEntityIds,
                    ],
                });
                continue;
            }
            if (firstSection.widthMm ===
                secondSection.widthMm &&
                firstSection.heightMm ===
                    secondSection.heightMm) {
                rejectedSameSection += 1;
                debugRecords.push({
                    shapeId: shape.id,
                    systemId: shape.systemId,
                    position: shape.position,
                    geometryLengthMm: shape.geometryLengthMm,
                    axisOffsetMm: shape.axisOffsetMm,
                    geometryWidths: {
                        first: shape.firstGeometryWidthMm,
                        second: shape.secondGeometryWidthMm,
                    },
                    first: this.toDebugPort(shape.firstCenterlineId, zones.first.id, firstSection, annotationById),
                    second: this.toDebugPort(shape.secondCenterlineId, zones.second.id, secondSection, annotationById),
                    status: "same-section",
                    confidence: shape.confidence,
                    sourceEntityIds: [
                        ...shape.sourceEntityIds,
                    ],
                });
                continue;
            }
            const confidence = Number((shape.confidence * 0.5 +
                firstSection.confidence * 0.25 +
                secondSection.confidence * 0.25).toFixed(3));
            resolved.push({
                shape,
                firstSection,
                secondSection,
                confidence,
            });
            debugRecords.push({
                shapeId: shape.id,
                systemId: shape.systemId,
                position: shape.position,
                geometryLengthMm: shape.geometryLengthMm,
                axisOffsetMm: shape.axisOffsetMm,
                geometryWidths: {
                    first: shape.firstGeometryWidthMm,
                    second: shape.secondGeometryWidthMm,
                },
                first: this.toDebugPort(shape.firstCenterlineId, zones.first.id, firstSection, annotationById),
                second: this.toDebugPort(shape.secondCenterlineId, zones.second.id, secondSection, annotationById),
                status: "accepted",
                confidence,
                sourceEntityIds: [
                    ...shape.sourceEntityIds,
                ],
            });
        }
        const deduplicated = this.deduplicate(resolved);
        const pieces = deduplicated.map((candidate, index) => this.createPiece(candidate, index + 1));
        return {
            pieces,
            debugRecords: debugRecords.sort((first, second) => first.systemId.localeCompare(second.systemId) ||
                first.position.x -
                    second.position.x ||
                first.position.y -
                    second.position.y),
            shapeCandidates: shapes.length,
            fullyResolved: resolved.length,
            unresolvedFirst,
            unresolvedSecond,
            rejectedSameSection,
            acceptedPieces: pieces.length,
            resolvedFromAssignments,
            resolvedFromZoneAnnotations,
            resolvedFromNeighborAssignments,
            resolvedFromRuns,
            annotations: annotationInputs.length,
            ownedAnnotations: ownershipResult.assigned,
        };
    }
    buildGeometryProfiles(assignments) {
        const groups = new Map();
        for (const assignment of assignments) {
            if (!assignment || assignment.confidence < 0.6) {
                continue;
            }
            const widthMm = Math.round(assignment.widthMm);
            const heightMm = Math.round(assignment.heightMm);
            if (!Number.isFinite(widthMm) || !Number.isFinite(heightMm) || widthMm < 80 || heightMm < 80) {
                continue;
            }
            const key = `${assignment.systemId}::${widthMm}x${heightMm}`;
            const row = groups.get(key) ?? { systemId: assignment.systemId, widthMm, heightMm, samples: 0, confidence: 0 };
            row.samples += 1;
            row.confidence = Math.max(row.confidence, assignment.confidence);
            groups.set(key, row);
        }
        return [...groups.values()];
    }
    reconcileGeometryPort(section, geometryWidthMm, systemId, profiles) {
        const candidates = profiles
            .filter((profile) => profile.systemId === systemId)
            .map((profile) => ({ profile, diff: Math.abs(profile.widthMm - geometryWidthMm) }))
            .sort((first, second) => first.diff - second.diff || second.profile.samples - first.profile.samples || second.profile.confidence - first.profile.confidence);
        const best = candidates[0];
        if (!best) {
            return section;
        }
        const geometryTolerance = Math.max(125, Math.min(260, geometryWidthMm * 0.18));
        if (best.diff > geometryTolerance) {
            return section;
        }
        const sectionConflict = section
            ? Math.abs(section.widthMm - geometryWidthMm) > Math.max(100, geometryWidthMm * 0.18)
            : true;
        if (!sectionConflict) {
            return section;
        }
        const second = candidates[1];
        if (second && Math.abs(second.diff - best.diff) < 25 && second.profile.heightMm !== best.profile.heightMm && second.profile.samples >= best.profile.samples) {
            return section;
        }
        return {
            widthMm: best.profile.widthMm,
            heightMm: best.profile.heightMm,
            source: section ? "geometry-port-authority" : "geometry-profile-recovery",
            sourceId: section?.sourceId ?? `profile:${best.profile.widthMm}x${best.profile.heightMm}`,
            distanceMm: section?.distanceMm ?? 0,
            geometryDifferenceMm: best.diff,
            confidence: Number(Math.max(0.58, Math.min(0.82, (section?.confidence ?? best.profile.confidence) * 0.9 + best.profile.confidence * 0.1)).toFixed(3)),
        };
    }
    resolveSection(centerline, zone, sectionCenter, oppositeSectionCenter, allCenterlines, assignmentByCenterlineId, runByCenterlineId, ownershipsByZoneId, annotations, zoneSectionResolver, currentShape, allShapes, excludedRunId) {
        /*
         * 1. Assignment direct.
         */
        const directAssignment = assignmentByCenterlineId.get(centerline.id);
        if (directAssignment &&
            directAssignment.confidence >=
                MIN_ASSIGNMENT_CONFIDENCE) {
            return {
                widthMm: directAssignment.widthMm,
                heightMm: directAssignment.heightMm,
                source: "assignment",
                sourceId: directAssignment.annotationId,
                distanceMm: directAssignment.distanceMm,
                geometryDifferenceMm: directAssignment.geometryDifferenceMm,
                confidence: directAssignment.confidence,
            };
        }
        /*
         * 2. Anotație owned de SectionZone.
         */
        const zoneResolved = zoneSectionResolver.resolve(zone, ownershipsByZoneId.get(zone.id) ?? [], annotations);
        if (zoneResolved) {
            return {
                widthMm: zoneResolved.widthMm,
                heightMm: zoneResolved.heightMm,
                source: "zone-annotation",
                sourceId: zoneResolved.annotationId,
                distanceMm: zoneResolved.distanceMm,
                geometryDifferenceMm: Math.abs(centerline.widthMm -
                    zoneResolved.widthMm),
                confidence: zoneResolved.confidence,
            };
        }
        /*
         * 3. Assignment din aceeași SectionZone.
         *
         * SectionZone este deja limitată topologic de branch / turn /
         * reduction / max-length. Așadar putem reutiliza în siguranță
         * un assignment direct de pe alt centerline din aceeași zonă,
         * fără să "sărim" peste o altă reducție.
         */
        const zoneAssignment = this.findZoneAssignment(zone, sectionCenter, allCenterlines, assignmentByCenterlineId);
        if (zoneAssignment) {
            return zoneAssignment;
        }
        /*
         * 4. Assignment vecin direcțional.
         */
        const neighbor = this.findNeighborAssignment(centerline, sectionCenter, oppositeSectionCenter, allCenterlines, assignmentByCenterlineId, currentShape, allShapes);
        if (neighbor) {
            return neighbor;
        }
        /*
         * 5. Run - ultim fallback.
         */
        const run = runByCenterlineId.get(centerline.id);
        if (!run) {
            return undefined;
        }
        if (excludedRunId &&
            run.id ===
                excludedRunId) {
            return undefined;
        }
        /*
         * A run may be used as a fallback only if it does NOT span
         * across a detected reduction.
         *
         * Straight-run construction is geometric and can occasionally
         * group collinear centerlines across a transition. If the same
         * run contains both ports of any detected reduction, its A×B
         * must not be propagated back into a reduction port.
         */
        const runCenterlineIds = new Set(run.centerlineIds);
        const spansDetectedReduction = allShapes.some((shape) => runCenterlineIds.has(shape.firstCenterlineId) &&
            runCenterlineIds.has(shape.secondCenterlineId));
        if (spansDetectedReduction) {
            return undefined;
        }
        const geometryDifferenceMm = Math.abs(run.geometryWidthMm -
            run.widthMm);
        if (run.confidence <
            MIN_RUN_CONFIDENCE ||
            geometryDifferenceMm >
                MAX_RUN_GEOMETRY_DIFF_MM) {
            return undefined;
        }
        return {
            widthMm: run.widthMm,
            heightMm: run.heightMm,
            source: "resolved-run",
            sourceId: run.id,
            distanceMm: 0,
            geometryDifferenceMm,
            confidence: Math.min(0.8, run.confidence),
        };
    }
    findZoneAssignment(zone, sectionCenter, allCenterlines, assignmentByCenterlineId) {
        const centerlineById = new Map(allCenterlines.map((centerline) => [
            centerline.id,
            centerline,
        ]));
        const candidates = [];
        const seenAnnotations = new Set();
        for (const centerlineId of zone.centerlineIds) {
            const assignment = assignmentByCenterlineId.get(centerlineId);
            if (!assignment ||
                assignment.confidence <
                    MIN_ASSIGNMENT_CONFIDENCE ||
                seenAnnotations.has(assignment.annotationId)) {
                continue;
            }
            const candidateCenterline = centerlineById.get(centerlineId);
            if (!candidateCenterline ||
                candidateCenterline.systemId !==
                    zone.systemId) {
                continue;
            }
            seenAnnotations.add(assignment.annotationId);
            candidates.push({
                assignment,
                distanceMm: this.distancePointToSegment(sectionCenter, candidateCenterline.start, candidateCenterline.end),
            });
        }
        const best = candidates
            .sort((first, second) => first.distanceMm -
            second.distanceMm ||
            second.assignment.confidence -
                first.assignment.confidence)[0];
        if (!best) {
            return undefined;
        }
        return {
            widthMm: best.assignment.widthMm,
            heightMm: best.assignment.heightMm,
            source: "zone-assignment",
            sourceId: best.assignment.annotationId,
            distanceMm: best.distanceMm,
            geometryDifferenceMm: best.assignment.geometryDifferenceMm,
            confidence: Math.min(0.9, best.assignment.confidence),
        };
    }
    findNeighborAssignment(target, sectionCenter, oppositeSectionCenter, centerlines, assignmentByCenterlineId, currentShape, allShapes) {
        const transitionVector = {
            x: oppositeSectionCenter.x -
                sectionCenter.x,
            y: oppositeSectionCenter.y -
                sectionCenter.y,
        };
        const transitionLength = Math.hypot(transitionVector.x, transitionVector.y);
        if (transitionLength <
            0.001) {
            return undefined;
        }
        const outward = {
            x: -transitionVector.x /
                transitionLength,
            y: -transitionVector.y /
                transitionLength,
        };
        const targetDirection = this.unitDirection(target.start, target.end);
        if (!targetDirection) {
            return undefined;
        }
        const targetAngle = this.segmentAngleDeg(target.start, target.end);
        const normal = {
            x: -targetDirection.y,
            y: targetDirection.x,
        };
        const candidates = centerlines
            .map((candidate) => {
            if (candidate.id ===
                target.id ||
                candidate.systemId !==
                    target.systemId) {
                return undefined;
            }
            const assignment = assignmentByCenterlineId.get(candidate.id);
            if (!assignment ||
                assignment.confidence <
                    MIN_ASSIGNMENT_CONFIDENCE) {
                return undefined;
            }
            const angleDifference = this.parallelAngleDifference(targetAngle, this.segmentAngleDeg(candidate.start, candidate.end));
            if (angleDifference >
                MAX_NEIGHBOR_ANGLE_DIFF_DEG) {
                return undefined;
            }
            const candidateMidpoint = this.midpoint(candidate.start, candidate.end);
            const fromSection = {
                x: candidateMidpoint.x -
                    sectionCenter.x,
                y: candidateMidpoint.y -
                    sectionCenter.y,
            };
            const outwardDistance = fromSection.x *
                outward.x +
                fromSection.y *
                    outward.y;
            if (outwardDistance <
                -50 ||
                outwardDistance >
                    MAX_NEIGHBOR_DISTANCE_MM) {
                return undefined;
            }
            const lateralOffset = Math.abs(fromSection.x *
                normal.x +
                fromSection.y *
                    normal.y);
            if (lateralOffset >
                MAX_NEIGHBOR_LATERAL_OFFSET_MM) {
                return undefined;
            }
            const endpointGap = this.closestEndpointDistance(target, candidate);
            /*
             * Do not propagate an assignment through another
             * detected reduction.
             *
             * If another reduction lies on the same outward
             * corridor between this port and the candidate,
             * that reduction is a hard semantic/topological
             * boundary for dimension propagation.
             */
            const blockedByReduction = allShapes.some((otherShape) => {
                if (otherShape.id ===
                    currentShape.id ||
                    otherShape.systemId !==
                        currentShape.systemId) {
                    return false;
                }
                const toBarrier = {
                    x: otherShape.position.x -
                        sectionCenter.x,
                    y: otherShape.position.y -
                        sectionCenter.y,
                };
                const barrierOutwardDistance = toBarrier.x *
                    outward.x +
                    toBarrier.y *
                        outward.y;
                /*
                 * Barrier must be strictly between the current
                 * section and the neighbor assignment.
                 */
                if (barrierOutwardDistance <=
                    50 ||
                    barrierOutwardDistance >=
                        outwardDistance -
                            50) {
                    return false;
                }
                const barrierLateralOffset = Math.abs(toBarrier.x *
                    normal.x +
                    toBarrier.y *
                        normal.y);
                /*
                 * Same duct corridor. The threshold is tied to
                 * the existing neighbor corridor rule rather
                 * than introducing a new arbitrary dimension rule.
                 */
                return (barrierLateralOffset <=
                    MAX_NEIGHBOR_LATERAL_OFFSET_MM);
            });
            if (blockedByReduction) {
                return undefined;
            }
            const score = outwardDistance * 0.4 +
                lateralOffset * 1.5 +
                endpointGap * 0.35 -
                assignment.confidence * 500;
            return {
                assignment,
                candidate,
                outwardDistance,
                lateralOffset,
                endpointGap,
                score,
            };
        })
            .filter((candidate) => candidate !==
            undefined)
            .sort((first, second) => first.score -
            second.score);
        const best = candidates[0];
        if (!best) {
            return undefined;
        }
        const distanceQuality = 1 -
            Math.min(1, best.outwardDistance /
                MAX_NEIGHBOR_DISTANCE_MM);
        const lateralQuality = 1 -
            Math.min(1, best.lateralOffset /
                MAX_NEIGHBOR_LATERAL_OFFSET_MM);
        const confidence = Number((best.assignment.confidence *
            0.65 +
            distanceQuality *
                0.2 +
            lateralQuality *
                0.15).toFixed(3));
        return {
            widthMm: best.assignment.widthMm,
            heightMm: best.assignment.heightMm,
            source: "neighbor-assignment",
            sourceId: best.assignment.annotationId,
            distanceMm: best.outwardDistance,
            geometryDifferenceMm: Math.abs(best.candidate.widthMm -
                best.assignment.widthMm),
            confidence,
        };
    }
    toDebugPort(centerlineId, zoneId, section, annotationById) {
        if (!section) {
            return {
                centerlineId,
                zoneId,
            };
        }
        const annotation = section.source ===
            "assignment" ||
            section.source ===
                "zone-annotation" ||
            section.source ===
                "zone-assignment" ||
            section.source ===
                "neighbor-assignment"
            ? annotationById.get(section.sourceId)
            : undefined;
        return {
            centerlineId,
            zoneId,
            section: {
                widthMm: section.widthMm,
                heightMm: section.heightMm,
            },
            source: section.source,
            sourceId: section.sourceId,
            annotationId: annotation?.id,
            annotationText: annotation?.rawText,
            annotationLayer: annotation?.layer,
            distanceMm: section.distanceMm,
            confidence: section.confidence,
        };
    }
    buildOwnershipIndex(ownerships) {
        const result = new Map();
        for (const ownership of ownerships) {
            const current = result.get(ownership.ownerZoneId) ?? [];
            current.push(ownership);
            result.set(ownership.ownerZoneId, current);
        }
        return result;
    }
    buildAssignmentIndex(assignments) {
        const result = new Map();
        for (const assignment of assignments) {
            const current = result.get(assignment.centerlineId);
            if (!current ||
                assignment.confidence >
                    current.confidence) {
                result.set(assignment.centerlineId, assignment);
            }
        }
        return result;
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
    deduplicate(candidates) {
        const sorted = [...candidates].sort((first, second) => second.confidence -
            first.confidence);
        const result = [];
        for (const candidate of sorted) {
            const duplicate = result.some((existing) => {
                if (existing.shape.systemId !==
                    candidate.shape.systemId) {
                    return false;
                }
                if (this.distance(existing.shape.position, candidate.shape.position) >
                    POSITION_DEDUPLICATION_MM) {
                    return false;
                }
                return this.sameSectionPair(existing, candidate);
            });
            if (duplicate) {
                continue;
            }
            result.push(candidate);
        }
        return result;
    }
    sameSectionPair(first, second) {
        const direct = first.firstSection.widthMm ===
            second.firstSection.widthMm &&
            first.firstSection.heightMm ===
                second.firstSection.heightMm &&
            first.secondSection.widthMm ===
                second.secondSection.widthMm &&
            first.secondSection.heightMm ===
                second.secondSection.heightMm;
        const reverse = first.firstSection.widthMm ===
            second.secondSection.widthMm &&
            first.firstSection.heightMm ===
                second.secondSection.heightMm &&
            first.secondSection.widthMm ===
                second.firstSection.widthMm &&
            first.secondSection.heightMm ===
                second.firstSection.heightMm;
        return (direct ||
            reverse);
    }
    createPiece(candidate, index) {
        const first = candidate.firstSection;
        const second = candidate.secondSection;
        const shape = candidate.shape;
        return {
            id: `DUCT-RR-SHAPE-${String(index).padStart(5, "0")}`,
            type: "reduction",
            code: "RR",
            label: "Reductie rectangulara",
            parameters: {
                A: first.widthMm,
                B: first.heightMm,
                C: second.widthMm,
                D: second.heightMm,
                e: shape.axisOffsetMm <= 5
                    ? 0
                    : undefined,
                f: shape.axisOffsetMm <= 5
                    ? 0
                    : undefined,
                L: Math.round(shape.geometryLengthMm),
            },
            unit: "buc",
            quantity: 1,
            sourceSystemId: shape.systemId,
            sourceEntityIds: [
                ...shape.sourceEntityIds,
            ],
            confidence: candidate.confidence,
            position: {
                x: shape.position.x,
                y: shape.position.y,
                z: shape.position.z,
            },
            evidence: [
                "reduction-shape-resolved",
                `shape:${shape.id}`,
                `centerline-1:${shape.firstCenterlineId}`,
                `centerline-2:${shape.secondCenterlineId}`,
                `section-1:${first.widthMm}x${first.heightMm}`,
                `section-2:${second.widthMm}x${second.heightMm}`,
                `source-1:${first.source}:${first.sourceId}`,
                `source-2:${second.source}:${second.sourceId}`,
                `geometry-length:${Math.round(shape.geometryLengthMm)}mm`,
                `axis-offset:${Math.round(shape.axisOffsetMm)}mm`,
                `section-center-1:${shape.firstSectionCenter.x},${shape.firstSectionCenter.y}`,
                `section-center-2:${shape.secondSectionCenter.x},${shape.secondSectionCenter.y}`,
            ],
        };
    }
    closestEndpointDistance(first, second) {
        return Math.min(this.distance(first.start, second.start), this.distance(first.start, second.end), this.distance(first.end, second.start), this.distance(first.end, second.end));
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
            t *
                dx;
        const projectedY = start.y +
            t *
                dy;
        return Math.hypot(point.x -
            projectedX, point.y -
            projectedY);
    }
    distance(first, second) {
        return Math.hypot(first.x -
            second.x, first.y -
            second.y);
    }
}
//# sourceMappingURL=duct-reduction-shape-dimension-resolver.js.map