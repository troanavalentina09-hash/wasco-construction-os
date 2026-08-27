import { DuctCenterlinePieceDetector, } from "./duct-centerline-piece-detector.js";
import { DUCT_PIECE_CATALOG, } from "./duct-piece-catalog.js";
const POSITION_DEDUPLICATION_MM = 250;
const MAX_TEXT_TO_CENTERLINE_MM = 1800;
const PARALLEL_TOLERANCE_DEG = 10;
/*
 * Detector complementar pentru întreg catalogul rectangular.
 *
 * Principiu:
 * - detectorii geometry-first existenți rămân autoritari pentru RR/RC/RTE/RTR;
 * - aici completăm catalogul din topologia centerline-urilor;
 * - tipurile speciale greu de diferențiat doar geometric (RCD/RCDJ/YAKA/PL etc.)
 *   pot fi confirmate din block name / text explicit;
 * - orice inferență ambiguă este marcată reviewRequired și nu este prezentată
 *   ca certitudine inginerească.
 */
export class DuctCatalogPieceDetector {
    centerlineDetector;
    constructor(centerlineDetector = new DuctCenterlinePieceDetector()) {
        this.centerlineDetector = centerlineDetector;
    }
    detect(centerlines, assignments, entities, existingPieces = []) {
        const candidates = this.centerlineDetector.detect(centerlines);
        const assignmentByCenterlineId = this.bestAssignments(assignments);
        const centerlineById = new Map(centerlines.map((centerline) => [
            centerline.id,
            centerline,
        ]));
        const result = [];
        const offsetDetection = this.detectOffsets(candidates, centerlineById, assignmentByCenterlineId, existingPieces);
        result.push(...offsetDetection.pieces);
        for (const candidate of candidates) {
            if (offsetDetection.consumedCandidateIds.has(candidate.id)) {
                continue;
            }
            const piece = this.fromCenterlineCandidate(candidate, centerlineById, assignmentByCenterlineId, entities);
            if (!piece) {
                continue;
            }
            if (this.duplicatesExisting(piece, [
                ...existingPieces,
                ...result,
            ])) {
                continue;
            }
            result.push(piece);
        }
        const explicit = this.detectExplicitCatalogSymbols(entities, centerlines, assignmentByCenterlineId);
        for (const piece of explicit) {
            if (this.duplicatesExisting(piece, [
                ...existingPieces,
                ...result,
            ])) {
                continue;
            }
            result.push(piece);
        }
        return result.map((piece, index) => ({
            ...piece,
            id: `DUCT-CATALOG-${String(index + 1).padStart(5, "0")}`,
        }));
    }
    normalizeBoundaryTransition(piece) {
        if (!piece.evidence.includes("boundary-transition")) {
            return piece;
        }
        const axisOffset = this.evidenceNumber(piece.evidence, "axis-offset:") ?? 0;
        const firstWidth = piece.parameters.A ??
            piece.parameters.A1 ??
            0;
        const secondWidth = piece.parameters.C ??
            piece.parameters.A2 ??
            0;
        const referenceWidth = Math.max(firstWidth, secondWidth, 1);
        const eccentric = axisOffset >
            Math.max(35, referenceWidth * 0.08);
        const type = eccentric
            ? "eccentric-transition"
            : "concentric-transition";
        const definition = DUCT_PIECE_CATALOG[type];
        const parameters = {
            A1: piece.parameters.A,
            B1: piece.parameters.B,
            A2: piece.parameters.C,
            B2: piece.parameters.D,
            L: piece.parameters.L,
            ...(eccentric
                ? {
                    e: Math.round(axisOffset),
                }
                : {}),
        };
        return {
            ...piece,
            type,
            code: definition.code,
            label: definition.label,
            parameters,
            detectionMode: "boundary-transition",
            reviewRequired: piece.confidence < 0.78,
            evidence: [
                ...piece.evidence,
                eccentric
                    ? "catalog:RSE"
                    : "catalog:RSC",
            ],
        };
    }
    fromCenterlineCandidate(candidate, centerlineById, assignmentByCenterlineId, entities) {
        if (candidate.type === "straight") {
            return undefined;
        }
        const sections = candidate.centerlineIds.map((id) => this.sectionFor(id, assignmentByCenterlineId, centerlineById));
        const sourceEntityIds = this.sourceEntityIds(candidate.centerlineIds, centerlineById);
        /*
     * ==========================================================
     * SCHIMBARE DE SECȚIUNE
     * ==========================================================
     *
     * Un centerline nu are suficientă informație pentru
     * a demonstra existența unei reduceri.
     *
     * A×B diferit pe două tronsoane apropiate poate
     * însemna două ramuri diferite, două trasee apropiate
     * sau asociere imperfectă a dimensiunii.
     *
     * Reducerile sunt lăsate detectorilor autoritari:
     *
     * - geometry-shape;
     * - contur de tranziție;
     * - block/text explicit RSC/RSE.
     */
        if (candidate.type ===
            "transition") {
            return undefined;
        }
        if (candidate.type === "elbow") {
            const first = sections[0];
            const second = sections[1];
            if (!first || !second) {
                return this.piece("rectangular-elbow", {
                    angle: Math.round(candidate.anglesDeg[0] ?? 90),
                }, candidate, sourceEntityIds, Math.min(candidate.confidence, 0.68), true, [
                    "centerline-elbow",
                    "secțiunea nu este complet rezolvată",
                ]);
            }
            return this.piece("rectangular-elbow", {
                A1: first.widthMm,
                B1: first.heightMm,
                A2: second.widthMm,
                B2: second.heightMm,
                angle: Math.round(candidate.anglesDeg[0] ?? 90),
            }, candidate, sourceEntityIds, Math.min(candidate.confidence, first.confidence, second.confidence, 0.86), false, [
                "centerline-elbow-fallback",
            ]);
        }
        if (candidate.type === "tee") {
            return this.buildTeeFallback(candidate, sections, sourceEntityIds);
        }
        if (candidate.type === "branch") {
            const type = this.branchType(candidate);
            const parameters = this.branchParameters(sections, candidate);
            return this.piece(type, parameters, candidate, sourceEntityIds, Math.min(candidate.confidence, 0.76), true, [
                "centerline-branch-classification",
                `arms:${candidate.centerlineIds.length}`,
            ]);
        }
        /*
      * ==========================================================
      * CAPĂT DE CANAL
      * ==========================================================
      *
      * Un endpoint geometric NU este suficient
      * pentru a declara RCA / capac.
      *
      * În desene HVAC, la capătul unui traseu pot exista:
      *
      * - grile;
      * - difuzoare;
      * - simboluri terminale;
      * - linii de contur;
      * - muchii ale altor obiecte.
      *
      * RCA este acceptat doar dacă este detectat
      * explicit ulterior din text / block:
      *
      * RCA
      * CAPAC
      * CAPAC RECTANGULAR
      * INCHIDERE CANAL
      */
        if (candidate.type ===
            "end-cap") {
            return undefined;
        }
        return undefined;
    }
    detectGeometricEndCap(candidate, centerlineById, assignmentByCenterlineId, sourceEntityIds, entities) {
        const centerlineId = candidate.centerlineIds[0];
        if (!centerlineId) {
            return undefined;
        }
        const centerline = centerlineById.get(centerlineId);
        if (!centerline) {
            return undefined;
        }
        const endpoint = candidate.position;
        /*
         * ========================================================
         * TEXT-FIRST:
         *
         * Înainte să declarăm că un capăt geometric este RCA,
         * citim ce scrie efectiv în plan în zona capătului.
         *
         * Dacă avem:
         *
         *   GD C20-400x200
         *   GP C21 450 900
         *   GExt WLS1000x600
         *   Grila desfumare
         *   Grila presurizare
         *
         * atunci NU avem capac.
         *
         * Linia transversală poate fi chiar simbolul grilei.
         * ========================================================
         */
        const terminalSemantic = this.nearbyTerminalSemantic(endpoint, Math.max(1, centerline.widthMm), entities);
        if (terminalSemantic?.kind ===
            "grille") {
            return undefined;
        }
        const distanceToStart = this.distance(endpoint, centerline.start);
        const distanceToEnd = this.distance(endpoint, centerline.end);
        const interior = distanceToStart <=
            distanceToEnd
            ? centerline.end
            : centerline.start;
        const axis = this.unitDirection(endpoint, interior);
        if (!axis) {
            return undefined;
        }
        const geometryWidth = Math.max(1, centerline.widthMm);
        const maxMidpointDistance = Math.max(100, geometryWidth * 0.3);
        const sourceSet = new Set(sourceEntityIds);
        let capEntity;
        let capLength = Number.POSITIVE_INFINITY;
        for (const entity of entities) {
            if (sourceSet.has(entity.id) ||
                entity.points.length <
                    2) {
                continue;
            }
            if (entity.kind !==
                "network" &&
                entity.componentType !==
                    "duct") {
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
                const dx = second.x -
                    first.x;
                const dy = second.y -
                    first.y;
                const length = Math.hypot(dx, dy);
                /*
                 * Un capac geometric trebuie să fie
                 * aproximativ cât lățimea canalului.
                 */
                if (length <
                    geometryWidth *
                        0.6 ||
                    length >
                        geometryWidth *
                            1.55) {
                    continue;
                }
                const midpoint = {
                    x: (first.x +
                        second.x) / 2,
                    y: (first.y +
                        second.y) / 2,
                    z: ((first.z ??
                        0) +
                        (second.z ??
                            0)) / 2,
                };
                if (this.distance(midpoint, endpoint) >
                    maxMidpointDistance) {
                    continue;
                }
                const segmentUnit = {
                    x: dx /
                        length,
                    y: dy /
                        length,
                };
                const dot = Math.abs(axis.x *
                    segmentUnit.x +
                    axis.y *
                        segmentUnit.y);
                const angleFromPerpendicular = Math.asin(Math.min(1, dot)) *
                    180 /
                    Math.PI;
                if (angleFromPerpendicular >
                    15) {
                    continue;
                }
                if (Math.abs(length -
                    geometryWidth) <
                    Math.abs(capLength -
                        geometryWidth)) {
                    capEntity =
                        entity;
                    capLength =
                        length;
                }
            }
        }
        if (!capEntity) {
            return undefined;
        }
        /*
         * Mai facem o verificare semantică DUPĂ ce
         * am găsit geometria transversală.
         *
         * Dacă textul spune grilă, geometria nu are
         * voie să transforme terminalul în RCA.
         */
        const finalSemantic = this.nearbyTerminalSemantic(endpoint, geometryWidth, entities);
        if (finalSemantic?.kind ===
            "grille") {
            return undefined;
        }
        const section = this.sectionFor(centerlineId, assignmentByCenterlineId, centerlineById);
        const definition = DUCT_PIECE_CATALOG["end-cap"];
        /*
         * Dacă există text RCA / CAPAC explicit
         * în apropiere, avem încredere mai mare.
         *
         * Dacă avem numai geometrie, păstrăm
         * confidence mai mic și reviewRequired.
         */
        const explicitCap = finalSemantic?.kind ===
            "cap";
        return {
            id: `CAP:${candidate.id}`,
            type: "end-cap",
            code: definition.code,
            label: definition.label,
            parameters: {
                A: section?.widthMm ??
                    Math.round(centerline.widthMm),
                B: section?.heightMm,
            },
            unit: definition.unit,
            quantity: 1,
            sourceEntityIds: [
                ...new Set([
                    ...sourceEntityIds,
                    capEntity.id,
                ]),
            ],
            sourceSystemId: candidate.systemId,
            confidence: explicitCap
                ? 0.94
                : section
                    ? 0.78
                    : 0.66,
            evidence: [
                "centerline-endpoint",
                `transverse-boundary:${capEntity.id}`,
                `cap-width:${Math.round(capLength)}mm`,
                ...(explicitCap
                    ? [
                        `explicit-cap-text:${finalSemantic.text}`,
                    ]
                    : [
                        "cap-from-geometry-only",
                    ]),
                `catalog:${definition.code}`,
            ],
            position: endpoint,
            detectionMode: "centerline-topology",
            /*
             * RCA explicit din text:
             * nu mai necesită review.
             *
             * RCA dedus numai geometric:
             * rămâne de verificat.
             */
            reviewRequired: !explicitCap,
        };
    }
    nearbyTerminalSemantic(endpoint, geometryWidthMm, entities) {
        /*
         * Textul unui terminal poate fi puțin deplasat
         * față de simbol și legat prin leader.
         *
         * Nu folosim însă distanțe enorme pentru a nu
         * lua accidental text din altă zonă a planului.
         */
        const maxDistanceMm = Math.max(2500, Math.min(5000, geometryWidthMm *
            6));
        /*
         * GRILE / TERMINALE.
         *
         * În proiectul actual avem explicit:
         *
         * GD C20-400x200
         * GP C21 450 900
         * GExt WLS1000x600
         * Grila desfumare...
         * Grila presurizare...
         */
        const grillePatterns = [
            /\bGRILA\b/i,
            /\bGRILĂ\b/i,
            /\bGRILAJ\b/i,
            /*
             * GD = grilă desfumare.
             */
            /\bGD\b/i,
            /*
             * GP = grilă presurizare.
             */
            /\bGP\b/i,
            /*
             * GExt = grilă exterioară.
             */
            /\bGEXT\b/i,
            /*
             * Alte terminale de aer care nu trebuie
             * confundate cu un capac de canal.
             */
            /\bDIFUZOR\b/i,
            /\bANEMOSTAT\b/i,
            /\bLOUVRE\b/i,
        ];
        /*
         * CAPAC explicit.
         *
         * Un RCA scris în plan are prioritate față
         * de simpla presupunere geometrică.
         */
        const capPatterns = [
            /(?:^|[^A-Z0-9])RCA(?:$|[^A-Z0-9])/i,
            /\bCAPAC\b/i,
            /\bCAPAC\s+RECTANGULAR\b/i,
            /\bINCHIDERE\s+CANAL\b/i,
            /\bÎNCHIDERE\s+CANAL\b/i,
        ];
        let best;
        for (const entity of entities) {
            /*
             * Ne interesează numai entitățile care
             * pot conține informație textuală.
             */
            if (entity.type !==
                "text" &&
                entity.kind !==
                    "annotation") {
                continue;
            }
            if (entity.points.length ===
                0) {
                continue;
            }
            const text = this.searchText(entity)
                .replace(/\\P/gi, " ")
                .replace(/\s+/g, " ")
                .trim();
            if (!text) {
                continue;
            }
            const isGrille = grillePatterns.some((pattern) => pattern.test(text));
            const isCap = capPatterns.some((pattern) => pattern.test(text));
            if (!isGrille &&
                !isCap) {
                continue;
            }
            /*
             * Folosim cel mai apropiat punct al textului.
             */
            let distanceMm = Number.POSITIVE_INFINITY;
            for (const point of entity.points) {
                distanceMm =
                    Math.min(distanceMm, this.distance(endpoint, point));
            }
            if (distanceMm >
                maxDistanceMm) {
                continue;
            }
            const kind = isCap &&
                !isGrille
                ? "cap"
                : "grille";
            if (!best ||
                distanceMm <
                    best.distanceMm) {
                best = {
                    kind,
                    text,
                    distanceMm,
                };
            }
        }
        return best;
    }
    buildTeeFallback(candidate, sections, sourceEntityIds) {
        const resolved = sections.filter((section) => section !== undefined);
        if (resolved.length < 3) {
            return this.piece("tee", {}, candidate, sourceEntityIds, Math.min(candidate.confidence, 0.62), true, [
                "tee-topology-fallback",
                "dimensiuni incomplete",
            ]);
        }
        const first = resolved[0];
        const second = resolved[1];
        const third = resolved[2];
        const sameHeight = first.heightMm ===
            second.heightMm &&
            first.heightMm ===
                third.heightMm;
        const sameWidth = first.widthMm ===
            second.widthMm &&
            first.widthMm ===
                third.widthMm;
        const type = sameWidth
            ? "tee"
            : "reduced-tee";
        return this.piece(type, {
            A: first.widthMm,
            B: first.heightMm,
            C: second.widthMm,
            D: third.widthMm,
        }, candidate, sourceEntityIds, Math.min(candidate.confidence, ...resolved.map((section) => section.confidence), sameHeight
            ? 0.82
            : 0.6), !sameHeight, [
            "tee-topology-fallback",
            sameHeight
                ? "B comun confirmat"
                : "B diferă; necesită review",
        ]);
    }
    branchType(candidate) {
        if (candidate.centerlineIds.length >= 4) {
            return "bilateral-branch";
        }
        const angles = candidate.anglesDeg;
        const hasOpposite = angles.some((angle) => Math.abs(180 - angle) <= 15);
        if (hasOpposite) {
            return "lateral-branch";
        }
        if (angles.length >= 3 &&
            Math.max(...angles) < 155) {
            return "pants-branch";
        }
        return "lateral-branch";
    }
    branchParameters(sections, candidate) {
        const resolved = sections.filter((section) => section !== undefined);
        return {
            A: resolved[0]?.widthMm,
            B: resolved[0]?.heightMm,
            C: resolved[1]?.widthMm,
            D: resolved[2]?.widthMm,
            angle: candidate.anglesDeg.length > 0
                ? Math.round(Math.min(...candidate.anglesDeg))
                : undefined,
        };
    }
    detectOffsets(candidates, centerlineById, assignmentByCenterlineId, existingPieces) {
        const elbows = candidates.filter((candidate) => candidate.type === "elbow" &&
            candidate.centerlineIds.length === 2);
        const pieces = [];
        const consumedCandidateIds = new Set();
        for (let i = 0; i < elbows.length; i++) {
            const first = elbows[i];
            if (!first ||
                consumedCandidateIds.has(first.id)) {
                continue;
            }
            for (let j = i + 1; j < elbows.length; j++) {
                const second = elbows[j];
                if (!second ||
                    consumedCandidateIds.has(second.id)) {
                    continue;
                }
                const shared = first.centerlineIds.find((id) => second.centerlineIds.includes(id));
                if (!shared) {
                    continue;
                }
                const firstOuterId = first.centerlineIds.find((id) => id !== shared);
                const secondOuterId = second.centerlineIds.find((id) => id !== shared);
                if (!firstOuterId ||
                    !secondOuterId) {
                    continue;
                }
                const firstOuter = centerlineById.get(firstOuterId);
                const secondOuter = centerlineById.get(secondOuterId);
                const middle = centerlineById.get(shared);
                if (!firstOuter ||
                    !secondOuter ||
                    !middle) {
                    continue;
                }
                const outerAngleDifference = this.parallelAngleDifference(this.segmentAngle(firstOuter), this.segmentAngle(secondOuter));
                if (outerAngleDifference >
                    PARALLEL_TOLERANCE_DEG) {
                    continue;
                }
                const offsetLength = this.distance(first.position, second.position);
                if (offsetLength < 100 ||
                    offsetLength > 5000) {
                    continue;
                }
                const section = this.sectionFor(shared, assignmentByCenterlineId, centerlineById) ??
                    this.sectionFor(firstOuterId, assignmentByCenterlineId, centerlineById);
                const outerDirection = this.unitDirection(firstOuter.start, firstOuter.end);
                if (!outerDirection) {
                    continue;
                }
                const dx = second.position.x -
                    first.position.x;
                const dy = second.position.y -
                    first.position.y;
                const parallelShift = Math.abs(dx * outerDirection.x +
                    dy * outerDirection.y);
                const perpendicularShift = Math.abs(dx * -outerDirection.y +
                    dy * outerDirection.x);
                const definition = DUCT_PIECE_CATALOG["offset-piece"];
                const piece = {
                    id: `OFFSET:${first.id}:${second.id}`,
                    type: "offset-piece",
                    code: definition.code,
                    label: definition.label,
                    parameters: {
                        A: section?.widthMm,
                        B: section?.heightMm,
                        L: Math.round(offsetLength),
                        e: Math.round(perpendicularShift),
                        f: Math.round(parallelShift),
                    },
                    unit: definition.unit,
                    quantity: 1,
                    sourceEntityIds: this.sourceEntityIds([
                        firstOuterId,
                        shared,
                        secondOuterId,
                    ], centerlineById),
                    sourceSystemId: first.systemId,
                    confidence: Math.min(first.confidence, second.confidence, section?.confidence ?? 0.72, 0.82),
                    evidence: [
                        "double-elbow-offset",
                        `shared-centerline:${shared}`,
                        `offset-length:${Math.round(offsetLength)}mm`,
                        `offset-e:${Math.round(perpendicularShift)}mm`,
                        `offset-f:${Math.round(parallelShift)}mm`,
                    ],
                    position: {
                        x: (first.position.x +
                            second.position.x) /
                            2,
                        y: (first.position.y +
                            second.position.y) /
                            2,
                        z: 0,
                    },
                    detectionMode: "centerline-topology",
                    reviewRequired: true,
                };
                if (this.duplicatesExisting(piece, [
                    ...existingPieces,
                    ...pieces,
                ])) {
                    continue;
                }
                pieces.push(piece);
                consumedCandidateIds.add(first.id);
                consumedCandidateIds.add(second.id);
                break;
            }
        }
        return {
            pieces,
            consumedCandidateIds,
        };
    }
    detectExplicitCatalogSymbols(entities, centerlines, assignmentByCenterlineId) {
        const groups = new Map();
        for (const entity of entities) {
            const key = this.entityContainerKey(entity);
            const current = groups.get(key) ?? [];
            current.push(entity);
            groups.set(key, current);
        }
        const result = [];
        for (const [groupId, group] of groups) {
            const match = this.catalogMatch(group);
            if (!match) {
                continue;
            }
            const position = this.groupPosition(group);
            if (!position) {
                continue;
            }
            const nearest = this.nearestCenterline(position, centerlines);
            if (match.source === "text") {
                if (!nearest ||
                    nearest.distanceMm >
                        MAX_TEXT_TO_CENTERLINE_MM) {
                    /* Textul din legendă/note nu devine piesă fizică fără axă apropiată. */
                    continue;
                }
                if (this.looksLikeDocumentText(group) ||
                    (nearest.distanceMm > 600 &&
                        !this.layersCompatibleWithCenterline(group, nearest.centerline, entities))) {
                    /*
                     * La distanțe mai mari cerem și compatibilitate de layer.
                     * Astfel un cod RR/RC/RTE din legendă nu devine piesă montată.
                     */
                    continue;
                }
            }
            const section = nearest
                ? this.sectionFor(nearest.centerline.id, assignmentByCenterlineId, new Map(centerlines.map((centerline) => [
                    centerline.id,
                    centerline,
                ])))
                : undefined;
            const definition = DUCT_PIECE_CATALOG[match.type];
            const rawText = group
                .map((entity) => this.searchText(entity))
                .join(" ");
            const parameters = this.parseParameters(rawText, match.type, section);
            result.push({
                id: `EXPLICIT:${groupId}`,
                type: match.type,
                code: definition.code,
                label: definition.label,
                parameters,
                unit: definition.unit,
                quantity: 1,
                sourceEntityIds: group.map((entity) => entity.id),
                sourceSystemId: nearest?.centerline.systemId,
                confidence: match.score,
                evidence: [
                    match.evidence,
                    `catalog:${definition.code}`,
                    `source:${match.source}`,
                    ...(nearest
                        ? [
                            `nearest-centerline:${nearest.centerline.id}`,
                            `distance:${Math.round(nearest.distanceMm)}mm`,
                        ]
                        : []),
                ],
                position,
                detectionMode: match.source === "block"
                    ? "catalog-block"
                    : "catalog-text",
                reviewRequired: match.source === "text" ||
                    match.score < 0.85,
            });
        }
        return result;
    }
    looksLikeDocumentText(entities) {
        return entities.some((entity) => {
            const layer = entity.layer.toUpperCase();
            return (layer.includes("LEGEND") ||
                layer.includes("LEGENDA") ||
                layer.includes("CARTUS") ||
                layer.includes("CARTUȘ") ||
                layer.includes("TITLE") ||
                layer.includes("NOTE"));
        });
    }
    layersCompatibleWithCenterline(textEntities, centerline, entities) {
        const byId = new Map(entities.map((entity) => [entity.id, entity]));
        const centerlineLayers = centerline.sourceEntityIds
            .map((id) => byId.get(id)?.layer)
            .filter((layer) => typeof layer === "string")
            .map((layer) => this.normalizeLayer(layer));
        const textLayers = textEntities
            .map((entity) => this.normalizeLayer(entity.layer));
        return textLayers.some((textLayer) => centerlineLayers.some((ductLayer) => textLayer === ductLayer ||
            textLayer.includes(ductLayer) ||
            ductLayer.includes(textLayer)));
    }
    normalizeLayer(layer) {
        return layer
            .toUpperCase()
            .replace(/-TEXT$/i, "")
            .replace(/\$[^$]*\$/g, "")
            .replace(/[^A-Z0-9ĂÂÎȘȚ]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }
    catalogMatch(entities) {
        const blockText = entities
            .map((entity) => this.blockText(entity))
            .filter(Boolean)
            .join(" ")
            .toUpperCase();
        const annotationText = entities
            .filter((entity) => entity.type === "text" ||
            entity.kind === "annotation")
            .map((entity) => this.searchText(entity))
            .filter(Boolean)
            .join(" ")
            .toUpperCase();
        const rules = [
            {
                type: "turning-vane-elbow",
                codePattern: /(?:^|[^A-Z0-9])RCDJ(?:$|[^A-Z0-9])/,
                aliases: [
                    /COT[^\n]{0,30}DIRIJOR/,
                    /COT[^\n]{0,30}PALET/,
                ],
            },
            {
                type: "reduced-tee",
                codePattern: /(?:^|[^A-Z0-9])RTR(?:$|[^A-Z0-9])/,
                aliases: [/TEU\s+REDUS/, /RAMIFICATIE\s+T\s+REDUSA/, /RAMIFICAȚIE\s+T\s+REDUSĂ/],
            },
            {
                type: "lateral-branch",
                codePattern: /(?:^|[^A-Z0-9])RRL(?:$|[^A-Z0-9])/,
                aliases: [/RAMIFICATIE\s+LATERAL/, /RAMIFICAȚIE\s+LATERAL/, /DERIVATIE\s+LATERAL/, /DERIVAȚIE\s+LATERAL/],
            },
            {
                type: "bilateral-branch",
                codePattern: /(?:^|[^A-Z0-9])RRB(?:$|[^A-Z0-9])/,
                aliases: [/RAMIFICATIE\s+BILATERAL/, /RAMIFICAȚIE\s+BILATERAL/, /DERIVATIE\s+BILATERAL/, /DERIVAȚIE\s+BILATERAL/],
            },
            {
                type: "eccentric-transition",
                codePattern: /(?:^|[^A-Z0-9])RSE(?:$|[^A-Z0-9])/,
                aliases: [/SECTIUNE\s+EXCENTRIC/, /SECȚIUNE\s+EXCENTRIC/, /TRANZITIE\s+EXCENTRIC/, /TRANZIȚIE\s+EXCENTRIC/, /SCHIMBARE\s+(?:DE\s+)?SECTIUNE\s+EXCENTRIC/, /SCHIMBARE\s+(?:DE\s+)?SECȚIUNE\s+EXCENTRIC/],
            },
            {
                type: "concentric-transition",
                codePattern: /(?:^|[^A-Z0-9])RSC(?:$|[^A-Z0-9])/,
                aliases: [/SECTIUNE\s+CONCENTRIC/, /SECȚIUNE\s+CONCENTRIC/, /TRANZITIE\s+CONCENTRIC/, /TRANZIȚIE\s+CONCENTRIC/, /SCHIMBARE\s+(?:DE\s+)?SECTIUNE\s+CONCENTRIC/, /SCHIMBARE\s+(?:DE\s+)?SECȚIUNE\s+CONCENTRIC/],
            },
            {
                type: "square-elbow",
                codePattern: /(?:^|[^A-Z0-9])RCD(?:$|[^A-Z0-9])/,
                aliases: [/COT\s+DREPT/],
            },
            {
                type: "rectangular-elbow",
                codePattern: /(?:^|[^A-Z0-9])RC(?:$|[^A-Z0-9])/,
                aliases: [/COT\s+RECTANGULAR/, /COT\s+RAZA/, /COT\s+RAZĂ/, /COT\s+TUBULATURA/, /COT\s+TUBULATURĂ/],
            },
            {
                type: "tee",
                codePattern: /(?:^|[^A-Z0-9])RTE(?:$|[^A-Z0-9])/,
                aliases: [/TEU\s+RECTANGULAR/, /RAMIFICATIE\s+IN\s+T/, /RAMIFICAȚIE\s+IN\s+T/, /RAMIFICAȚIE\s+ÎN\s+T/],
            },
            {
                type: "pants-branch",
                codePattern: /(?:^|[^A-Z0-9])RP(?:$|[^A-Z0-9])/,
                aliases: [/RAMIFICATIE\s+PANTALON/, /RAMIFICAȚIE\s+PANTALON/, /PANTALON/, /BIFURCATIE/, /BIFURCAȚIE/],
            },
            {
                type: "offset-piece",
                codePattern: /(?:^|[^A-Z0-9])RO(?:$|[^A-Z0-9])/,
                aliases: [/PIESA\s+DE\s+DEVIATIE/, /PIESĂ\s+DE\s+DEVIAȚIE/, /\bOFFSET\b/, /\bETAJ\b/],
            },
            {
                type: "yaka",
                codePattern: /(?:^|[^A-Z0-9])YAKA(?:$|[^A-Z0-9])/,
                aliases: [/\bYAKA\b/],
            },
            {
                type: "end-cap",
                codePattern: /(?:^|[^A-Z0-9])RCA(?:$|[^A-Z0-9])/,
                aliases: [/CAPAC\s+RECTANGULAR/, /INCHIDERE\s+CANAL/, /ÎNCHIDERE\s+CANAL/],
            },
            {
                type: "plenum",
                codePattern: /(?:^|[^A-Z0-9])PL(?:$|[^A-Z0-9])/,
                aliases: [/\bPLENUM\b/, /CUTIE\s+PLENUM/, /CAMERA\s+PLENUM/, /CAMERĂ\s+PLENUM/],
            },
            {
                type: "reduction",
                codePattern: /(?:^|[^A-Z0-9])RR(?:$|[^A-Z0-9])/,
                aliases: [/REDUCTIE\s+RECTANGULAR/, /REDUCȚIE\s+RECTANGULAR/, /SCHIMBARE\s+(?:DE\s+)?SECTIUNE/, /SCHIMBARE\s+(?:DE\s+)?SECȚIUNE/],
            },
        ];
        for (const rule of rules) {
            if (blockText &&
                rule.codePattern.test(blockText)) {
                return {
                    type: rule.type,
                    score: 0.97,
                    evidence: `explicit-block-code:${DUCT_PIECE_CATALOG[rule.type].code}`,
                    source: "block",
                };
            }
            if (blockText &&
                rule.aliases.some((alias) => alias.test(blockText))) {
                return {
                    type: rule.type,
                    score: 0.9,
                    evidence: `explicit-block-alias:${DUCT_PIECE_CATALOG[rule.type].label}`,
                    source: "block",
                };
            }
            if (annotationText &&
                rule.codePattern.test(annotationText)) {
                return {
                    type: rule.type,
                    score: 0.82,
                    evidence: `explicit-text-code:${DUCT_PIECE_CATALOG[rule.type].code}`,
                    source: "text",
                };
            }
            if (annotationText &&
                rule.aliases.some((alias) => alias.test(annotationText))) {
                return {
                    type: rule.type,
                    score: 0.74,
                    evidence: `explicit-text-alias:${DUCT_PIECE_CATALOG[rule.type].label}`,
                    source: "text",
                };
            }
        }
        return undefined;
    }
    parseParameters(text, type, section) {
        const result = {};
        const normalized = text
            .replace(/×/g, "x")
            .replace(/,/g, ".");
        for (const key of [
            "A1",
            "B1",
            "A2",
            "B2",
            "A",
            "B",
            "C",
            "D",
            "L",
            "R",
            "e",
            "f",
        ]) {
            const match = normalized.match(new RegExp(`(?:^|[^A-Z0-9])${key}\\s*[=:]\\s*(\\d+(?:\\.\\d+)?)`, "i"));
            if (match?.[1]) {
                result[key] =
                    Number(match[1]);
            }
        }
        const angleMatch = normalized.match(/(?:UNGHI|ANGLE|α)\s*[=:]?\s*(\d+(?:\.\d+)?)\s*°?/i);
        if (angleMatch?.[1]) {
            result.angle =
                Number(angleMatch[1]);
        }
        const pairs = [...normalized.matchAll(/(\d{2,5}(?:\.\d+)?)\s*[xX]\s*(\d{2,5}(?:\.\d+)?)/g)].map((match) => ({
            first: Number(match[1]),
            second: Number(match[2]),
        }));
        const first = pairs[0];
        const second = pairs[1];
        if (type === "rectangular-elbow"
            || type === "square-elbow"
            || type === "turning-vane-elbow") {
            result.A1 ??=
                first?.first ??
                    section?.widthMm;
            result.B1 ??=
                first?.second ??
                    section?.heightMm;
            result.A2 ??=
                second?.first ??
                    result.A1;
            result.B2 ??=
                second?.second ??
                    result.B1;
        }
        else if (type === "eccentric-transition" ||
            type === "concentric-transition") {
            result.A1 ??=
                first?.first ??
                    section?.widthMm;
            result.B1 ??=
                first?.second ??
                    section?.heightMm;
            result.A2 ??=
                second?.first;
            result.B2 ??=
                second?.second;
        }
        else {
            result.A ??=
                first?.first ??
                    section?.widthMm;
            result.B ??=
                first?.second ??
                    section?.heightMm;
            result.C ??=
                second?.first;
            result.D ??=
                second?.second;
        }
        return result;
    }
    piece(type, parameters, candidate, sourceEntityIds, confidence, reviewRequired, extraEvidence) {
        const definition = DUCT_PIECE_CATALOG[type];
        return {
            id: `CAT:${candidate.id}`,
            type,
            code: definition.code,
            label: definition.label,
            parameters,
            unit: definition.unit,
            quantity: 1,
            sourceEntityIds,
            sourceSystemId: candidate.systemId,
            confidence: Number(confidence.toFixed(3)),
            evidence: [
                ...extraEvidence,
                `candidate:${candidate.id}`,
                `catalog:${definition.code}`,
                `angles:${candidate.anglesDeg.map((angle) => Math.round(angle)).join("/")}`,
            ],
            position: candidate.position,
            detectionMode: "centerline-topology",
            reviewRequired,
        };
    }
    sectionFor(centerlineId, assignmentByCenterlineId, centerlineById) {
        const assignment = assignmentByCenterlineId.get(centerlineId);
        if (assignment) {
            return {
                widthMm: Math.round(assignment.widthMm),
                heightMm: Math.round(assignment.heightMm),
                confidence: assignment.confidence,
            };
        }
        /*
         * Geometria double-line ne oferă numai A (distanța dintre limite).
         * Nu inventăm B=A: înălțimea canalului trebuie să provină dintr-o
         * adnotare A×B / run rezolvat. Dacă lipsește, piesa rămâne pentru review.
         */
        void centerlineById;
        return undefined;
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
    sourceEntityIds(centerlineIds, centerlineById) {
        const result = new Set();
        for (const id of centerlineIds) {
            const centerline = centerlineById.get(id);
            for (const sourceId of centerline?.sourceEntityIds ?? []) {
                result.add(sourceId);
            }
        }
        return [...result];
    }
    duplicatesExisting(candidate, pieces) {
        const candidateSources = new Set(candidate.sourceEntityIds);
        return pieces.some((piece) => {
            const compatible = piece.type === candidate.type ||
                (this.transitionType(piece.type) &&
                    this.transitionType(candidate.type)) ||
                (this.elbowType(piece.type) &&
                    this.elbowType(candidate.type));
            if (!compatible) {
                return false;
            }
            const sharedSources = piece.sourceEntityIds.filter((id) => candidateSources.has(id)).length;
            if (sharedSources > 0) {
                return true;
            }
            if (piece.position &&
                candidate.position &&
                this.distance(piece.position, candidate.position) <=
                    POSITION_DEDUPLICATION_MM) {
                return true;
            }
            return false;
        });
    }
    transitionType(type) {
        return [
            "reduction",
            "eccentric-transition",
            "concentric-transition",
        ].includes(type);
    }
    elbowType(type) {
        return [
            "rectangular-elbow",
            "square-elbow",
            "turning-vane-elbow",
        ].includes(type);
    }
    entityContainerKey(entity) {
        const parentBlockId = this.metadataString(entity, "parentBlockId");
        if (parentBlockId) {
            return `BLOCK:${parentBlockId}`;
        }
        return `ENTITY:${entity.id}`;
    }
    groupPosition(entities) {
        const points = entities.flatMap((entity) => entity.points);
        if (points.length === 0) {
            return undefined;
        }
        return {
            x: points.reduce((sum, point) => sum + point.x, 0) /
                points.length,
            y: points.reduce((sum, point) => sum + point.y, 0) /
                points.length,
            z: points.reduce((sum, point) => sum + (point.z ?? 0), 0) /
                points.length,
        };
    }
    blockText(entity) {
        const names = [
            this.metadataString(entity, "parentBlockName"),
            this.metadataString(entity, "blockName"),
        ].filter((item) => Boolean(item));
        const blockPath = entity.metadata.blockPath;
        if (Array.isArray(blockPath)) {
            for (const item of blockPath) {
                if (item &&
                    typeof item === "object" &&
                    "name" in item &&
                    typeof item.name === "string") {
                    names.push(item.name);
                }
            }
        }
        return names.join(" ");
    }
    searchText(entity) {
        const result = [
            entity.layer,
            this.blockText(entity),
        ];
        const visit = (value, depth) => {
            if (depth > 4) {
                return;
            }
            if (typeof value === "string") {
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
                typeof value === "object") {
                for (const [key, item] of Object.entries(value)) {
                    if (/text|content|value|attribute|name/i.test(key)) {
                        visit(item, depth + 1);
                    }
                }
            }
        };
        visit(entity.metadata, 0);
        return result
            .join(" ")
            .replace(/\\P/gi, " ")
            .replace(/\s+/g, " ")
            .trim();
    }
    metadataString(entity, key) {
        const entry = Object.entries(entity.metadata).find(([candidateKey, value]) => candidateKey.toLowerCase() ===
            key.toLowerCase() &&
            typeof value === "string");
        return typeof entry?.[1] === "string"
            ? entry[1]
            : undefined;
    }
    nearestCenterline(point, centerlines) {
        let best;
        for (const centerline of centerlines) {
            const distanceMm = this.distancePointToSegment(point, centerline.start, centerline.end);
            if (!best ||
                distanceMm <
                    best.distanceMm) {
                best = {
                    centerline,
                    distanceMm,
                };
            }
        }
        return best;
    }
    distancePointToSegment(point, start, end) {
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const lengthSquared = dx * dx + dy * dy;
        if (lengthSquared <= 0.000001) {
            return this.distance(point, start);
        }
        const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx +
            (point.y - start.y) * dy) /
            lengthSquared));
        return Math.hypot(point.x -
            (start.x + t * dx), point.y -
            (start.y + t * dy));
    }
    segmentAngle(centerline) {
        return (Math.atan2(centerline.end.y -
            centerline.start.y, centerline.end.x -
            centerline.start.x) *
            180 /
            Math.PI);
    }
    parallelAngleDifference(first, second) {
        const difference = Math.abs(first - second) % 180;
        return Math.min(difference, 180 - difference);
    }
    unitDirection(first, second) {
        const dx = second.x - first.x;
        const dy = second.y - first.y;
        const length = Math.hypot(dx, dy);
        if (length <= 0.000001) {
            return undefined;
        }
        return {
            x: dx / length,
            y: dy / length,
        };
    }
    distance(first, second) {
        return Math.hypot(first.x - second.x, first.y - second.y);
    }
    evidenceNumber(evidence, prefix) {
        const item = evidence.find((value) => value.startsWith(prefix));
        if (!item) {
            return undefined;
        }
        const match = item
            .slice(prefix.length)
            .match(/-?\d+(?:\.\d+)?/);
        return match
            ? Number(match[0])
            : undefined;
    }
}
//# sourceMappingURL=duct-catalog-piece-detector.js.map