import { DuctCenterlinePairingBuilder, } from "./duct-centerline-pairing-builder.js";
const GEOMETRY_TYPES = new Set([
    "line",
    "polyline",
    "arc",
]);
const ANNOTATION_SEED_DISTANCE_MM = 2200;
const ANNOTATION_CONFIRM_DISTANCE_MM = 1400;
const ANNOTATION_WIDTH_TOLERANCE_MM = 160;
const TRUSTED_SEEDED_LAYER_MIN_CONFIRMATIONS = 3;
/*
 * Text-first discovery must never promote architectural geometry into ductwork.
 * A dimension note is often physically close to walls, beams, axes and text.
 * Those layers are context, not duct boundaries.
 */
const ARCHITECTURAL_SEED_LAYER_PATTERN = /(?:^|-)(?:PERET|WALL|GRINZ|BEAM|AXE|AXIS|TEXT|SCRIS|COTE|DIM|ARH|ARCH|DOOR|USA|USI|WINDOW|FERESTR|MOBIL|STRUCT)(?:-|$)/i;
const HVAC_SEED_LAYER_PATTERN = /(?:^|-)(?:IV|HVAC|VENT|DUCT|CANAL|TUB|AER|DESFUM|PRESUR|INTROD|EVAC|EXTR|AHU|CTA|SUPPLY|EXHAUST|FRESH)(?:-|$)/i;
/*
 * Unknown generic layers are still allowed when they are reasonably small.
 * This preserves support for Layer0/XREF-style drawings without letting a
 * 20,000-entity architectural wall layer become a duct network.
 */
const MAX_GENERIC_SEEDED_LAYER_ENTITIES = 600;
/*
 * Descoperire geometry-first a canalelor, independentă de atașarea la
 * echipamente.
 *
 * De ce există acest builder:
 * ConnectedSystemBuilder păstrează numai rețelele care au o componentă MEP
 * recunoscută atașată. Boundary-urile unui canal rectangular sunt însă deseori
 * fragmente independente. Dacă folosim numai MepSystem[], desenul poate conține
 * canale perfecte, iar lista de centerline-uri să fie goală.
 *
 * Strategia are două trepte:
 * 1. toate entitățile clasificate semantic drept network/duct sunt împerecheate
 *    pe layer, indiferent dacă au echipament atașat;
 * 2. dacă un proiect folosește layere generice/XREF, adnotările A×B devin seed:
 *    căutăm layere geometrice în vecinătatea lor, împerechem boundary-urile și
 *    păstrăm numai centerline-urile confirmate de proximitate + lățime A.
 *
 * Analiza este deja executată per PlanRegion, deci planurile/nivelurile nu se
 * amestecă între ele aici.
 */
