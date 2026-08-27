const MAX_DISTANCE_MM = 2400;
const MAX_NEARBY_STANDALONE_DISTANCE_MM = 900;
const MAX_SAME_LAYER_GEOMETRY_DIFFERENCE_MM = 300;
const MAX_EXPLICIT_CROSS_LAYER_GEOMETRY_DIFFERENCE_MM = 250;
const MAX_SAME_BLOCK_GEOMETRY_DIFFERENCE_MM = 350;
const MAX_NEARBY_STANDALONE_GEOMETRY_DIFFERENCE_MM = 180;
const AMBIGUITY_SCORE_MARGIN = 0.035;
const EXPLICIT_DUCT_LABEL_PATTERN = /^(?:[A-ZĂÂÎȘȚ]{1,4}\d{1,3}\s+)?[1-9]\d{2,5}\s*,\s*\d{2,4}\s*[xX×]\s*\d{2,4}(?:\s+X)?\s*$/i;
const PERFORMANCE_DUCT_LABEL_PATTERN = /(?:(?:\d+(?:[.,]\d+)?\s*m\s*\/\s*s)|(?:Q\s*=\s*)?(?:[1-9]\d{2,5})\s*(?:m3|m³|mc)\s*\/\s*h).*?\b\d{2,4}\s*[xX×]\s*\d{2,4}\b/i;
const STANDALONE_DIMENSION_PATTERN = /^\s*\d{2,4}\s*[xX×]\s*\d{2,4}\s*$/i;
export class DuctDimensionAssociator {
    associate(centerlines, annotations, entities) {
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const result = [];
        for (const centerline of centerlines) {
            const sourceEntities = centerline
                .sourceEntityIds
                .map((id) => entityById.get(id))
                .filter((entity) => Boolean(entity));
            const centerlineLayers = new Set(sourceEntities.map((entity) => this.normalizeLayer(entity.layer)));
            const centerlineParentBlockIds = new Set(sourceEntities
                .map((entity) => this.readParentBlockId(entity))
                .filter((value) => Boolean(value)));
            const candidates = [];
            for (const annotation of annotations) {
                const distance = this.distancePointToSegment({
                    x: annotation.x,
                    y: annotation.y,
                    z: annotation.z,
                }, centerline.start, centerline.end);
                if (distance >
                    MAX_DISTANCE_MM) {
                    continue;
                }
                const annotationLayer = this.normalizeLayer(annotation.layer);
                const layerCompatible = [...centerlineLayers]
                    .some((layer) => this.layersCompatible(layer, annotationLayer));
                const sameParentBlock = Boolean(annotation.parentBlockId &&
                    centerlineParentBlockIds.has(annotation.parentBlockId));
                const explicitCrossLayer = this.isExplicitDuctLabel(annotation.rawText);
                const standaloneDimension = annotation.sourceKind ===
                    "standalone-dimension" ||
                    this.isStandaloneDimension(annotation.rawText);
                const nearbyStandalone = standaloneDimension &&
                    distance <=
                        MAX_NEARBY_STANDALONE_DISTANCE_MM;
                /*
                 * Text-first:
                 * A×B poate fi asociat cu geometria chiar dacă
                 * textul și canalul sunt pe layere diferite.
                 */
                const layerIndependent = !layerCompatible &&
                    (explicitCrossLayer ||
                        (standaloneDimension &&
                            sameParentBlock) ||
                        nearbyStandalone);
                if (!layerCompatible &&
                    !layerIndependent) {
                    continue;
                }
                const geometryDifference = Math.abs(centerline.widthMm -
                    annotation.widthMm);
                const maximumGeometryDifference = layerCompatible
                    ? MAX_SAME_LAYER_GEOMETRY_DIFFERENCE_MM
                    : sameParentBlock &&
                        standaloneDimension
                        ? MAX_SAME_BLOCK_GEOMETRY_DIFFERENCE_MM
                        : explicitCrossLayer
                            ? MAX_EXPLICIT_CROSS_LAYER_GEOMETRY_DIFFERENCE_MM
                            : MAX_NEARBY_STANDALONE_GEOMETRY_DIFFERENCE_MM;
                if (geometryDifference >
                    maximumGeometryDifference) {
                    continue;
                }
                const distanceScore = distance /
                    MAX_DISTANCE_MM;
                const geometryScore = geometryDifference /
                    maximumGeometryDifference;
                const layerPenalty = layerCompatible
                    ? 0
                    : 0.06;
                const sameBlockBonus = sameParentBlock
                    ? -0.14
                    : 0;
                const explicitTextBonus = annotation.sourceKind ===
                    "performance-label"
                    ? -0.12
                    : annotation.sourceKind ===
                        "embedded-label"
                        ? -0.08
                        : 0;
                /*
                 * Cu cât scorul este mai mic,
                 * cu atât asocierea este mai bună.
                 */
                const score = distanceScore *
                    0.62 +
                    geometryScore *
                        0.38 +
                    layerPenalty +
                    sameBlockBonus +
                    explicitTextBonus;
                const baseConfidence = this.confidence(distance, geometryDifference, maximumGeometryDifference);
                const contextFactor = sameParentBlock
                    ? 1
                    : layerIndependent
                        ? 0.92
                        : 0.97;
                candidates.push({
                    assignment: {
                        centerlineId: centerline.id,
                        systemId: centerline.systemId,
                        annotationId: annotation.id,
                        annotationLayer: annotation.layer,
                        widthMm: annotation.widthMm,
                        heightMm: annotation.heightMm,
                        distanceMm: distance,
                        geometryWidthMm: centerline.widthMm,
                        geometryDifferenceMm: geometryDifference,
                        confidence: Number(Math.min(annotation.confidence, baseConfidence *
                            contextFactor).toFixed(3)),
                    },
                    score,
                    layerIndependent,
                    sameParentBlock,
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
             * Dacă două texte sunt practic la fel de plauzibile,
             * nu alegem arbitrar.
             *
             * Excepție:
             * primul aparține aceluiași block/XREF cu geometria.
             */
            if (second &&
                second.score -
                    best.score <=
                    AMBIGUITY_SCORE_MARGIN &&
                !(best.sameParentBlock &&
                    !second.sameParentBlock)) {
                continue;
            }
            result.push(best.assignment);
        }
        return result;
    }
    normalizeLayer(layer) {
        return layer
            .toUpperCase()
            .replace(/-TEXT$/i, "")
            .replace(/\$[^$]*\$/g, "")
            .trim();
    }
    layersCompatible(geometryLayer, annotationLayer) {
        if (geometryLayer ===
            annotationLayer) {
            return true;
        }
        return (geometryLayer.includes(annotationLayer) ||
            annotationLayer.includes(geometryLayer));
    }
    readParentBlockId(entity) {
        const value = entity.metadata
            .parentBlockId;
        return typeof value ===
            "string"
            ? value
            : undefined;
    }
    isExplicitDuctLabel(text) {
        const normalized = this.normalizeText(text);
        return (EXPLICIT_DUCT_LABEL_PATTERN.test(normalized) ||
            PERFORMANCE_DUCT_LABEL_PATTERN.test(normalized));
    }
    isStandaloneDimension(text) {
        return STANDALONE_DIMENSION_PATTERN.test(this.normalizeText(text));
    }
    normalizeText(text) {
        return text
            .replace(/\\P/gi, " ")
            .replace(/\\[A-Z][^;]*;/gi, " ")
            .replace(/[{}]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }
    confidence(distance, geometryDifference, maximumGeometryDifference) {
        const distanceQuality = 1 -
            Math.min(1, distance /
                MAX_DISTANCE_MM);
        const geometryQuality = 1 -
            Math.min(1, geometryDifference /
                maximumGeometryDifference);
        return Number((distanceQuality *
            0.62 +
            geometryQuality *
                0.38).toFixed(3));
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
//# sourceMappingURL=duct-dimension-associator.js.map