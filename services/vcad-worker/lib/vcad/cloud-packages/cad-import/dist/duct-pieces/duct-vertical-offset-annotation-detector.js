/*
 * Fallback text-first pentru adnotări precum
 * "coborare sub grinda".
 *
 * Uneori textul offsetului nu este foarte aproape
 * de centerline, însă secțiunea A×B este scrisă
 * explicit în aceeași zonă.
 */
const MAX_FALLBACK_DIMENSION_DISTANCE_MM = 6500;
const MAX_DIMENSION_TO_DUCT_DISTANCE_MM = 1800;
const OFFSET_TEXT_PATTERNS = [
    /\bCOBORARE\s+SUB\s+GRINDA\b/i,
    /\bCOBORARE\s+PE\s+SUB\s+GRINDA\b/i,
    /\bCOBOARA\s+SUB\s+GRINDA\b/i,
    /\bTRASEU\s+SUB\s+GRINDA\b/i,
    /* Variante uzuale prescurtate din planșe: "COBORARE SUB GR.", "COBOARA SUB GR". */
    /\bCOBOR(?:ARE|A)\s+(?:PE\s+)?SUB\s+GR(?:INDA)?\.?\b/i,
];
/*
 * Layerul grinzii este folosit doar
 * pentru măsurarea geometriei grinzii.
 *
 * Identificarea offsetului HVAC vine
 * din textul explicit din plan.
 */
const BEAM_LAYER_PATTERN = /GRINZ|GRIND|BEAM/i;
const TEXT_LAYER_PATTERN = /TEXT|ANOT|ANNO/i;
/*
 * Textul poate avea leader.
 */
const LEADER_START_TOLERANCE_MM = 220;
const MAX_LEADER_LENGTH_MM = 4500;
/* 3.6.13: fallback fără leader numai cu A×B local și asociere univocă. */
const MAX_STRICT_TEXT_DIMENSION_DISTANCE_MM = 3500;
const MAX_STRICT_DIMENSION_DUCT_DISTANCE_MM = 1000;
/*
 * Asocierea cu tubulatura.
 */
const MAX_TEXT_ONLY_DUCT_DISTANCE_MM = 1800;
const MAX_LEADER_DUCT_DISTANCE_MM = 1000;
const MAX_EXPLICIT_LEADER_DUCT_DISTANCE_MM = 450;
/*
 * Căutarea grinzii în jurul
 * punctului indicat de leader.
 */
const MAX_BEAM_SEARCH_DISTANCE_MM = 3000;
const MAX_BEAM_BOUNDARY_ANGLE_ERROR_DEG = 20;
const MIN_BEAM_WIDTH_MM = 100;
const MAX_BEAM_WIDTH_MM = 2500;
/*
 * Regula stabilită:
 * nu generăm canal drept < 200 mm.
 */
const MIN_SEPARATE_STRAIGHT_PIECE_MM = 200;
const STANDARD_LONG_MM = 1250;
const STANDARD_SHORT_MM = 625;
/*
 * O coborâre sub grindă completă:
 *
 * 2 coturi pentru coborâre
 * +
 * 2 coturi pentru revenire.
 */
const ELBOWS_PER_OFFSET = 4;
/*
 * FIX 3.6.15 - fallback geometric pentru offseturi fără text/leader exportat.
 * Nu se bazează pe numărul de offseturi din desen. Un candidat trebuie să fie
 * un canal EXP dimensionat care traversează două muchii consecutive de grindă
 * și să fie în afara razei maxime în care ar putea fi revendicat de un leader
 * explicit existent.
 */
