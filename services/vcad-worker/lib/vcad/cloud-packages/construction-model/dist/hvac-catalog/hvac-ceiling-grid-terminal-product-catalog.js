const numberParameter = (key, label, unit, required = false) => ({
    key,
    label,
    valueType: "number",
    unit,
    required,
    minimum: 0,
});
const enumParameter = (key, label, allowedValues) => ({
    key,
    label,
    valueType: "enum",
    required: false,
    allowedValues,
});
const commonParameters = [
    numberParameter("panelWidth", "Lățime placă", "mm", true),
    numberParameter("panelHeight", "Înălțime placă", "mm", true),
    numberParameter("grilleWidth", "Lățime utilă grilă", "mm", true),
    numberParameter("grilleHeight", "Înălțime utilă grilă", "mm", true),
    numberParameter("airflow", "Debit de aer", "m3/h"),
    numberParameter("pressureDrop", "Pierdere de presiune", "Pa"),
    numberParameter("noiseLevel", "Nivel de zgomot", "dB"),
    {
        key: "finishRal",
        label: "Culoare RAL",
        valueType: "string",
        required: false,
    },
    enumParameter("regulationAccessory", "Accesoriu de reglaj", [
        "none",
        "PBD",
        "OBD",
        "filter-access",
    ]),
    enumParameter("plenumType", "Tip plenum", [
        "none",
        "insulated",
        "uninsulated",
    ]),
];
const ceilingGridTerminal = (input) => ({
    id: input.id,
    code: input.code,
    name: input.name,
    description: input.description,
    discipline: "ventilation",
    kind: "terminal",
    category: "air-terminal",
    geometryShape: "rectangular",
    quantityUnit: "buc",
    parameters: [
        ...commonParameters,
        ...(input.parameters ??
            []),
    ],
    aliases: input.aliases,
    detectableFromCad: true,
    active: true,
});
/*
 * Anemostat în placă și Anemostat tavan casetat sunt deja
 * definite în HVAC_AIR_TERMINAL_PRODUCT_FAMILIES.
 * Aici sunt adăugate celelalte trei produse ale categoriei.
 */
export const HVAC_CEILING_GRID_TERMINAL_PRODUCT_FAMILIES = [
    ceilingGridTerminal({
        id: "vent.terminal.ceiling-grid-single-deflection-grille",
        code: "GVA 1D",
        name: "Grilă simplă deflexie tavan casetat",
        description: "Grilă din aluminiu cu un singur rând de lamele reglabile, montată în placă de tavan casetat 595 × 595 mm.",
        aliases: [
            "GVA 1D",
            "grilă simplă deflexie tavan casetat",
            "grilă un rând lamele 595x595",
        ],
        parameters: [
            numberParameter("deflectionRows", "Număr rânduri de lamele", "buc", true),
        ],
    }),
    ceilingGridTerminal({
        id: "vent.terminal.ceiling-grid-double-deflection-grille",
        code: "GVA 2D",
        name: "Grilă dublă deflexie tavan casetat",
        description: "Grilă din aluminiu cu două rânduri de lamele reglabile, orizontale și verticale, montată în placă de tavan casetat 595 × 595 mm.",
        aliases: [
            "GVA 2D",
            "grilă dublă deflexie tavan casetat",
            "grilă două rânduri lamele 595x595",
        ],
        parameters: [
            numberParameter("deflectionRows", "Număr rânduri de lamele", "buc", true),
        ],
    }),
    ceilingGridTerminal({
        id: "vent.terminal.ceiling-grid-eggcrate-grille",
        code: "GVA EC",
        name: "Grilă Eggcrate tavan casetat",
        description: "Grilă cu caroiaj fix de 12 × 12 mm dispus la 45°, montată în placă de tavan casetat 595 × 595 mm.",
        aliases: [
            "GVA EC",
            "grilă eggcrate tavan casetat",
            "grilă fagure 595x595",
        ],
        parameters: [
            numberParameter("cellWidth", "Lățime celulă caroiaj", "mm", true),
            numberParameter("cellHeight", "Înălțime celulă caroiaj", "mm", true),
            {
                key: "cellAngle",
                label: "Unghi caroiaj",
                valueType: "number",
                unit: "grade",
                required: true,
                minimum: 0,
                maximum: 90,
            },
        ],
    }),
];
//# sourceMappingURL=hvac-ceiling-grid-terminal-product-catalog.js.map