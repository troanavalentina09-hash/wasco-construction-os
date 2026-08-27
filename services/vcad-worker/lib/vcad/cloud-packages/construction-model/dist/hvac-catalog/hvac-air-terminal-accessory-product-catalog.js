const numberParameter = (key, label, required = true, unit = "mm") => ({
    key,
    label,
    valueType: "number",
    unit,
    required,
    minimum: 0,
});
const enumParameter = (key, label, allowedValues, required = true) => ({
    key,
    label,
    valueType: "enum",
    required,
    allowedValues,
});
const width = numberParameter("width", "Lățime");
const height = numberParameter("height", "Înălțime");
const depth = numberParameter("depth", "Adâncime");
const airTerminalAccessory = (input) => ({
    id: input.id,
    code: input.code,
    name: input.name,
    description: input.description,
    discipline: "installation",
    kind: "accessory",
    category: "air-terminal",
    geometryShape: "rectangular",
    quantityUnit: "buc",
    parameters: input.parameters,
    aliases: input.aliases,
    detectableFromCad: true,
    active: true,
});
export const HVAC_AIR_TERMINAL_ACCESSORY_PRODUCT_FAMILIES = [
    airTerminalAccessory({
        id: "vent.terminal-accessory.applied-frame-subframe",
        code: "GR-CA",
        name: "Contracadru pentru montare cu ramă aplicată",
        description: "Contracadru utilizat la montarea grilelor prevăzute cu ramă aplicată.",
        parameters: [
            width,
            height,
            numberParameter("profileWidth", "Lățime profil", false),
            enumParameter("material", "Material", [
                "galvanized-steel",
                "aluminium",
                "painted-steel",
            ], false),
        ],
        aliases: [
            "contracadru ramă aplicată",
            "ramă montaj grilă",
        ],
    }),
    airTerminalAccessory({
        id: "vent.terminal-accessory.spring-clip-subframe",
        code: "GR-CC",
        name: "Contraramă pentru montaj cu clipsuri arc",
        description: "Contraramă utilizată pentru fixarea grilei cu clipsuri elastice de tip arc.",
        parameters: [
            width,
            height,
            numberParameter("clipCount", "Număr clipsuri", false, "buc"),
            enumParameter("material", "Material", [
                "galvanized-steel",
                "aluminium",
                "painted-steel",
            ], false),
        ],
        aliases: [
            "contraramă clipsuri arc",
            "ramă cu clipsuri",
        ],
    }),
    airTerminalAccessory({
        id: "vent.terminal-accessory.grille-plenum-box",
        code: "PL-GR",
        name: "Cutie plenum pentru racordarea grilelor",
        description: "Plenum din tablă de oțel zincată pentru racordarea grilelor și difuzoarelor la tubulatura flexibilă; poate fi neizolat sau izolat cu elastomer de 6 mm.",
        parameters: [
            width,
            height,
            depth,
            enumParameter("neckShape", "Forma racordului", [
                "circular",
                "rectangular",
            ]),
            numberParameter("neckDiameter", "Diametru racord Ø", false),
            numberParameter("neckWidth", "Lățime racord", false),
            numberParameter("neckHeight", "Înălțime racord", false),
            enumParameter("neckPosition", "Poziția racordului", [
                "lateral",
                "top",
            ]),
            enumParameter("insulationType", "Tip izolație", [
                "none",
                "internal",
                "external",
            ]),
            numberParameter("insulationThickness", "Grosime izolație", false),
        ],
        aliases: [
            "cutie plenum grilă",
            "plenum grilă",
            "plenum izolat",
            "plenum neizolat",
        ],
    }),
];
//# sourceMappingURL=hvac-air-terminal-accessory-product-catalog.js.map