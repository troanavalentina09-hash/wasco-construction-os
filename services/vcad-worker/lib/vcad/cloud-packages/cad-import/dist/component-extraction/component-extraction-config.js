const DEFAULT_RULE = {
    proximityDistance: 500,
};
const RULES = new Map([
    [
        "vrv-indoor-unit",
        {
            proximityDistance: 500,
        },
    ],
]);
export function getComponentExtractionRule(componentType) {
    if (!componentType) {
        return DEFAULT_RULE;
    }
    return (RULES.get(componentType) ??
        DEFAULT_RULE);
}
//# sourceMappingURL=component-extraction-config.js.map