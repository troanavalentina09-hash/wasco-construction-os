const MIN_DIRECT_ASSIGNMENT_CONFIDENCE = 0.45;
const MIN_RUN_CONFIDENCE = 0.65;
/*
 * Un cot RC din catalogul aplicației are un singur B comun.
 * Nu inventăm o tranziție pe înălțime în interiorul cotului.
 * Dacă B diferă între cele două porturi, candidatul rămâne pentru
 * verificare manuală / AI și nu intră automat în BOM.
 */
export class DuctRectangularElbowDimensionResolver {
    resolve(shapes, centerlines, assignments, resolvedRuns, reductionShapes = []) {
        const assignmentByCenterlineId = this.bestAssignments(assignments);
        const runByCenterlineId = this.buildRunIndex(resolvedRuns, reductionShapes);
        const debugRecords = [];
        const pieces = [];
        let heightMismatch = 0;
        for (const shape of shapes) {
            let firstSection = this.resolveSection(shape.firstCenterlineId, assignmentByCenterlineId, runByCenterlineId);
            let secondSection = this.resolveSection(shape.secondCenterlineId, assignmentByCenterlineId, runByCenterlineId);
            /*
             * FIX 3.6.12 - recuperare conservatoare a unui singur port RC.
             *
             * Dacă un singur racord are A×B rezolvat, geometria cotului ne dă
             * lățimea celuilalt racord. Pentru RC, B este comun. Propagăm B
             * numai dacă lățimile geometrice sunt practic egale și secțiunea
             * cunoscută este compatibilă cu geometria sa. Nu recuperăm când
             * ambele porturi sunt necunoscute.
             */
            if (!firstSection && secondSection) {
                firstSection = this.inferOppositeElbowSection(shape.firstGeometryWidthMm, shape.secondGeometryWidthMm, secondSection, shape.confidence, "first");
            }
            else if (firstSection && !secondSection) {
                secondSection = this.inferOppositeElbowSection(shape.secondGeometryWidthMm, shape.firstGeometryWidthMm, firstSection, shape.confidence, "second");
            }
            let status;
            if (!firstSection && !secondSection) {
                status = "unresolved-both";
            }
            else if (!firstSection) {
                status = "unresolved-first";
            }
            else if (!secondSection) {
                status = "unresolved-second";
            }
            else if (firstSection.heightMm !==
                secondSection.heightMm) {
                status = "height-mismatch";
                heightMismatch += 1;
            }
            else {
                status = "accepted";
                const confidence = Number(Math.min(0.99, shape.confidence * 0.5 +
                    firstSection.confidence * 0.25 +
                    secondSection.confidence * 0.25).toFixed(3));
                pieces.push({
                    id: `DUCT-RC-SHAPE-${String(pieces.length + 1).padStart(5, "0")}`,
                    type: "rectangular-elbow",
                    code: "RC",
                    label: "Cot rectangular",
                    parameters: {
                        A1: firstSection.widthMm,
                        A2: secondSection.widthMm,
                        B: firstSection.heightMm,
                        angle: Math.round(shape.angleDeg),
                    },
                    unit: "buc",
                    quantity: 1,
                    sourceEntityIds: [
                        ...shape.sourceEntityIds,
                    ],
                    sourceSystemId: shape.systemId,
                    confidence,
                    evidence: [
                        "rectangular-elbow-shape-resolved",
                        `shape:${shape.id}`,
                        `centerline-1:${shape.firstCenterlineId}`,
                        `centerline-2:${shape.secondCenterlineId}`,
                        `section-1:${firstSection.widthMm}x${firstSection.heightMm}`,
                        `section-2:${secondSection.widthMm}x${secondSection.heightMm}`,
                        `source-1:${firstSection.source}:${firstSection.sourceId}`,
                        `source-2:${secondSection.source}:${secondSection.sourceId}`,
                        `angle:${shape.angleDeg.toFixed(1)}deg`,
                        `junction-point:${shape.junction.x},${shape.junction.y}`,
                        `port-1:${shape.firstPortPoint.x},${shape.firstPortPoint.y}`,
                        `port-2:${shape.secondPortPoint.x},${shape.secondPortPoint.y}`,
                        `port-gap:${Math.round(shape.portGapMm)}mm`,
                        `geometry-width-1:${Math.round(shape.firstGeometryWidthMm)}mm`,
                        `geometry-width-2:${Math.round(shape.secondGeometryWidthMm)}mm`,
                        "R:UNRESOLVED",
                    ],
                });
            }
            debugRecords.push({
                shapeId: shape.id,
                systemId: shape.systemId,
                x: shape.junction.x,
                y: shape.junction.y,
                angleDeg: shape.angleDeg,
                firstCenterlineId: shape.firstCenterlineId,
                secondCenterlineId: shape.secondCenterlineId,
                firstSection: firstSection
                    ? {
                        widthMm: firstSection.widthMm,
                        heightMm: firstSection.heightMm,
                        source: firstSection.source,
                        confidence: firstSection.confidence,
                    }
                    : undefined,
                secondSection: secondSection
                    ? {
                        widthMm: secondSection.widthMm,
                        heightMm: secondSection.heightMm,
                        source: secondSection.source,
                        confidence: secondSection.confidence,
                    }
                    : undefined,
                status,
                confidence: shape.confidence,
            });
        }
        return {
            pieces,
            debugRecords,
            candidates: shapes.length,
            accepted: pieces.length,
            unresolved: debugRecords.filter((record) => record.status !==
                "accepted" &&
                record.status !==
                    "height-mismatch").length,
            heightMismatch,
        };
    }
    inferOppositeElbowSection(missingGeometryWidthMm, knownGeometryWidthMm, knownSection, shapeConfidence, side) {
        const missingWidth = Math.round(missingGeometryWidthMm);
        const knownGeometryWidth = Math.round(knownGeometryWidthMm);
        if (!Number.isFinite(missingWidth) || missingWidth < 80 || missingWidth > 5000) {
            return undefined;
        }
        const knownGeometryDiff = Math.abs(knownSection.widthMm - knownGeometryWidth);
        const knownGeometryTolerance = Math.max(80, knownSection.widthMm * 0.18);
        if (knownGeometryDiff > knownGeometryTolerance) {
            return undefined;
        }
        const widthRatio = Math.abs(missingWidth - knownGeometryWidth) / Math.max(missingWidth, knownGeometryWidth, 1);
        if (widthRatio > 0.12) {
            return undefined;
        }
        return {
            widthMm: missingWidth,
            heightMm: knownSection.heightMm,
            confidence: Number(Math.max(0.45, Math.min(0.76, knownSection.confidence * 0.78, shapeConfidence * 0.82)).toFixed(3)),
            source: "elbow-opposite-port",
            sourceId: `inferred-${side}`,
        };
    }
    resolveSection(centerlineId, assignmentByCenterlineId, runByCenterlineId) {
        const assignment = assignmentByCenterlineId.get(centerlineId);
        if (assignment &&
            assignment.confidence >=
                MIN_DIRECT_ASSIGNMENT_CONFIDENCE) {
            return {
                widthMm: assignment.widthMm,
                heightMm: assignment.heightMm,
                confidence: assignment.confidence,
                source: "assignment",
                sourceId: assignment.annotationId,
            };
        }
        const run = runByCenterlineId.get(centerlineId);
        if (!run ||
            run.confidence <
                MIN_RUN_CONFIDENCE) {
            return undefined;
        }
        return {
            widthMm: run.widthMm,
            heightMm: run.heightMm,
            confidence: Math.min(0.8, run.confidence),
            source: "resolved-run",
            sourceId: run.id,
        };
    }
    bestAssignments(assignments) {
        const result = new Map();
        for (const assignment of assignments) {
            const current = result.get(assignment.centerlineId);
            if (current &&
                current.confidence >=
                    assignment.confidence) {
                continue;
            }
            result.set(assignment.centerlineId, assignment);
        }
        return result;
    }
    buildRunIndex(runs, reductionShapes) {
        const result = new Map();
        for (const run of runs) {
            const runCenterlineIds = new Set(run.centerlineIds);
            const spansReduction = reductionShapes.some((shape) => runCenterlineIds.has(shape.firstCenterlineId) &&
                runCenterlineIds.has(shape.secondCenterlineId));
            if (spansReduction) {
                continue;
            }
            for (const centerlineId of run.centerlineIds) {
                const current = result.get(centerlineId);
                if (current &&
                    current.confidence >=
                        run.confidence) {
                    continue;
                }
                result.set(centerlineId, run);
            }
        }
        return result;
    }
}
//# sourceMappingURL=duct-rectangular-elbow-dimension-resolver.js.map