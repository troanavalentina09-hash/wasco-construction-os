const positiveLayerHints = [
    "DUCT",
    "TUBULATURA",
    "DVM",
    "HVAC",
    "VENT",
    "GRILA",
    "CLAPETA",
    "PLENUM",
    "MEP",
];
const negativeLayerHints = [
    "TEXT",
    "GRID",
    "AXE",
    "HATCH",
    "FURNITURE",
    "ELEVATION",
    "WIN_DOOR",
    "CONCRETE",
    "STRUCTURA",
];
function normalize(value) {
    return value.toUpperCase();
}
function containsAny(value, hints) {
    return hints.some((hint) => value.includes(hint));
}
export function selectCadCandidates(entities) {
    const candidates = [];
    const rejected = [];
    for (const entity of entities) {
        const layer = normalize(entity.layer);
        const positive = containsAny(layer, positiveLayerHints);
        const negative = containsAny(layer, negativeLayerHints);
        if (positive && !negative) {
            candidates.push(entity);
        }
        else {
            rejected.push(entity);
        }
    }
    return {
        candidates,
        rejected,
    };
}
//# sourceMappingURL=candidate-selector.js.map