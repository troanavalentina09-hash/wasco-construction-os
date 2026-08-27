const diameter = (key = "diameter", label = "Diametru") => ({
    key,
    label,
    valueType: "number",
    unit: "mm",
    required: true,
    minimum: 4,
});
const length = {
    key: "length",
    label: "Lungime",
    valueType: "number",
    unit: "mm",
    required: true,
    minimum: 0,
};
const pipeFamily = (id, code, name, category, kind, parameters, aliases) => ({
    id,
    code,
    name,
    discipline: category ===
        "condensate-pipe" ||
        category ===
            "condensate-fitting"
        ? "condensate"
        : "refrigeration",
    kind,
    category,
    geometryShape: "linear",
    quantityUnit: kind ===
        "pipe"
        ? "m"
        : "buc",
    parameters,
    aliases,
    detectableFromCad: true,
    active: true,
});
export const HVAC_PIPE_PRODUCT_FAMILIES = [
    pipeFamily("refrigeration.copper-pipe", "CU-RD", "Țeavă cupru frigorifică", "refrigerant-pipe", "pipe", [
        diameter(),
        length,
    ], [
        "țeavă cupru",
        "cupru frigorific",
        "conductă freon",
        "refrigerant pipe",
    ]),
    pipeFamily("refrigeration.copper-elbow", "CU-COT", "Cot cupru frigorific", "refrigerant-fitting", "pipe-fitting", [
        diameter(),
    ], [
        "cot cupru",
        "cot freon",
    ]),
    pipeFamily("refrigeration.copper-tee", "CU-TEU", "Teu cupru frigorific", "refrigerant-fitting", "pipe-fitting", [
        diameter("diameter1", "Diametru principal"),
        diameter("diameter2", "Diametru ramificație"),
    ], [
        "teu cupru",
        "teu freon",
    ]),
    pipeFamily("refrigeration.copper-reducer", "CU-RED", "Reducție cupru frigorifică", "refrigerant-fitting", "pipe-fitting", [
        diameter("diameter1", "Diametru intrare"),
        diameter("diameter2", "Diametru ieșire"),
    ], [
        "reducție cupru",
        "reducție freon",
    ]),
    pipeFamily("condensate.straight-pipe", "COND-RD", "Țeavă condens", "condensate-pipe", "pipe", [
        diameter(),
        length,
    ], [
        "țeavă condens",
        "conductă condens",
        "condensate pipe",
    ]),
    pipeFamily("condensate.elbow", "COND-COT", "Cot pentru condens", "condensate-fitting", "pipe-fitting", [
        diameter(),
    ], [
        "cot condens",
    ]),
    pipeFamily("condensate.tee", "COND-TEU", "Teu pentru condens", "condensate-fitting", "pipe-fitting", [
        diameter("diameter1", "Diametru principal"),
        diameter("diameter2", "Diametru ramificație"),
    ], [
        "teu condens",
    ]),
];
//# sourceMappingURL=hvac-pipe-product-catalog.js.map