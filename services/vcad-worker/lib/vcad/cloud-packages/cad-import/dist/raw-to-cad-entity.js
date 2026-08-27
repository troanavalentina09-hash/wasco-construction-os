const supportedTypes = new Set([
    "line",
    "polyline",
    "arc",
    "circle",
    "ellipse",
    "block",
    "text",
    "unknown",
]);
function normalizeType(type) {
    const normalized = type.toLowerCase();
    if (normalized === "mtext" || normalized === "attrib" || normalized === "attdef") {
        return "text";
    }
    if (normalized === "insert") {
        return "block";
    }
    if (normalized === "lwpolyline") {
        return "polyline";
    }
    if (supportedTypes.has(normalized)) {
        return normalized;
    }
    return "unknown";
}
export function rawToCadEntity(entity) {
    return {
        id: entity.id,
        type: normalizeType(entity.type),
        kind: "unknown",
        layer: entity.layer,
        points: entity.points.map((point) => ({
            x: point.x,
            y: point.y,
            z: point.z,
        })),
        metadata: {
            ...entity.properties,
            rawType: entity.type,
            ...(entity.closed !== undefined
                ? { closed: entity.closed }
                : {}),
            ...(entity.radius !== undefined
                ? { radius: entity.radius }
                : {}),
            ...(entity.rotation !== undefined
                ? { rotation: entity.rotation }
                : {}),
            ...(entity.text !== undefined
                ? { text: entity.text }
                : {}),
            ...(entity.blockName !== undefined
                ? { blockName: entity.blockName }
                : {}),
        },
    };
}
export function rawToCadEntities(entities) {
    return entities.map(rawToCadEntity);
}
//# sourceMappingURL=raw-to-cad-entity.js.map