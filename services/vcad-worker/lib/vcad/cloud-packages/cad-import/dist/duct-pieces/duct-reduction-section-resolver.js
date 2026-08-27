const DEFAULT_MIN_OWNERSHIP_CONFIDENCE = 0.45;
const DEFAULT_MIN_ANNOTATION_CONFIDENCE = 0.55;
export class DuctReductionSectionResolver {
    minOwnershipConfidence;
    minAnnotationConfidence;
    constructor(options = {}) {
        this.minOwnershipConfidence =
            options.minOwnershipConfidence ??
                DEFAULT_MIN_OWNERSHIP_CONFIDENCE;
        this.minAnnotationConfidence =
            options.minAnnotationConfidence ??
                DEFAULT_MIN_ANNOTATION_CONFIDENCE;
    }
    resolve(zone, ownerships, annotations) {
        const annotationById = new Map(annotations.map((annotation) => [
            annotation.id,
            annotation,
        ]));
        const candidates = [];
        for (const ownership of ownerships) {
            if (ownership.ownerZoneId !==
                zone.id) {
                continue;
            }
            if (ownership.systemId !==
                zone.systemId) {
                continue;
            }
            if (ownership.confidence <
                this.minOwnershipConfidence) {
                continue;
            }
            const annotation = annotationById.get(ownership.annotationId);
            if (!annotation) {
                continue;
            }
            if (annotation.confidence <
                this.minAnnotationConfidence) {
                continue;
            }
            /*
             * IMPORTANT:
             * Nu folosim diferența dintre
             * geometryWidth și annotation.width
             * ca filtru.
             *
             * Dimensiunea nominală vine
             * din anotație.
             */
            const score = ownership.lateralDistanceMm *
                2.5 +
                Math.abs(ownership.longitudinalDistanceMm) *
                    0.08 +
                ownership.distanceMm *
                    0.5 -
                ownership.confidence *
                    700 -
                annotation.confidence *
                    400;
            candidates.push({
                annotation,
                ownership,
                score,
            });
        }
        candidates.sort((first, second) => first.score -
            second.score);
        const best = candidates[0];
        if (!best) {
            return undefined;
        }
        const second = candidates[1];
        const ambiguityConfidence = second
            ? this.calculateAmbiguityConfidence(best.score, second.score)
            : 1;
        const confidence = Number(Math.min(0.98, best.annotation.confidence *
            0.4 +
            best.ownership.confidence *
                0.45 +
            ambiguityConfidence *
                0.15).toFixed(3));
        return {
            widthMm: best.annotation.widthMm,
            heightMm: best.annotation.heightMm,
            annotationId: best.annotation.id,
            annotationLayer: best.annotation.layer,
            ownerZoneId: best.ownership.ownerZoneId,
            ownerCenterlineId: best.ownership.ownerCenterlineId,
            distanceMm: best.ownership.distanceMm,
            confidence,
            evidence: [
                "section-zone-annotation",
                `zone:${zone.id}`,
                `centerline:${best.ownership.ownerCenterlineId}`,
                `annotation:${best.annotation.id}`,
                `dimension:${best.annotation.widthMm}x${best.annotation.heightMm}`,
                `ownership-confidence:${best.ownership.confidence}`,
                `annotation-confidence:${best.annotation.confidence}`,
                `lateral-distance:${Math.round(best.ownership.lateralDistanceMm)}mm`,
                `longitudinal-distance:${Math.round(best.ownership.longitudinalDistanceMm)}mm`,
            ],
        };
    }
    calculateAmbiguityConfidence(bestScore, secondScore) {
        const difference = secondScore -
            bestScore;
        if (difference <=
            0) {
            return 0;
        }
        return Math.min(1, difference /
            1200);
    }
}
//# sourceMappingURL=duct-reduction-section-resolver.js.map