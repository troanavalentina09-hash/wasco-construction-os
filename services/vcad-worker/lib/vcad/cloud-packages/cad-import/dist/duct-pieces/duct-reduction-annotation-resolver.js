const DIMENSION_REGEX = /\b(\d{2,4})\s*[xX×]\s*(\d{2,4})\b/;
const MIN_DIMENSION_MM = 100;
const MAX_DIMENSION_MM = 3000;
const MAX_OUTWARD_DISTANCE_MM = 12000;
const MAX_LATERAL_OFFSET_MM = 1500;
export class DuctReductionAnnotationResolver {
    resolveSection(_shape, targetCenterline, sectionCenter, oppositeSectionCenter, entities) {
        const annotations = this.extractAnnotations(entities);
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
        /*
         * Din piesă spre tronsonul
         * pentru care căutăm dimensiunea.
         */
        const outward = {
            x: -transitionVector.x /
                transitionLength,
            y: -transitionVector.y /
                transitionLength,
        };
        const targetDirection = this.unitDirection(targetCenterline.start, targetCenterline.end);
        if (!targetDirection) {
            return undefined;
        }
        const normal = {
            x: -targetDirection.y,
            y: targetDirection.x,
        };
        const candidates = annotations
            .map((annotation) => {
            const vector = {
                x: annotation.position.x -
                    sectionCenter.x,
                y: annotation.position.y -
                    sectionCenter.y,
            };
            const outwardDistance = vector.x *
                outward.x +
                vector.y *
                    outward.y;
            /*
             * Nu acceptăm anotații
             * aflate dincolo de reducție.
             */
            if (outwardDistance <
                -100 ||
                outwardDistance >
                    MAX_OUTWARD_DISTANCE_MM) {
                return undefined;
            }
            const lateralOffset = Math.abs(vector.x *
                normal.x +
                vector.y *
                    normal.y);
            if (lateralOffset >
                MAX_LATERAL_OFFSET_MM) {
                return undefined;
            }
            /*
             * width geometric = indiciu,
             * NU filtru eliminatoriu.
             */
            const geometryDifference = Math.abs(targetCenterline.widthMm -
                annotation.widthMm);
            const score = Math.max(0, outwardDistance) *
                0.25 +
                lateralOffset *
                    1.0 +
                geometryDifference *
                    0.4 -
                annotation.confidence *
                    500;
            return {
                annotation,
                outwardDistance: Math.max(0, outwardDistance),
                lateralOffset,
                geometryDifference,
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
                MAX_OUTWARD_DISTANCE_MM);
        const lateralQuality = 1 -
            Math.min(1, best.lateralOffset /
                MAX_LATERAL_OFFSET_MM);
        const geometryQuality = 1 -
            Math.min(1, best.geometryDifference /
                500);
        const confidence = Number(Math.min(0.86, best.annotation.confidence *
            0.5 +
            distanceQuality *
                0.2 +
            lateralQuality *
                0.15 +
            geometryQuality *
                0.15).toFixed(3));
        return {
            widthMm: best.annotation.widthMm,
            heightMm: best.annotation.heightMm,
            annotationId: best.annotation.id,
            annotationLayer: best.annotation.layer,
            distanceMm: best.outwardDistance,
            lateralOffsetMm: best.lateralOffset,
            confidence,
        };
    }
    extractAnnotations(entities) {
        const result = [];
        for (const entity of entities) {
            const entityType = String(entity.type).toUpperCase();
            if (entityType !==
                "TEXT" &&
                entityType !==
                    "MTEXT") {
                continue;
            }
            const text = this.getEntityText(entity);
            if (!text) {
                continue;
            }
            const normalizedText = text
                .trim()
                .toUpperCase();
            const isAccessoryLabel = normalizedText.startsWith("GI-") ||
                normalizedText.startsWith("GA-") ||
                normalizedText.startsWith("VD-") ||
                normalizedText.startsWith("VA-") ||
                normalizedText.startsWith("BR ");
            if (isAccessoryLabel) {
                continue;
            }
            /*
             * Important:
             * un text poate conține și alte valori,
             * ex. "10000, 700x450".
             */
            const match = text.match(DIMENSION_REGEX);
            const isDuctCalculationLabel = normalizedText.includes("QV=") ||
                normalizedText.includes("CI=") ||
                normalizedText.includes("V=");
            if (!match) {
                continue;
            }
            const widthMm = Number(match[1]);
            const heightMm = Number(match[2]);
            if (!Number.isFinite(widthMm) ||
                !Number.isFinite(heightMm)) {
                continue;
            }
            if (widthMm <
                MIN_DIMENSION_MM ||
                widthMm >
                    MAX_DIMENSION_MM ||
                heightMm <
                    MIN_DIMENSION_MM ||
                heightMm >
                    MAX_DIMENSION_MM) {
                continue;
            }
            const position = this.getEntityPosition(entity);
            if (!position) {
                continue;
            }
            const layer = entity.layer ??
                "";
            const normalizedLayer = layer.toUpperCase();
            /*
             * Nu filtrăm complet după layer:
             * DWG-ul conține dimensiuni și pe
             * alte layere.
             */
            const confidence = isDuctCalculationLabel
                ? 0.98
                : normalizedLayer.includes("TUBULATURA")
                    ? 0.9
                    : normalizedLayer.includes("TEXT")
                        ? 0.75
                        : 0.55;
            result.push({
                id: entity.id,
                layer,
                position,
                widthMm,
                heightMm,
                confidence,
            });
        }
        return result;
    }
    getEntityText(entity) {
        const candidate = entity;
        const text = candidate.metadata?.text;
        if (typeof text ===
            "string") {
            return text;
        }
        return undefined;
    }
    getEntityPosition(entity) {
        const point = entity.points?.[0];
        if (!point) {
            return undefined;
        }
        return point;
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
}
//# sourceMappingURL=duct-reduction-annotation-resolver.js.map