export class DuctCenterlineDiscoveryBuilder {
    pairingBuilder;
    constructor(pairingBuilder = new DuctCenterlinePairingBuilder()) {
        this.pairingBuilder = pairingBuilder;
    }
    build(entities, annotations = []) {
        const geometry = entities.filter((entity) => GEOMETRY_TYPES.has(entity.type) &&
            entity.points.length >= 2);
        const networkCandidates = geometry.filter((entity) => entity.kind === "network");
        const networkLayers = new Set(networkCandidates.map((entity) => this.normalizeLayer(entity.layer)));
        const primary = this.buildForLayers(entities, geometry, networkLayers, false, annotations);
        const seededLayers = this.annotationSeedLayers(geometry, annotations);
        const geometryCountByLayer = new Map();
        for (const entity of geometry) {
            const layer = this.normalizeLayer(entity.layer);
            geometryCountByLayer.set(layer, (geometryCountByLayer.get(layer) ?? 0) + 1);
        }
        for (const layer of [...seededLayers]) {
            if (networkLayers.has(layer)) {
                seededLayers.delete(layer);
                continue;
            }
            if (!this.isEligibleSeedLayer(layer, geometryCountByLayer.get(layer) ?? 0)) {
                seededLayers.delete(layer);
            }
        }
        const seeded = this.buildForLayers(entities, geometry, seededLayers, true, annotations);
        return {
            candidateEntities: networkCandidates.length,
            layerGroups: networkLayers.size,
            seededLayerGroups: seededLayers.size,
            centerlines: this.deduplicate([
                ...primary,
                ...seeded,
            ]),
        };
    }
    merge(primary, discovered) {
        return this.deduplicate([
            ...primary,
            ...discovered,
        ]);
    }
    buildForLayers(allEntities, geometry, layerKeys, requireAnnotationConfirmation, annotations) {
        if (layerKeys.size === 0) {
            return [];
        }
        const byLayer = new Map();
        for (const entity of geometry) {
            const key = this.normalizeLayer(entity.layer);
            if (!layerKeys.has(key)) {
                continue;
            }
            const current = byLayer.get(key) ?? [];
            current.push(entity);
            byLayer.set(key, current);
        }
        const result = [];
        let groupIndex = 1;
        for (const [layerKey, group] of byLayer) {
            if (group.length < 2) {
                continue;
            }
            const systemId = `${requireAnnotationConfirmation ? "DUCT-SEED" : "DUCT-LAYER"}-${String(groupIndex++)
                .padStart(4, "0")}:${layerKey}`;
            const system = {
                id: systemId,
                components: [],
                nodes: [
                    {
                        id: `${systemId}:NODE`,
                        position: group[0]?.points[0] ??
                            {
                                x: 0,
                                y: 0,
                                z: 0,
                            },
                        entityIds: group.map((entity) => entity.id),
                    },
                ],
            };
            const centerlines = this.pairingBuilder.build(system, allEntities).centerlines;
            result.push(...centerlines);
        }
        if (requireAnnotationConfirmation) {
            return this.expandTrustedSeededLayers(result, annotations);
        }
        return result;
    }
    isEligibleSeedLayer(normalizedLayer, entityCount) {
        if (ARCHITECTURAL_SEED_LAYER_PATTERN.test(normalizedLayer)) {
            return false;
        }
        if (HVAC_SEED_LAYER_PATTERN.test(normalizedLayer)) {
            return true;
        }
        return (entityCount > 0 &&
            entityCount <=
                MAX_GENERIC_SEEDED_LAYER_ENTITIES);
    }
    annotationSeedLayers(geometry, annotations) {
        const result = new Set();
        if (annotations.length === 0) {
            return result;
        }
        for (const annotation of annotations) {
            const point = {
                x: annotation.x,
                y: annotation.y,
                z: annotation.z,
            };
            for (const entity of geometry) {
                if (this.distancePointToEntity(point, entity) >
                    ANNOTATION_SEED_DISTANCE_MM) {
                    continue;
                }
                result.add(this.normalizeLayer(entity.layer));
            }
        }
        return result;
    }
    expandTrustedSeededLayers(centerlines, annotations) {
        const confirmed = this.bestConfirmedByAnnotations(centerlines, annotations);
        const confirmationsBySystem = new Map();
        for (const centerline of confirmed) {
            confirmationsBySystem.set(centerline.systemId, (confirmationsBySystem.get(centerline.systemId) ?? 0) + 1);
        }
        const trustedSystems = new Set([...confirmationsBySystem.entries()]
            .filter(([, count]) => count >=
            TRUSTED_SEEDED_LAYER_MIN_CONFIRMATIONS)
            .map(([systemId]) => systemId));
        if (trustedSystems.size === 0) {
            return confirmed;
        }
        return this.deduplicate([
            ...confirmed,
            ...centerlines.filter((centerline) => trustedSystems.has(centerline.systemId)),
        ]);
    }
    bestConfirmedByAnnotations(centerlines, annotations) {
        const selected = [];
        for (const annotation of annotations) {
            let best;
            let bestScore = Number.POSITIVE_INFINITY;
            for (const centerline of centerlines) {
                const geometryDifference = Math.abs(centerline.widthMm -
                    annotation.widthMm);
                if (geometryDifference >
                    ANNOTATION_WIDTH_TOLERANCE_MM) {
                    continue;
                }
                const distance = this.distancePointToSegment({
                    x: annotation.x,
                    y: annotation.y,
                    z: annotation.z,
                }, centerline.start, centerline.end);
                if (distance >
                    ANNOTATION_CONFIRM_DISTANCE_MM) {
                    continue;
                }
                const score = distance /
                    ANNOTATION_CONFIRM_DISTANCE_MM +
                    geometryDifference /
                        ANNOTATION_WIDTH_TOLERANCE_MM;
                if (score < bestScore) {
                    best = centerline;
                    bestScore = score;
                }
            }
            if (best) {
                selected.push(best);
            }
        }
        return this.deduplicate(selected);
    }
    distancePointToEntity(point, entity) {
        let best = Number.POSITIVE_INFINITY;
        for (let index = 1; index < entity.points.length; index++) {
            const start = entity.points[index - 1];
            const end = entity.points[index];
            if (!start || !end) {
                continue;
            }
            best =
                Math.min(best, this.distancePointToSegment(point, start, end));
        }
        return best;
    }
    distancePointToSegment(point, start, end) {
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const lengthSquared = dx * dx + dy * dy;
        if (lengthSquared < 1e-9) {
            return Math.hypot(point.x - start.x, point.y - start.y);
        }
        const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx +
            (point.y - start.y) * dy) /
            lengthSquared));
        const projectedX = start.x + t * dx;
        const projectedY = start.y + t * dy;
        return Math.hypot(point.x - projectedX, point.y - projectedY);
    }
    normalizeLayer(layer) {
        return layer
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9ĂÂÎȘȚ]+/g, "-");
    }
    deduplicate(centerlines) {
        /*
         * =========================================================
         * DEDUPLICARE GEOMETRICĂ REALĂ
         * =========================================================
         *
         * Vechea implementare elimina numai centerline-uri cu aceleași
         * două capete rotunjite. Asta nu este suficient când aceeași
         * tubulatură este găsită de două surse:
         *
         * - semanticCenterlines;
         * - geometryDiscovery.
         *
         * Aceeași axă poate fi împărțită diferit de cei doi detectori.
         * De exemplu:
         *
         * semantic:    |------| |------|
         * discovery:   |--------------|
         *
         * Dacă păstrăm toate cele trei centerline-uri, lungimea de canal
         * este numărată de două ori.
         *
         * De aceea unim segmentele care:
         *
         * 1. sunt aproape paralele;
         * 2. sunt pe aceeași axă;
         * 3. au lățime geometrică compatibilă;
         * 4. se suprapun pe minimum 80% din segmentul mai scurt.
         *
         * Segmentele doar alăturate NU sunt unite aici. Ele rămân
         * separate și sunt tratate ulterior de DuctStraightRunBuilder.
         */
        const result = [];
        for (const candidate of centerlines) {
            let merged = candidate;
            let foundOverlap = true;
            while (foundOverlap) {
                foundOverlap =
                    false;
                for (let index = 0; index <
                    result.length; index++) {
                    const existing = result[index];
                    if (!existing ||
                        !this.samePhysicalCenterline(existing, merged)) {
                        continue;
                    }
                    merged =
                        this.mergePhysicalCenterlines(existing, merged);
                    result.splice(index, 1);
                    foundOverlap =
                        true;
                    break;
                }
            }
            result.push(merged);
        }
        return result;
    }
    samePhysicalCenterline(first, second) {
        const widthToleranceMm = Math.max(25, Math.max(first.widthMm, second.widthMm) *
            0.05);
        if (Math.abs(first.widthMm -
            second.widthMm) >
            widthToleranceMm) {
            return false;
        }
        const firstAxis = this.unitDirection(first.start, first.end);
        const secondAxis = this.unitDirection(second.start, second.end);
        if (!firstAxis ||
            !secondAxis) {
            return false;
        }
        const parallelDot = Math.min(1, Math.abs(firstAxis.x *
            secondAxis.x +
            firstAxis.y *
                secondAxis.y));
        const angleDifferenceDeg = Math.acos(parallelDot) *
            180 /
            Math.PI;
        if (angleDifferenceDeg >
            2) {
            return false;
        }
        /*
         * Aceeași axă trebuie să fie practic suprapusă.
         * 25 mm este suficient pentru erori CAD/pairing, dar nu
         * confundă două canale paralele distincte.
         */
        const lateralDistanceMm = Math.max(this.distancePointToInfiniteLine(second.start, first.start, firstAxis), this.distancePointToInfiniteLine(second.end, first.start, firstAxis));
        if (lateralDistanceMm >
            25) {
            return false;
        }
        const firstLength = Math.max(0, first.lengthMm);
        const secondStart = this.projectOnAxis(second.start, first.start, firstAxis);
        const secondEnd = this.projectOnAxis(second.end, first.start, firstAxis);
        const secondMin = Math.min(secondStart, secondEnd);
        const secondMax = Math.max(secondStart, secondEnd);
        const overlapMm = Math.max(0, Math.min(firstLength, secondMax) -
            Math.max(0, secondMin));
        const shorterLengthMm = Math.min(firstLength, Math.max(0, second.lengthMm));
        if (shorterLengthMm <
            1) {
            return false;
        }
        return (overlapMm /
            shorterLengthMm >=
            0.8);
    }
    mergePhysicalCenterlines(first, second) {
        const preferred = this.preferredCenterline(first, second);
        const axis = this.unitDirection(first.start, first.end);
        if (!axis) {
            return preferred;
        }
        const origin = first.start;
        const projections = [
            first.start,
            first.end,
            second.start,
            second.end,
        ].map((point) => this.projectOnAxis(point, origin, axis));
        const minimum = Math.min(...projections);
        const maximum = Math.max(...projections);
        const z = ((preferred.start.z ?? 0) +
            (preferred.end.z ?? 0)) /
            2;
        return {
            ...preferred,
            start: {
                x: origin.x +
                    axis.x *
                        minimum,
                y: origin.y +
                    axis.y *
                        minimum,
                z,
            },
            end: {
                x: origin.x +
                    axis.x *
                        maximum,
                y: origin.y +
                    axis.y *
                        maximum,
                z,
            },
            lengthMm: Math.max(0, maximum -
                minimum),
            boundaryEntityIds: {
                first: [
                    ...new Set([
                        ...first.boundaryEntityIds.first,
                        ...second.boundaryEntityIds.first,
                    ]),
                ],
                second: [
                    ...new Set([
                        ...first.boundaryEntityIds.second,
                        ...second.boundaryEntityIds.second,
                    ]),
                ],
            },
        };
    }
    preferredCenterline(first, second) {
        const firstIsDiscovery = this.isDiscoverySystem(first.systemId);
        const secondIsDiscovery = this.isDiscoverySystem(second.systemId);
        if (firstIsDiscovery !==
            secondIsDiscovery) {
            /*
             * Păstrăm identitatea sistemului semantic când există,
             * dar geometria va fi reuniunea celor două segmente.
             */
            return firstIsDiscovery
                ? second
                : first;
        }
        return first;
    }
    isDiscoverySystem(systemId) {
        return (systemId.startsWith("DUCT-LAYER-") ||
            systemId.startsWith("DUCT-SEED-"));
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
    projectOnAxis(point, origin, axis) {
        return ((point.x -
            origin.x) *
            axis.x +
            (point.y -
                origin.y) *
                axis.y);
    }
    distancePointToInfiniteLine(point, origin, axis) {
        const dx = point.x -
            origin.x;
        const dy = point.y -
            origin.y;
        return Math.abs(dx *
            -axis.y +
            dy *
                axis.x);
    }
}
//# sourceMappingURL=duct-centerline-discovery-builder.js.map