const MAX_DISTANCE_MM = 2200;
const MAX_GENERIC_TEXT_DISTANCE_MM = 1500;
const AMBIGUITY_SCORE_MARGIN = 0.05;
const PERFORMANCE_DUCT_LABEL_PATTERN = /(?:(?:\d+(?:[.,]\d+)?\s*m\s*\/\s*s)|(?:Q\s*=\s*)?(?:[1-9]\d{2,5})\s*(?:m3|m³|mc)\s*\/\s*h).*?\b\d{2,4}\s*[xX×]\s*\d{2,4}\b/i;
const EMBEDDED_DUCT_LABEL_PATTERN = /^(?:[A-ZĂÂÎȘȚ]{1,4}\d{1,3}\s+)?[1-9]\d{2,5}\s*,\s*\d{2,4}\s*[xX×]\s*\d{2,4}(?:\s+X)?\s*$/i;
const STANDALONE_DIMENSION_PATTERN = /^\s*\d{2,4}\s*[xX×]\s*\d{2,4}\s*$/i;
export class DuctStraightRunDimensionResolver {
    resolve(runs, centerlines, annotations, entities) {
        const centerlineById = new Map(centerlines.map((centerline) => [
            centerline.id,
            centerline,
        ]));
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const result = [];
        for (const run of runs) {
            const runLayers = this.getRunLayers(run, centerlineById, entityById);
            const runParentBlockIds = this.getRunParentBlockIds(run, centerlineById, entityById);
            const candidates = [];
            for (const annotation of annotations) {
                const normalizedText = this.normalizeText(annotation.rawText);
                const standaloneDimension = annotation.sourceKind ===
                    "standalone-dimension" ||
                    STANDALONE_DIMENSION_PATTERN.test(normalizedText);
                const performanceLabel = annotation.sourceKind ===
                    "performance-label" ||
                    PERFORMANCE_DUCT_LABEL_PATTERN.test(normalizedText);
                const embeddedLabel = annotation.sourceKind ===
                    "embedded-label" ||
                    EMBEDDED_DUCT_LABEL_PATTERN.test(normalizedText);
                const annotationLayer = this.normalizeLayer(annotation.layer);
                const layerCompatible = runLayers.some((runLayer) => this.layersCompatible(runLayer, annotationLayer));
                const sameParentBlock = Boolean(annotation.parentBlockId &&
                    runParentBlockIds.has(annotation.parentBlockId));
                const distanceMm = this.distancePointToSegment({
                    x: annotation.x,
                    y: annotation.y,
                    z: annotation.z,
                }, run.start, run.end);
                if (distanceMm >
                    MAX_DISTANCE_MM) {
                    continue;
                }
                /*
                 * TEXT-FIRST
                 *
                 * Un text simplu:
                 *
                 * 400x300
                 * 500x250
                 * 750x550
                 *
                 * este informație validă din proiect chiar dacă
                 * se află pe layerul "text".
                 *
                 * Layerul nu mai este o condiție obligatorie.
                 */
                const genericTextAccepted = standaloneDimension &&
                    (sameParentBlock ||
                        distanceMm <=
                            MAX_GENERIC_TEXT_DISTANCE_MM);
                if (!layerCompatible &&
                    !sameParentBlock &&
                    !performanceLabel &&
                    !embeddedLabel &&
                    !genericTextAccepted) {
                    continue;
                }
                /*
                 * Geometria este utilizată ca VALIDARE,
                 * nu ca sursă autoritară pentru A×B.
                 */
                const geometryDifferenceMm = Math.abs(run.geometryWidthMm -
                    annotation.widthMm);
                /*
                 * Evităm totuși asocierile complet absurde.
                 *
                 * Exemplu:
                 * text 400x300 lângă o geometrie de 2000 mm.
                 */
                const geometryToleranceMm = Math.max(200, Math.min(700, annotation.widthMm *
                    0.5));
                if (geometryDifferenceMm >
                    geometryToleranceMm) {
                    continue;
                }
                const distanceScore = distanceMm /
                    MAX_DISTANCE_MM;
                const geometryScore = geometryDifferenceMm /
                    geometryToleranceMm;
                const layerPenalty = layerCompatible
                    ? 0
                    : 0.06;
                const sameBlockBonus = sameParentBlock
                    ? -0.1
                    : 0;
                const semanticBonus = performanceLabel
                    ? -0.08
                    : embeddedLabel
                        ? -0.05
                        : 0;
                /*
                 * Scor mai mic = asociere mai bună.
                 *
                 * Poziția are prioritate.
                 * Geometria confirmă.
                 */
                const score = distanceScore *
                    0.58 +
                    geometryScore *
                        0.42 +
                    layerPenalty +
                    sameBlockBonus +
                    semanticBonus;
                candidates.push({
                    annotation,
                    distanceMm,
                    geometryDifferenceMm,
                    score,
                    sameParentBlock,
                    layerCompatible,
                });
            }
            candidates.sort((first, second) => first.score -
                second.score);
            const best = candidates[0];
            const second = candidates[1];
            if (!best) {
                continue;
            }
            /*
             * Dacă două DIMENSIUNI DIFERITE sunt aproape
             * la fel de plauzibile, nu alegem arbitrar.
             *
             * Exemplu:
             * 400x300 și 600x300 sunt la aceeași distanță.
             */
            if (second &&
                second.score -
                    best.score <=
                    AMBIGUITY_SCORE_MARGIN &&
                (second.annotation.widthMm !==
                    best.annotation.widthMm ||
                    second.annotation.heightMm !==
                        best.annotation.heightMm) &&
                !(best.sameParentBlock &&
                    !second.sameParentBlock)) {
                continue;
            }
            const confidence = this.calculateConfidence(best.distanceMm, best.geometryDifferenceMm, best.annotation, best.sameParentBlock, best.layerCompatible);
            result.push({
                ...run,
                /*
                 * IMPORTANT:
                 * A și B vin DIN TEXTUL PLANULUI.
                 */
                widthMm: best.annotation.widthMm,
                heightMm: best.annotation.heightMm,
                annotationId: best.annotation.id,
                dimensionSource: "annotation",
                distanceMm: best.distanceMm,
                confidence,
            });
        }
        return result;
    }
    getRunLayers(run, centerlineById, entityById) {
        const layers = new Set();
        for (const centerlineId of run.centerlineIds) {
            const centerline = centerlineById.get(centerlineId);
            if (!centerline) {
                continue;
            }
            for (const entityId of centerline
                .sourceEntityIds) {
                const layer = entityById.get(entityId)?.layer;
                if (layer) {
                    layers.add(this.normalizeLayer(layer));
                }
            }
        }
        return [
            ...layers,
        ];
    }
    getRunParentBlockIds(run, centerlineById, entityById) {
        const ids = new Set();
        for (const centerlineId of run.centerlineIds) {
            const centerline = centerlineById.get(centerlineId);
            if (!centerline) {
                continue;
            }
            for (const entityId of centerline
                .sourceEntityIds) {
                const entity = entityById.get(entityId);
                const value = entity?.metadata
                    .parentBlockId;
                if (typeof value ===
                    "string" &&
                    value) {
                    ids.add(value);
                }
            }
        }
        return ids;
    }
    normalizeLayer(layer) {
        return layer
            .toUpperCase()
            .replace(/-TEXT$/i, "")
            .replace(/\$[^$]*\$/g, "")
            .trim();
    }
    layersCompatible(first, second) {
        if (!first ||
            !second) {
            return false;
        }
        if (first ===
            second) {
            return true;
        }
        return (first.includes(second) ||
            second.includes(first));
    }
    normalizeText(text) {
        return text
            .replace(/\\P/gi, " ")
            .replace(/\\[A-Z][^;]*;/gi, " ")
            .replace(/[{}]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }
    calculateConfidence(distanceMm, geometryDifferenceMm, annotation, sameParentBlock, layerCompatible) {
        const geometryToleranceMm = Math.max(200, Math.min(700, annotation.widthMm *
            0.5));
        const distanceQuality = 1 -
            Math.min(1, distanceMm /
                MAX_DISTANCE_MM);
        const geometryQuality = 1 -
            Math.min(1, geometryDifferenceMm /
                geometryToleranceMm);
        const contextBonus = (sameParentBlock
            ? 0.08
            : 0) +
            (layerCompatible
                ? 0.04
                : 0);
        return Number(Math.max(0.45, Math.min(annotation.confidence, 0.48 *
            distanceQuality +
            0.38 *
                geometryQuality +
            0.14 +
            contextBonus)).toFixed(3));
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
            t * dx;
        const projectedY = start.y +
            t * dy;
        return Math.hypot(point.x -
            projectedX, point.y -
            projectedY);
    }
}
//# sourceMappingURL=duct-straight-run-dimension-resolver.js.map