const MIN_GEOMETRY_OFFSET_ASSIGNMENT_CONFIDENCE = 0.52;
const MIN_GEOMETRY_OFFSET_CENTERLINE_LENGTH_MM = 600;
const MAX_GEOMETRY_OFFSET_WIDTH_DIFFERENCE_MM = 125;
const MIN_GEOMETRY_OFFSET_UNCLAIMED_DISTANCE_MM = MAX_LEADER_LENGTH_MM;
const GEOMETRY_OFFSET_SPATIAL_DEDUP_MM = 220;
const DIRECT_PLANAR_OFFSET_OVERLAP_MM = 280;
export class DuctVerticalOffsetAnnotationDetector {
    detect(entities, centerlines, assignments, dimensionAnnotations) {
        const annotations = this.extractAnnotations(entities);
        if (annotations.length ===
            0) {
            return [];
        }
        const bestAssignmentByCenterlineId = this.bestAssignments(assignments);
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const result = [];
        let offsetIndex = 1;
        for (const annotation of annotations) {
            /*
             * 1. Urmărim textul / leader-ul
             * până la canalul corespunzător.
             */
            const association = this.resolveDuctAssociation(annotation, entities, centerlines, bestAssignmentByCenterlineId, dimensionAnnotations, entityById);
            if (!association) {
                /*
                 * Fără canal A×B rezolvat nu
                 * inventăm dimensiunea coturilor.
                 */
                continue;
            }
            /*
             * 2. Încercăm să măsurăm
             * lățimea grinzii.
             */
            const beam = this.detectBeamCrossing(association.anchor, association.centerline, entities);
            /*
             * 3. Indiferent de lățimea grinzii,
             * adnotarea explicită implică 4 RC90.
             */
            result.push(this.buildElbowGroup(offsetIndex++, annotation, association, beam));
            /*
             * 4. NU adăugăm încă un RD pentru lățimea grinzii.
             *
             * Proiecția 2D a traseului conține deja lungimea orizontală prin zona
             * grinzii, iar straight-run takeoff o contabilizează. Adăugarea unui
             * al doilea canal "sub grindă" ar dubla materialul. Informația despre
             * lățimea grinzii rămâne în evidence-ul grupului de 4 × RC90.
             */
        }
        /*
         * 3.6.15: dacă planul folosește explicit convenția "COBORARE SUB
         * GRINDA", recuperăm și offseturile fără text numai din traversări
         * geometrice nerevendicate de adnotările existente.
         */
        const geometricOffsets = this.recoverBeamCrossingOffsets(entities, centerlines, bestAssignmentByCenterlineId, result, offsetIndex);
        result.push(...geometricOffsets);
        return result;
    }
    /*
     * FIX 3.6.13 - reconciliere RC vertical vs RC planar.
     *
     * Când o adnotare "coborare sub grinda" este confirmată, patru coturi
     * RC90 din aceeași zonă/secțiune pot apărea deja în detectorul 2D. Ele nu
     * sunt patru coturi normale suplimentare; reprezintă componentele aceluiași
     * ansamblu vertical. Versiunile anterioare adăugau grupul 4×RC după toate
     * fittingurile fără această reconciliere.
     */
    reconcilePlanarElbows(verticalOffsetPieces, planarElbowPieces) {
        const offsetRecords = verticalOffsetPieces.map((offset, index) => {
            const targetWidth = Number(offset.parameters?.A1 ?? offset.parameters?.A2);
            const targetHeight = Number(offset.parameters?.B);
            const target = offset.position;
            if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y) ||
                !Number.isFinite(targetWidth) || !Number.isFinite(targetHeight)) {
                return undefined;
            }
            return {
                offset,
                index,
                target,
                targetWidth,
                targetHeight,
                radius: Math.max(2200, Math.min(4200, targetWidth * 5.5)),
                widthTolerance: Math.max(100, targetWidth * 0.2),
                heightTolerance: Math.max(80, targetHeight * 0.2),
            };
        }).filter(Boolean);
        const buckets = new Map(offsetRecords.map((record) => [record.index, []]));
        /*
         * Fiecare cot planar poate aparține unui singur offset. Îl atribuim
         * offsetului compatibil cel mai apropiat înainte de a forma grupurile,
         * astfel două coborâri vecine nu își "fură" coturile în funcție de
         * ordinea parcurgerii.
         */
        for (let pieceIndex = 0; pieceIndex < planarElbowPieces.length; pieceIndex++) {
            const piece = planarElbowPieces[pieceIndex];
            if (piece.code !== "RC" || piece.type !== "rectangular-elbow" || Number(piece.quantity ?? 1) !== 1 ||
                !piece.position || !Number.isFinite(piece.position.x) || !Number.isFinite(piece.position.y)) {
                continue;
            }
            const width = Number(piece.parameters?.A1 ?? piece.parameters?.A2);
            const height = Number(piece.parameters?.B);
            if (!Number.isFinite(width) || !Number.isFinite(height)) {
                continue;
            }
            let best;
            for (const record of offsetRecords) {
                if (record.offset.sourceSystemId && piece.sourceSystemId && record.offset.sourceSystemId !== piece.sourceSystemId) {
                    continue;
                }
                if (Math.abs(width - record.targetWidth) > record.widthTolerance ||
                    Math.abs(height - record.targetHeight) > record.heightTolerance) {
                    continue;
                }
                const distance = Math.hypot(piece.position.x - record.target.x, piece.position.y - record.target.y);
                if (distance > record.radius) {
                    continue;
                }
                const normalizedScore = distance / Math.max(record.radius, 1) +
                    Math.abs(width - record.targetWidth) / Math.max(record.widthTolerance, 1) * 0.15 +
                    Math.abs(height - record.targetHeight) / Math.max(record.heightTolerance, 1) * 0.15;
                if (!best || normalizedScore < best.score) {
                    best = { record, distance, score: normalizedScore };
                }
            }
            if (best) {
                buckets.get(best.record.index).push({ piece, pieceIndex, distance: best.distance });
            }
        }
        const consumedIndexes = new Set();
        const offsets = [];
        let consumedElbows = 0;
        let reclassifiedAssemblies = 0;
        for (let offsetIndex = 0; offsetIndex < verticalOffsetPieces.length; offsetIndex++) {
            const offset = verticalOffsetPieces[offsetIndex];
            const record = offsetRecords.find((candidate) => candidate.index === offsetIndex);
            const candidates = (buckets.get(offsetIndex) ?? []).sort((first, second) => first.distance - second.distance);
            if (!record || candidates.length < ELBOWS_PER_OFFSET) {
                offsets.push(offset);
                continue;
            }
            const selected = candidates.slice(0, ELBOWS_PER_OFFSET);
            const selectedPieces = selected.map((item) => item.piece);
            const maximumPairDistance = this.maximumPiecePairDistance(selectedPieces);
            if (maximumPairDistance > Math.max(3200, record.radius * 1.15)) {
                offsets.push(offset);
                continue;
            }
            for (const item of selected) {
                consumedIndexes.add(item.pieceIndex);
            }
            consumedElbows += ELBOWS_PER_OFFSET;
            reclassifiedAssemblies += 1;
            offsets.push({
                ...offset,
                confidence: Number(Math.min(0.99, Math.max(offset.confidence ?? 0, ...selectedPieces.map((piece) => piece.confidence ?? 0)) * 0.98).toFixed(3)),
                evidence: [
                    ...offset.evidence,
                    `planar-elbows-reclassified:${ELBOWS_PER_OFFSET}`,
                    ...selectedPieces.map((piece) => `reclassified-rc:${piece.id}`),
                ],
                sourceEntityIds: [...new Set([
                        ...offset.sourceEntityIds,
                        ...selectedPieces.flatMap((piece) => piece.sourceEntityIds ?? []),
                    ])],
            });
        }
        /*
         * Uneori proiecția 2D a unui offset explicit conține un singur RC
         * detectabil (nu un cluster de patru). Dacă acel RC cade practic în
         * punctul indicat de adnotarea explicită, este aceeași piesă proiectată
         * în plan, nu un cot normal suplimentar. Pragul este strict local și se
         * aplică numai offseturilor confirmate prin text, nu fallbackurilor
         * geometrice.
         */
        for (let pieceIndex = 0; pieceIndex < planarElbowPieces.length; pieceIndex++) {
            if (consumedIndexes.has(pieceIndex)) {
                continue;
            }
            const piece = planarElbowPieces[pieceIndex];
            const piecePosition = this.pieceAnchor(piece);
            if (piece.code !== "RC" || piece.type !== "rectangular-elbow" || Number(piece.quantity ?? 1) !== 1 ||
                !piecePosition) {
                continue;
            }
            let nearest;
            for (const record of offsetRecords) {
                if (!record.offset.evidence?.some((row) => row.startsWith("vertical-offset-text:"))) {
                    continue;
                }
                if (record.offset.sourceSystemId && piece.sourceSystemId &&
                    record.offset.sourceSystemId !== piece.sourceSystemId) {
                    continue;
                }
                const distance = Math.hypot(piecePosition.x - record.target.x, piecePosition.y - record.target.y);
                if (distance > DIRECT_PLANAR_OFFSET_OVERLAP_MM) {
                    continue;
                }
                if (!nearest || distance < nearest.distance) {
                    nearest = { record, distance };
                }
            }
            if (!nearest) {
                continue;
            }
            consumedIndexes.add(pieceIndex);
            consumedElbows += 1;
            const offsetAt = offsets.findIndex((candidate) => candidate.id === nearest.record.offset.id);
            if (offsetAt >= 0) {
                const current = offsets[offsetAt];
                offsets[offsetAt] = {
                    ...current,
                    evidence: [
                        ...current.evidence,
                        `planar-offset-overlap-reclassified:${piece.id}`,
                    ],
                    sourceEntityIds: [...new Set([
                        ...current.sourceEntityIds,
                        ...(piece.sourceEntityIds ?? []),
                    ])],
                };
            }
        }
        return {
            verticalOffsetPieces: offsets,
            planarElbowPieces: planarElbowPieces.filter((_, index) => !consumedIndexes.has(index)),
            consumedElbows,
            reclassifiedAssemblies,
        };
    }
    pieceAnchor(piece) {
        if (piece.position && Number.isFinite(piece.position.x) && Number.isFinite(piece.position.y)) {
            return piece.position;
        }
        const row = piece.evidence?.find((evidence) => evidence.startsWith("junction-point:"));
        if (!row) {
            return undefined;
        }
        const [x, y] = row.slice("junction-point:".length).split(",").map(Number);
        return Number.isFinite(x) && Number.isFinite(y) ? { x, y, z: 0 } : undefined;
    }
    maximumPiecePairDistance(pieces) {
        let maximum = 0;
        for (let first = 0; first < pieces.length; first++) {
            for (let second = first + 1; second < pieces.length; second++) {
                const a = pieces[first]?.position;
                const b = pieces[second]?.position;
                if (!a || !b) {
                    continue;
                }
                maximum = Math.max(maximum, Math.hypot(a.x - b.x, a.y - b.y));
            }
        }
        return maximum;
    }
    /*
     * =========================================================
     * TEXT
     * =========================================================
     */
    extractAnnotations(entities) {
        const result = [];
        for (const entity of entities) {
            if (entity.type !==
                "text" &&
                entity.kind !==
                    "annotation") {
                continue;
            }
            const position = entity.points[0];
            if (!position) {
                continue;
            }
            const text = this.normalizeText(this.searchText(entity));
            if (!text) {
                continue;
            }
            const isOffset = OFFSET_TEXT_PATTERNS.some((pattern) => pattern.test(text));
            if (!isOffset) {
                continue;
            }
            result.push({
                entity,
                text,
                position,
                parentBlockId: this.metadataString(entity, "parentBlockId"),
            });
        }
        return result;
    }
    /*
     * =========================================================
     * ASOCIERE TEXT → CANAL
     * =========================================================
     */
    resolveDuctAssociation(annotation, entities, centerlines, assignmentByCenterlineId, dimensionAnnotations, entityById) {
        /*
         * Textul poate indica direct canalul sau poate avea leader. Când există
         * un leader explicit, capătul leader-ului devine sursa autoritară.
         * Nu mai alegem un cot/canal doar pentru că este aproape de text.
         */
        const anchors = this.annotationAnchors(annotation, entities);
        const explicitLeaderAnchors = anchors.filter((item) => item.mode === "leader-explicit");
        const leaderAnchors = anchors.filter((item) => item.mode !== "text");
        /*
         * Regula de producție: textul "COBORARE SUB GRINDA" descrie doar
         * evenimentul; leader-ul indică LOCUL. Fără leader nu publicăm offsetul
         * și nu căutăm un canal "aproape de text". Acesta era motivul pentru
         * care coturi normale ajungeau etichetate ca offset vertical.
         */
        if (leaderAnchors.length === 0) {
            /*
             * FIX 3.6.13 - exporturile cloud LibreDWG ale planului real nu
             * păstrează MLEADER ca tip explicit. Unele note "coborare sub
             * grinda" rămân doar ca TEXT + subliniere, deși în aceeași zonă
             * există adnotarea A×B și centerline-ul dimensionat.
             *
             * Acceptăm text-only DOAR prin fallback-ul strict A×B de mai jos;
             * nu alegem pur și simplu cel mai apropiat canal.
             */
            const dimensionAssociation = this.resolveFromDimensionText(annotation, anchors, dimensionAnnotations, centerlines, entityById, true);
            if (dimensionAssociation) {
                return dimensionAssociation;
            }
            return this.resolveTextOnlyFromTrustedCenterline(annotation, entities, centerlines, assignmentByCenterlineId);
        }
        const candidateAnchors = explicitLeaderAnchors.length > 0
            ? explicitLeaderAnchors
            : leaderAnchors;
        let best;
        for (const anchorRecord of candidateAnchors) {
            const anchor = anchorRecord.point;
            const usingLeader = anchorRecord.mode !== "text";
            for (const centerline of centerlines) {
                const assignment = assignmentByCenterlineId.get(centerline.id);
                if (!assignment) {
                    continue;
                }
                const distanceMm = this.distancePointToSegment(anchor, centerline.start, centerline.end);
                const maxDistance = anchorRecord.mode === "leader-explicit"
                    ? Math.max(MAX_EXPLICIT_LEADER_DUCT_DISTANCE_MM, centerline.widthMm * 0.65)
                    : usingLeader
                        ? MAX_LEADER_DUCT_DISTANCE_MM
                        : MAX_TEXT_ONLY_DUCT_DISTANCE_MM;
                if (distanceMm > maxDistance) {
                    continue;
                }
                const sameParentBlock = this.centerlineHasParentBlock(centerline, annotation.parentBlockId, entityById);
                const score = distanceMm +
                    anchorRecord.travelMm * (anchorRecord.mode === "leader-explicit" ? 0.002 : 0.035) +
                    (1 - assignment.confidence) * 350 -
                    (sameParentBlock ? 80 : 0) -
                    (anchorRecord.mode === "leader-explicit" ? 240 : 0);
                if (!best || score < best.score) {
                    best = {
                        score,
                        value: {
                            centerline,
                            assignment,
                            anchor,
                            distanceMm,
                            sameParentBlock,
                            anchorMode: anchorRecord.mode,
                            leaderEntityId: anchorRecord.sourceEntityId,
                        },
                    };
                }
            }
        }
        if (best) {
            return best.value;
        }
        /*
         * Dacă există leader explicit, fallback-ul A×B are voie să folosească
         * numai capătul leader-ului. Textul nu poate "sări" la alt canal.
         */
        const dimensionFallback = this.resolveFromDimensionText(annotation, candidateAnchors, dimensionAnnotations, centerlines, entityById, false);
        if (dimensionFallback) {
            return dimensionFallback;
        }
        return undefined;
    }
    resolveTextOnlyFromTrustedCenterline(annotation, entities, centerlines, assignmentByCenterlineId) {
        /*
         * FIX 3.6.15 - LibreDWG poate pierde complet MLEADER-ul şi relaţia
         * parent-block pentru o notă explicită. În acest caz nu inventăm o
         * secţiune din proximitate: acceptăm numai un centerline lung deja
         * dimensionat, cu A geometric compatibil şi încredere mare.
         */
        const candidates = [];
        for (const centerline of centerlines) {
            /* Text-only recovery is limited to smoke-extract EXP runs. Other
             * systems still require an explicit/graphical leader. */
            if (!/-EXP(?:$|:)/i.test(centerline.systemId ?? "")) {
                continue;
            }
            const assignment = assignmentByCenterlineId.get(centerline.id);
            if (!assignment || assignment.confidence < 0.68) {
                continue;
            }
            if (!Number.isFinite(centerline.lengthMm) || centerline.lengthMm < Math.max(1200, assignment.widthMm * 2.5)) {
                continue;
            }
            const geometryDifferenceMm = Math.abs(centerline.widthMm - assignment.widthMm);
            if (geometryDifferenceMm > Math.max(110, assignment.widthMm * 0.18)) {
                continue;
            }
            const distanceMm = this.distancePointToSegment(annotation.position, centerline.start, centerline.end);
            const maximumDistanceMm = Math.max(1500, Math.min(1900, assignment.widthMm * 2.2));
            if (distanceMm > maximumDistanceMm) {
                continue;
            }
            candidates.push({ centerline, assignment, distanceMm, geometryDifferenceMm });
        }
        candidates.sort((first, second) =>
            first.distanceMm - second.distanceMm ||
            second.assignment.confidence - first.assignment.confidence ||
            first.geometryDifferenceMm - second.geometryDifferenceMm);
        const best = candidates[0];
        if (!best) {
            return undefined;
        }
        /*
         * Guard anti-false-positive: un text rămas fără leader în exportul
         * cloud este acceptat doar dacă poziția notei se află în contextul
         * geometric al unei grinzi traversate de același centerline. Astfel
         * păstrăm recuperarea LibreDWG, dar nu transformăm simpla proximitate
         * text → canal într-un offset semantic.
         */
        const beam = this.detectBeamCrossing(annotation.position, best.centerline, entities);
        if (!beam) {
            return undefined;
        }
        return {
            centerline: best.centerline,
            assignment: best.assignment,
            anchor: annotation.position,
            distanceMm: best.distanceMm,
            sameParentBlock: false,
            anchorMode: "text-trusted-centerline",
            leaderEntityId: undefined,
        };
    }
    /*
     * =========================================================
     * LEADER
     * =========================================================
     *
     * În desen textul "coborare sub grinda"
     * poate fi deplasat și legat prin leader.
     *
     * Nu vrem să asociem canalul doar după
     * coordonata textului.
     */
    resolveFromDimensionText(annotation, anchors, dimensionAnnotations, centerlines, entityById, strictTextOnly = false) {
        let best;
        for (const dimension of dimensionAnnotations) {
            const dimensionPoint = {
                x: dimension.x,
                y: dimension.y,
                z: dimension.z,
            };
            const distanceToOffset = Math.min(...anchors.map((anchor) => this.distance(anchor.point, dimensionPoint)));
            if (distanceToOffset > (strictTextOnly ? MAX_STRICT_TEXT_DIMENSION_DISTANCE_MM : MAX_FALLBACK_DIMENSION_DISTANCE_MM)) {
                continue;
            }
            if (strictTextOnly && dimension.confidence < 0.62) {
                continue;
            }
            for (const centerline of centerlines) {
                const dimensionToDuctDistance = this.distancePointToSegment(dimensionPoint, centerline.start, centerline.end);
                if (dimensionToDuctDistance > (strictTextOnly ? MAX_STRICT_DIMENSION_DUCT_DISTANCE_MM : MAX_DIMENSION_TO_DUCT_DISTANCE_MM)) {
                    continue;
                }
                const geometryDifferenceMm = Math.abs(centerline.widthMm - dimension.widthMm);
                const sameParentBlock = this.centerlineHasParentBlock(centerline, annotation.parentBlockId, entityById);
                if (strictTextOnly && !sameParentBlock) {
                    continue;
                }
                if (strictTextOnly && geometryDifferenceMm > Math.max(140, dimension.widthMm * 0.22)) {
                    continue;
                }
                const explicitLeader = anchors.some((anchor) => anchor.mode === "leader-explicit");
                const leaderAnchor = [...anchors]
                    .sort((first, second) => this.distancePointToSegment(first.point, centerline.start, centerline.end) -
                    this.distancePointToSegment(second.point, centerline.start, centerline.end))[0];
                if (!leaderAnchor) {
                    continue;
                }
                const leaderToDuctDistance = this.distancePointToSegment(leaderAnchor.point, centerline.start, centerline.end);
                if (explicitLeader && leaderToDuctDistance > Math.max(MAX_EXPLICIT_LEADER_DUCT_DISTANCE_MM, centerline.widthMm * 0.65)) {
                    continue;
                }
                const score = distanceToOffset * 0.34 +
                    dimensionToDuctDistance * 0.26 +
                    leaderToDuctDistance * (explicitLeader ? 0.58 : 0.16) +
                    Math.min(geometryDifferenceMm, 1200) * 0.12 -
                    (sameParentBlock ? 120 : 0) -
                    dimension.confidence * 80 -
                    (explicitLeader ? 240 : 0);
                if (best && score >= best.score) {
                    continue;
                }
                const geometryFactor = geometryDifferenceMm <= 125
                    ? 1
                    : geometryDifferenceMm <= 300
                        ? 0.9
                        : 0.78;
                const fallbackConfidence = Number(Math.max(0.55, Math.min(0.86, dimension.confidence * geometryFactor * 0.92)).toFixed(3));
                const syntheticAssignment = {
                    centerlineId: centerline.id,
                    systemId: centerline.systemId,
                    annotationId: dimension.id,
                    annotationLayer: dimension.layer,
                    widthMm: dimension.widthMm,
                    heightMm: dimension.heightMm,
                    distanceMm: dimensionToDuctDistance,
                    geometryWidthMm: centerline.widthMm,
                    geometryDifferenceMm,
                    confidence: fallbackConfidence,
                };
                best = {
                    score,
                    value: {
                        centerline,
                        assignment: syntheticAssignment,
                        anchor: strictTextOnly ? dimensionPoint : leaderAnchor.point,
                        distanceMm: strictTextOnly ? dimensionToDuctDistance : leaderToDuctDistance,
                        sameParentBlock,
                        anchorMode: leaderAnchor.mode,
                        leaderEntityId: leaderAnchor.sourceEntityId,
                    },
                };
            }
        }
        return best?.value;
    }
    isWeakLeaderGeometry(entity) {
        if (entity.points.length >= 3) {
            return true;
        }
        if (entity.points.length !== 2) {
            return false;
        }
        const first = entity.points[0];
        const second = entity.points[1];
        const dx = second.x - first.x;
        const dy = second.y - first.y;
        const length = Math.hypot(dx, dy);
        if (length < 350 || length > MAX_LEADER_LENGTH_MM) {
            return false;
        }
        const angle = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI) % 180;
        const axisDeviation = Math.min(angle, Math.abs(90 - angle), Math.abs(180 - angle));
        /* Liniile lungi orizontale/verticale de pe layerul TEXT sunt în principal sublinieri/cadre. */
        return axisDeviation > 10;
    }
    annotationAnchors(annotation, entities) {
        const result = [{
                point: annotation.position,
                mode: "text",
                travelMm: 0,
            }];
        for (const entity of entities) {
            if (entity.id === annotation.entity.id || entity.points.length < 2) {
                continue;
            }
            const originalType = this.metadataString(entity, "originalType") ?? "";
            const explicitLeader = this.metadataBoolean(entity, "leaderGeometry") || /(?:^|_)M?LEADER(?:$|_)/i.test(originalType);
            const weakLeader = TEXT_LAYER_PATTERN.test(entity.layer) && this.isWeakLeaderGeometry(entity);
            if (!explicitLeader && !weakLeader) {
                continue;
            }
            const nearestPoint = entity.points
                .map((point) => ({
                point,
                distance: this.distance(point, annotation.position),
            }))
                .sort((first, second) => first.distance - second.distance)[0];
            if (!nearestPoint) {
                continue;
            }
            /*
             * FIX 3.6.12 - MLEADER nested / landing-gap recovery.
             *
             * Unele DWG-uri nu expun punctul de atașare al MLEADER-ului ca
             * vertex. Textul poate fi lângă segmentul dogleg/landing, în timp
             * ce primul vertex exportat este la câteva sute de mm. Acceptăm
             * acest caz NUMAI pentru leader explicit și numai dacă:
             *   - polilinia leaderului trece foarte aproape de text; SAU
             *   - textul și leaderul provin din același parent block.
             *
             * Nu reintroducem fallback-ul text -> canal. Fără geometrie de
             * leader explicită, offsetul rămâne nepublicat.
             */
            const sameParentBlock = Boolean(annotation.parentBlockId &&
                this.metadataString(entity, "parentBlockId") === annotation.parentBlockId);
            const polylineDistance = this.distancePointToPolyline(annotation.position, entity.points);
            const recoveredExplicitStart = explicitLeader &&
                (polylineDistance <= 280 ||
                    (sameParentBlock && nearestPoint.distance <= 950));
            const recoveredWeakPolylineStart = weakLeader && entity.points.length >= 3 && polylineDistance <= 300;
            if (nearestPoint.distance > LEADER_START_TOLERANCE_MM && !recoveredExplicitStart && !recoveredWeakPolylineStart) {
                continue;
            }
            const travelOrigin = nearestPoint.distance <= LEADER_START_TOLERANCE_MM
                ? nearestPoint.point
                : annotation.position;
            for (const point of entity.points) {
                const travel = this.distance(travelOrigin, point);
                if (travel <= LEADER_START_TOLERANCE_MM || travel > MAX_LEADER_LENGTH_MM) {
                    continue;
                }
                result.push({
                    point,
                    mode: explicitLeader ? "leader-explicit" : "leader-line",
                    travelMm: travel,
                    sourceEntityId: entity.id,
                });
            }
        }
        /*
         * Dedupe păstrând leader-ul explicit dacă două capete ajung în același
         * punct. Un leader explicit are prioritate față de text/proximitate.
         */
        const deduped = [];
        for (const item of result.sort((first, second) => {
            const rank = (value) => value.mode === "leader-explicit" ? 0 : value.mode === "leader-line" ? 1 : 2;
            return rank(first) - rank(second);
        })) {
            const existing = deduped.find((candidate) => this.distance(candidate.point, item.point) <= 20);
            if (!existing) {
                deduped.push(item);
            }
        }
        return deduped;
    }
    /*
     * =========================================================
     * OFFSET GEOMETRIC NEREVENDICAT
     * =========================================================
     */
    recoverBeamCrossingOffsets(entities, centerlines, assignmentByCenterlineId, explicitOffsets, startingIndex) {
        if (explicitOffsets.length === 0) {
            return [];
        }
        const candidates = [];
        for (const centerline of centerlines) {
            if (!/-EXP(?:$|:)/i.test(centerline.systemId ?? "") || BEAM_LAYER_PATTERN.test(centerline.systemId ?? "")) {
                continue;
            }
            const lengthMm = Number(centerline.lengthMm ?? this.distance(centerline.start, centerline.end));
            if (!Number.isFinite(lengthMm) || lengthMm < MIN_GEOMETRY_OFFSET_CENTERLINE_LENGTH_MM) {
                continue;
            }
            const assignment = assignmentByCenterlineId.get(centerline.id);
            if (!assignment || Number(assignment.confidence ?? 0) < MIN_GEOMETRY_OFFSET_ASSIGNMENT_CONFIDENCE) {
                continue;
            }
            const oriented = this.orientSectionToGeometry(centerline, assignment);
            if (!oriented) {
                continue;
            }
            const geometryDifferenceMm = Math.abs(Number(centerline.widthMm) - oriented.widthMm);
            if (geometryDifferenceMm > Math.max(MAX_GEOMETRY_OFFSET_WIDTH_DIFFERENCE_MM, oriented.widthMm * 0.2)) {
                continue;
            }
            for (const beam of this.findBeamCrossingsAlongCenterline(centerline, entities)) {
                const nearestExplicit = Math.min(...explicitOffsets.map((offset) => {
                    const target = offset.position;
                    return target && Number.isFinite(target.x) && Number.isFinite(target.y)
                        ? Math.hypot(target.x - beam.position.x, target.y - beam.position.y)
                        : Number.POSITIVE_INFINITY;
                }));
                if (nearestExplicit <= MIN_GEOMETRY_OFFSET_UNCLAIMED_DISTANCE_MM) {
                    continue;
                }
                candidates.push({
                    centerline,
                    assignment,
                    widthMm: oriented.widthMm,
                    heightMm: oriented.heightMm,
                    beam,
                    nearestExplicit,
                });
            }
        }
        /* Un singur fitting fizic poate fi reprezentat de centerline-uri CAD
         * suprapuse. Păstrăm candidatul cu evidența dimensională cea mai bună. */
        const deduped = [];
        for (const candidate of candidates.sort((first, second) =>
            Number(second.assignment.confidence ?? 0) - Number(first.assignment.confidence ?? 0))) {
            const duplicate = deduped.some((existing) =>
                existing.centerline.systemId === candidate.centerline.systemId &&
                Math.hypot(existing.beam.position.x - candidate.beam.position.x,
                    existing.beam.position.y - candidate.beam.position.y) <= GEOMETRY_OFFSET_SPATIAL_DEDUP_MM);
            if (!duplicate) {
                deduped.push(candidate);
            }
        }
        return deduped.map((candidate, index) =>
            this.buildGeometryElbowGroup(startingIndex + index, candidate));
    }
    orientSectionToGeometry(centerline, assignment) {
        let widthMm = Number(assignment.widthMm);
        let heightMm = Number(assignment.heightMm);
        const geometryWidthMm = Number(centerline.widthMm);
        if (![widthMm, heightMm, geometryWidthMm].every(Number.isFinite)) {
            return undefined;
        }
        if (Math.abs(geometryWidthMm - heightMm) + 1 < Math.abs(geometryWidthMm - widthMm)) {
            [widthMm, heightMm] = [heightMm, widthMm];
        }
        return { widthMm: Math.round(widthMm), heightMm: Math.round(heightMm) };
    }
    findBeamCrossingsAlongCenterline(centerline, entities) {
        const axis = this.unitDirection(centerline.start, centerline.end);
        if (!axis) {
            return [];
        }
        const lengthMm = this.distance(centerline.start, centerline.end);
        if (lengthMm < 1) {
            return [];
        }
        const maximumParallelDot = Math.sin(MAX_BEAM_BOUNDARY_ANGLE_ERROR_DEG * Math.PI / 180);
        const intersections = [];
        for (const entity of entities) {
            if (!BEAM_LAYER_PATTERN.test(entity.layer ?? "") || entity.points.length < 2) {
                continue;
            }
            for (let index = 1; index < entity.points.length; index++) {
                const first = entity.points[index - 1];
                const second = entity.points[index];
                if (!first || !second) {
                    continue;
                }
                const segmentAxis = this.unitDirection(first, second);
                if (!segmentAxis || Math.abs(segmentAxis.x * axis.x + segmentAxis.y * axis.y) > maximumParallelDot) {
                    continue;
                }
                const hit = this.segmentIntersection(centerline.start, centerline.end, first, second);
                if (!hit) {
                    continue;
                }
                intersections.push({
                    coordinate: hit.t * lengthMm,
                    position: { x: hit.x, y: hit.y, z: centerline.start.z ?? 0 },
                    entityId: entity.id,
                });
            }
        }
        const unique = [];
        for (const crossing of intersections.sort((a, b) => a.coordinate - b.coordinate)) {
            if (unique.some((existing) => Math.abs(existing.coordinate - crossing.coordinate) <= 25)) {
                continue;
            }
            unique.push(crossing);
        }
        const result = [];
        for (let index = 0; index + 1 < unique.length; index++) {
            const first = unique[index];
            const second = unique[index + 1];
            const widthMm = second.coordinate - first.coordinate;
            if (widthMm < MIN_BEAM_WIDTH_MM || widthMm > MAX_BEAM_WIDTH_MM) {
                continue;
            }
            result.push({
                widthMm: Math.round(widthMm),
                position: {
                    x: (first.position.x + second.position.x) / 2,
                    y: (first.position.y + second.position.y) / 2,
                    z: centerline.start.z ?? 0,
                },
                sourceEntityIds: [...new Set([first.entityId, second.entityId])],
            });
        }
        return result;
    }
    segmentIntersection(a, b, c, d) {
        const denominator = (a.x - b.x) * (c.y - d.y) - (a.y - b.y) * (c.x - d.x);
        if (Math.abs(denominator) < 1e-9) {
            return undefined;
        }
        const t = ((a.x - c.x) * (c.y - d.y) - (a.y - c.y) * (c.x - d.x)) / denominator;
        const u = -((a.x - b.x) * (a.y - c.y) - (a.y - b.y) * (a.x - c.x)) / denominator;
        if (t < -1e-7 || t > 1 + 1e-7 || u < -1e-7 || u > 1 + 1e-7) {
            return undefined;
        }
        return {
            x: a.x + t * (b.x - a.x),
            y: a.y + t * (b.y - a.y),
            t,
        };
    }
    buildGeometryElbowGroup(index, candidate) {
        const widthMm = candidate.widthMm;
        const heightMm = candidate.heightMm;
        return {
            id: `DUCT-VERTICAL-OFFSET-RC-${String(index).padStart(5, "0")}`,
            type: "rectangular-elbow",
            code: "RC",
            label: "Ansamblu coborâre sub grindă - 4 × cot rectangular 90°",
            parameters: { A1: widthMm, A2: widthMm, B: heightMm, angle: 90 },
            unit: "buc",
            quantity: ELBOWS_PER_OFFSET,
            sourceEntityIds: [...new Set([
                ...candidate.centerline.sourceEntityIds,
                ...candidate.beam.sourceEntityIds,
            ])],
            sourceSystemId: candidate.centerline.systemId,
            confidence: Number(Math.min(0.88, Math.max(0.62,
                Number(candidate.assignment.confidence ?? 0) * 0.72 + 0.28)).toFixed(3)),
            evidence: [
                "geometry-only-offset",
                "semantic-z-offset",
                "assembly-type:under-beam-drop",
                "assembly-components:4x-RC90",
                "beam-crossing:resolved",
                `beam-width:${candidate.beam.widthMm}mm`,
                `unclaimed-explicit-distance:${Math.round(candidate.nearestExplicit)}mm`,
                "2x-RC90-drop",
                "2x-RC90-rise",
                `elbows-total:${ELBOWS_PER_OFFSET}`,
                `section:${widthMm}x${heightMm}`,
                `centerline:${candidate.centerline.id}`,
                `target-point:${Math.round(candidate.beam.position.x)},${Math.round(candidate.beam.position.y)}`,
            ],
            position: candidate.beam.position,
            detectionMode: "geometry-beam-offset",
            reviewRequired: false,
            includeInBom: true,
        };
    }
    /*
     * =========================================================
     * MĂSURARE GRINDĂ
     * =========================================================
     *
     * Textul spune CE se întâmplă.
     *
     * Geometria grinzii ne spune
     * CÂT de lung este traseul sub grindă.
     */
    detectBeamCrossing(anchor, centerline, entities) {
        const axis = this.unitDirection(centerline.start, centerline.end);
        if (!axis) {
            return undefined;
        }
        /*
         * Normala pe axa canalului.
         */
        const normal = {
            x: -axis.y,
            y: axis.x,
        };
        /*
         * O muchie a grinzii care traversează
         * canalul trebuie să fie aproximativ
         * perpendiculară pe traseu.
         */
        const maximumParallelDot = Math.sin(MAX_BEAM_BOUNDARY_ANGLE_ERROR_DEG *
            Math.PI /
            180);
        const crossings = [];
        for (const entity of entities) {
            /*
             * Layerul grinzii este folosit aici
             * numai ca ajutor pentru geometria
             * structurală.
             */
            if (!BEAM_LAYER_PATTERN.test(entity.layer) ||
                entity.points.length <
                    2) {
                continue;
            }
            for (let index = 1; index <
                entity.points.length; index++) {
                const first = entity.points[index - 1];
                const second = entity.points[index];
                if (!first ||
                    !second) {
                    continue;
                }
                const segmentAxis = this.unitDirection(first, second);
                if (!segmentAxis) {
                    continue;
                }
                const parallelDot = Math.abs(segmentAxis.x *
                    axis.x +
                    segmentAxis.y *
                        axis.y);
                /*
                 * Dacă muchia este aproape paralelă
                 * cu canalul nu este latura transversală
                 * a grinzii care ne interesează.
                 */
                if (parallelDot >
                    maximumParallelDot) {
                    continue;
                }
                /*
                 * Calculăm intersecția muchiei
                 * grinzii cu axa infinită a canalului.
                 */
                const firstNormal = (first.x -
                    anchor.x) *
                    normal.x +
                    (first.y -
                        anchor.y) *
                        normal.y;
                const secondNormal = (second.x -
                    anchor.x) *
                    normal.x +
                    (second.y -
                        anchor.y) *
                        normal.y;
                const denominator = firstNormal -
                    secondNormal;
                if (Math.abs(denominator) <
                    0.001) {
                    continue;
                }
                const fraction = firstNormal /
                    denominator;
                /*
                 * Intersecția trebuie să fie
                 * efectiv pe segmentul grinzii.
                 */
                if (fraction < 0 ||
                    fraction > 1) {
                    continue;
                }
                const intersection = {
                    x: first.x +
                        (second.x -
                            first.x) *
                            fraction,
                    y: first.y +
                        (second.y -
                            first.y) *
                            fraction,
                };
                /*
                 * Poziția muchiei grinzii de-a lungul
                 * traseului de tubulatură.
                 */
                const coordinate = (intersection.x -
                    anchor.x) *
                    axis.x +
                    (intersection.y -
                        anchor.y) *
                        axis.y;
                if (Math.abs(coordinate) >
                    MAX_BEAM_SEARCH_DISTANCE_MM) {
                    continue;
                }
                crossings.push({
                    coordinate,
                    entityId: entity.id,
                });
            }
        }
        /*
         * Eliminăm linii geometrice duplicate.
         */
        const uniqueCrossings = this.uniqueCrossings(crossings);
        let best;
        /*
         * Căutăm două muchii ale aceleiași grinzi.
         */
        for (let firstIndex = 0; firstIndex <
            uniqueCrossings.length; firstIndex++) {
            const first = uniqueCrossings[firstIndex];
            if (!first) {
                continue;
            }
            for (let secondIndex = firstIndex + 1; secondIndex <
                uniqueCrossings.length; secondIndex++) {
                const second = uniqueCrossings[secondIndex];
                if (!second) {
                    continue;
                }
                const width = Math.abs(second.coordinate -
                    first.coordinate);
                if (width <
                    MIN_BEAM_WIDTH_MM ||
                    width >
                        MAX_BEAM_WIDTH_MM) {
                    continue;
                }
                /*
                 * Leader-ul trebuie să indice
                 * aproximativ zona dintre cele
                 * două muchii.
                 */
                const midpointDistance = Math.abs((first.coordinate +
                    second.coordinate) /
                    2);
                if (midpointDistance >
                    1200) {
                    continue;
                }
                /*
                 * Preferăm grinda centrată cel mai
                 * aproape de indicația din plan.
                 */
                const score = midpointDistance +
                    width *
                        0.015;
                if (!best ||
                    score <
                        best.score) {
                    best = {
                        first,
                        second,
                        width,
                        score,
                    };
                }
            }
        }
        if (!best) {
            return undefined;
        }
        return {
            widthMm: Math.round(best.width),
            sourceEntityIds: [
                ...new Set([
                    best.first.entityId,
                    best.second.entityId,
                ]),
            ],
        };
    }
    /*
     * =========================================================
     * 4 × RC 90°
     * =========================================================
     */
    buildElbowGroup(index, annotation, association, beam) {
        const widthMm = Math.round(association.assignment
            .widthMm);
        const heightMm = Math.round(association.assignment
            .heightMm);
        return {
            id: `DUCT-VERTICAL-OFFSET-RC-${String(index).padStart(5, "0")}`,
            type: "rectangular-elbow",
            code: "RC",
            label: "Ansamblu coborâre sub grindă - 4 × cot rectangular 90°",
            /*
             * Aceeași secțiune înainte și
             * după fiecare cot.
             */
            parameters: {
                A1: widthMm,
                A2: widthMm,
                B: heightMm,
                angle: 90,
            },
            unit: "buc",
            /*
             * 2 jos + 2 sus.
             */
            quantity: ELBOWS_PER_OFFSET,
            sourceEntityIds: [
                ...new Set([
                    annotation.entity.id,
                    ...(association.leaderEntityId ? [association.leaderEntityId] : []),
                    ...association.centerline
                        .sourceEntityIds,
                    ...(beam?.sourceEntityIds ??
                        []),
                ]),
            ],
            sourceSystemId: association.centerline
                .systemId,
            confidence: Number(Math.min(0.99, association.assignment
                .confidence *
                0.92 +
                0.06).toFixed(3)),
            evidence: [
                `vertical-offset-text:${annotation.text}`,
                "semantic-z-offset",
                "assembly-type:under-beam-drop",
                "assembly-components:4x-RC90",
                beam ? "beam-crossing:resolved" : "beam-crossing:unresolved",
                `target-point:${Math.round(association.anchor.x)},${Math.round(association.anchor.y)}`,
                "2x-RC90-drop",
                "2x-RC90-rise",
                `elbows-total:${ELBOWS_PER_OFFSET}`,
                `section:${widthMm}x${heightMm}`,
                `centerline:${association.centerline.id}`,
                association.anchorMode === "leader-explicit"
                    ? "leader-target:exact"
                    : association.anchorMode === "leader-line"
                        ? "leader-target:line"
                        : "leader-target:none",
                ...(association.leaderEntityId ? [`leader-entity:${association.leaderEntityId}`] : []),
                `text-to-duct:${Math.round(association.distanceMm)}mm`,
                association.sameParentBlock
                    ? "same-parent-block"
                    : "position-associated",
                beam
                    ? `beam-width:${beam.widthMm}mm`
                    : "beam-width:UNRESOLVED",
            ],
            position: {
                x: association.anchor.x,
                y: association.anchor.y,
                z: association.anchor.z,
            },
            /*
             * Este o piesă rezultată din
             * informația textuală a planului.
             */
            detectionMode: "catalog-text",
            reviewRequired: false,
            includeInBom: true,
        };
    }
    /*
     * =========================================================
     * CANAL SUB GRINDĂ
     * =========================================================
     */
    buildUnderBeamStraightPiece(index, annotation, association, beam, allocation) {
        const widthMm = Math.round(association.assignment
            .widthMm);
        const heightMm = Math.round(association.assignment
            .heightMm);
        const requiresCut = allocation.installedLengthMm !==
            allocation.stockLengthMm;
        return {
            id: `DUCT-VERTICAL-OFFSET-RD-${String(index).padStart(5, "0")}`,
            type: "straight-duct",
            /*
             * Canalul tăiat rămâne RD-FL,
             * dar L din BOM rămâne standard.
             */
            code: requiresCut
                ? "RD-FL"
                : "RD",
            label: requiresCut
                ? `Canal drept rectangular L-${allocation.stockLengthMm} cu flanșă liberă - sub grindă`
                : `Canal drept rectangular standard L-${allocation.stockLengthMm} - sub grindă`,
            parameters: {
                A: widthMm,
                B: heightMm,
                /*
                 * IMPORTANT:
                 *
                 * În BOM intră 625 / 1250,
                 * nu lungimea debitării.
                 */
                L: allocation.stockLengthMm,
            },
            unit: "buc",
            quantity: 1,
            sourceEntityIds: [
                ...new Set([
                    annotation.entity.id,
                    ...(association.leaderEntityId ? [association.leaderEntityId] : []),
                    ...association.centerline
                        .sourceEntityIds,
                    ...beam.sourceEntityIds,
                ]),
            ],
            sourceSystemId: association.centerline
                .systemId,
            confidence: Number(Math.min(0.98, association.assignment
                .confidence *
                0.9 +
                0.07).toFixed(3)),
            evidence: [
                `vertical-offset-text:${annotation.text}`,
                "under-beam-straight-duct",
                `beam-width:${beam.widthMm}mm`,
                /*
                 * Lungimea efectivă este păstrată
                 * separat pentru tabelul Debitări.
                 */
                `installed-piece-length:${allocation.installedLengthMm}mm`,
                `stock-piece-length:${allocation.stockLengthMm}mm`,
                `cut-required:${requiresCut
                    ? "true"
                    : "false"}`,
                ...(requiresCut
                    ? [
                        `cut-to:${allocation.installedLengthMm}mm`,
                        "connection:FL",
                        "flange:free",
                    ]
                    : []),
                `section:${widthMm}x${heightMm}`,
                `centerline:${association.centerline.id}`,
            ],
            position: {
                x: association.anchor.x,
                y: association.anchor.y,
                z: association.anchor.z,
            },
            detectionMode: "catalog-text",
            reviewRequired: false,
            includeInBom: true,
        };
    }
    /*
     * =========================================================
     * STANDARDIZARE 1250 / 625
     * =========================================================
     */
    allocateStock(lengthMm) {
        const target = Math.round(lengthMm);
        if (target <
            MIN_SEPARATE_STRAIGHT_PIECE_MM) {
            return [];
        }
        const result = [];
        /*
         * Punem întâi modulele complete L1250.
         */
        const fullLongPieces = Math.floor(target /
            STANDARD_LONG_MM);
        for (let index = 0; index <
            fullLongPieces; index++) {
            result.push({
                installedLengthMm: STANDARD_LONG_MM,
                stockLengthMm: STANDARD_LONG_MM,
            });
        }
        const remainder = target -
            fullLongPieces *
                STANDARD_LONG_MM;
        if (remainder ===
            0) {
            return result;
        }
        /*
         * Exact 625.
         */
        if (remainder ===
            STANDARD_SHORT_MM) {
            result.push({
                installedLengthMm: STANDARD_SHORT_MM,
                stockLengthMm: STANDARD_SHORT_MM,
            });
            return result;
        }
        /*
         * 626 ... 1249
         *
         * → luăm L1250 și debităm.
         */
        if (remainder >
            STANDARD_SHORT_MM) {
            result.push({
                installedLengthMm: remainder,
                stockLengthMm: STANDARD_LONG_MM,
            });
            return result;
        }
        /*
         * 200 ... 624
         *
         * → luăm L625 și debităm.
         */
        if (remainder >=
            MIN_SEPARATE_STRAIGHT_PIECE_MM) {
            result.push({
                installedLengthMm: remainder,
                stockLengthMm: STANDARD_SHORT_MM,
            });
            return result;
        }
        /*
         * Restul este < 200 mm.
         *
         * Nu avem voie să lăsăm o piesă
         * atât de mică.
         *
         * Redistribuim din L1250 anterior.
         *
         * Exemplu:
         *
         * 1300
         *
         * NU:
         * 1250 + 50
         *
         * CI:
         * 1100 + 200
         */
        const previous = result.pop();
        if (!previous) {
            return [];
        }
        const finalPieceLength = MIN_SEPARATE_STRAIGHT_PIECE_MM;
        const adjustedPreviousLength = previous.installedLengthMm +
            remainder -
            finalPieceLength;
        if (adjustedPreviousLength <
            MIN_SEPARATE_STRAIGHT_PIECE_MM) {
            return [];
        }
        result.push({
            installedLengthMm: adjustedPreviousLength,
            stockLengthMm: STANDARD_LONG_MM,
        });
        result.push({
            installedLengthMm: finalPieceLength,
            stockLengthMm: STANDARD_SHORT_MM,
        });
        return result;
    }
    /*
     * =========================================================
     * ASSIGNMENT A×B
     * =========================================================
     */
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
    centerlineHasParentBlock(centerline, parentBlockId, entityById) {
        if (!parentBlockId) {
            return false;
        }
        return centerline.sourceEntityIds.some((id) => this.metadataString(entityById.get(id), "parentBlockId") ===
            parentBlockId);
    }
    /*
     * =========================================================
     * HELPERS GEOMETRIE
     * =========================================================
     */
    uniqueCrossings(crossings) {
        const sorted = [...crossings].sort((first, second) => first.coordinate -
            second.coordinate);
        const result = [];
        for (const crossing of sorted) {
            const existing = result.find((item) => Math.abs(item.coordinate -
                crossing.coordinate) <=
                25);
            if (existing) {
                continue;
            }
            result.push(crossing);
        }
        return result;
    }
    uniquePoints(points, toleranceMm) {
        const result = [];
        for (const point of points) {
            const alreadyExists = result.some((existing) => this.distance(existing, point) <=
                toleranceMm);
            if (alreadyExists) {
                continue;
            }
            result.push(point);
        }
        return result;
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
    distancePointToPolyline(point, points) {
        if (points.length === 0) {
            return Number.POSITIVE_INFINITY;
        }
        if (points.length === 1) {
            return this.distance(point, points[0]);
        }
        let best = Number.POSITIVE_INFINITY;
        for (let index = 1; index < points.length; index++) {
            const first = points[index - 1];
            const second = points[index];
            if (!first || !second) {
                continue;
            }
            best = Math.min(best, this.distancePointToSegment(point, first, second));
        }
        return best;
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
            return this.distance(point, start);
        }
        const projection = Math.max(0, Math.min(1, ((point.x -
            start.x) *
            dx +
            (point.y -
                start.y) *
                dy) /
            lengthSquared));
        return Math.hypot(point.x -
            (start.x +
                projection *
                    dx), point.y -
            (start.y +
                projection *
                    dy));
    }
    distance(first, second) {
        return Math.hypot(first.x -
            second.x, first.y -
            second.y);
    }
    /*
     * =========================================================
     * HELPERS TEXT
     * =========================================================
     */
    searchText(entity) {
        const result = [];
        const visit = (value, depth) => {
            if (depth >
                6) {
                return;
            }
            if (typeof value ===
                "string") {
                result.push(value);
                return;
            }
            if (Array.isArray(value)) {
                for (const item of value) {
                    visit(item, depth + 1);
                }
                return;
            }
            if (value &&
                typeof value ===
                    "object") {
                for (const [key, item,] of Object.entries(value)) {
                    if (/text|content|value/i.test(key)) {
                        visit(item, depth + 1);
                    }
                }
            }
        };
        visit(entity.metadata, 0);
        return [...new Set(result.map((item) => String(item).trim()).filter(Boolean))].join(" ");
    }
    normalizeText(value) {
        return value
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/\\P/gi, " ")
            .replace(/[{}]/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .toUpperCase();
    }
    metadataString(entity, key) {
        if (!entity) {
            return undefined;
        }
        const value = entity.metadata[key];
        return typeof value ===
            "string" &&
            value
            ? value
            : undefined;
    }
    metadataBoolean(entity, key) {
        if (!entity) {
            return false;
        }
        return entity.metadata[key] === true;
    }
}
//# sourceMappingURL=duct-vertical-offset-annotation-detector.js.map