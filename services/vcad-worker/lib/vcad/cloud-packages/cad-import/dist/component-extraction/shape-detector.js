export class ShapeDetector {
    detect(entities) {
        if (entities.length === 0) {
            return "unknown";
        }
        const types = new Set(entities.map((entity) => entity.type));
        if (types.size === 1 &&
            types.has("circle")) {
            return "circle";
        }
        if (entities.length === 1) {
            const entity = entities[0];
            if (entity.type ===
                "polyline") {
                return this.detectPolylineShape(entity);
            }
            if (entity.type ===
                "line") {
                return "polyline";
            }
        }
        if (types.size > 1) {
            return "mixed";
        }
        if (types.has("polyline")) {
            return "polygon";
        }
        if (types.has("line")) {
            return "mixed";
        }
        return "unknown";
    }
    detectPolylineShape(entity) {
        const closed = entity.metadata.closed ===
            true;
        if (!closed) {
            return "polyline";
        }
        const pointCount = entity.points.length;
        if (pointCount === 4 ||
            pointCount === 5) {
            return "rectangle";
        }
        return "polygon";
    }
}
//# sourceMappingURL=shape-detector.js.map