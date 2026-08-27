const numberParameter = (key, label, unit, required = false) => ({
    key,
    label,
    valueType: "number",
    unit,
    required,
    minimum: 0,
});
const booleanParameter = (key, label, required = false) => ({
    key,
    label,
    valueType: "boolean",
    required,
});
const UNINSULATED_FAMILY_ID = "vent.flexible-duct.uninsulated";
const INSULATED_FAMILY_ID = "vent.flexible-duct.insulated";
const ANTIVIBRATION_FAMILY_ID = "vent.flexible-connector.rectangular-antivibration";
const FLEXIBLE_DUCT_DIAMETERS = [
    102,
    127,
    152,
    160,
    203,
    254,
    305,
    315,
    356,
    406,
];
export const HVAC_FLEXIBLE_DUCT_PRODUCT_FAMILIES = [
    {
        id: UNINSULATED_FAMILY_ID,
        code: "TFN",
        name: "Tubulatură flexibilă circulară neizolată",
        description: "Tubulatură flexibilă pentru instalații de ventilație și climatizare de joasă sau medie presiune, realizată din folie de aluminiu și poliester aluminizat, armată cu fir metalic spiralat.",
        discipline: "ventilation",
        kind: "duct",
        category: "flexible-ductwork",
        geometryShape: "flexible",
        quantityUnit: "m",
        parameters: [
            numberParameter("diameter", "Diametru nominal ØD", "mm", true),
            numberParameter("length", "Lungime montată", "m", true),
            numberParameter("layerCount", "Număr straturi", "buc", true),
            numberParameter("foilThickness", "Grosime totală folie", "µm"),
            booleanParameter("metalWireReinforcement", "Armare cu fir metalic spiralat", true),
            booleanParameter("insulated", "Izolată termic", true),
        ],
        aliases: [
            "tub flexibil neizolat",
            "flexibil aluminiu",
            "TFN3",
            "conductă flexibilă neizolată",
        ],
        detectableFromCad: true,
        active: true,
    },
    {
        id: INSULATED_FAMILY_ID,
        code: "TFI",
        name: "Tubulatură flexibilă circulară izolată",
        description: "Tubulatură flexibilă circulară izolată pentru transportul aerului în instalații de ventilație, climatizare și aer condiționat.",
        discipline: "ventilation",
        kind: "duct",
        category: "flexible-ductwork",
        geometryShape: "flexible",
        quantityUnit: "m",
        parameters: [
            numberParameter("diameter", "Diametru nominal ØD", "mm", true),
            numberParameter("length", "Lungime montată", "m", true),
            numberParameter("layerCount", "Număr straturi", "buc", true),
            numberParameter("insulationThickness", "Grosime izolație", "mm"),
            booleanParameter("metalWireReinforcement", "Armare cu fir metalic spiralat"),
            booleanParameter("insulated", "Izolată termic", true),
            booleanParameter("ecologicalConstruction", "Construcție ecologică", true),
        ],
        aliases: [
            "tub flexibil izolat",
            "flexibil izolat",
            "TFI3",
            "TFI5",
            "conductă flexibilă izolată",
        ],
        detectableFromCad: true,
        active: true,
    },
    {
        id: ANTIVIBRATION_FAMILY_ID,
        code: "RFAR",
        name: "Racord flexibil rectangular antivibrant",
        description: "Racord flexibil rectangular montat între echipament și tubulatură pentru preluarea vibrațiilor și limitarea transmiterii acestora în rețeaua de ventilație.",
        discipline: "ventilation",
        kind: "fitting",
        category: "flexible-ductwork",
        geometryShape: "rectangular",
        quantityUnit: "buc",
        parameters: [
            numberParameter("width", "Lățime A", "mm", true),
            numberParameter("height", "Înălțime B", "mm", true),
            numberParameter("length", "Lungime L", "mm"),
            booleanParameter("antivibration", "Funcție antivibrantă", true),
            booleanParameter("airtightConnection", "Racord etanș"),
        ],
        aliases: [
            "racord pânză antivibrant",
            "racord flexibil CTA",
            "compensator flexibil rectangular",
            "RFAR",
        ],
        detectableFromCad: true,
        active: true,
    },
];
const flexibleDuctVariants = (input) => FLEXIBLE_DUCT_DIAMETERS.map((diameter) => ({
    id: `${input.idPrefix}.${diameter}mm`,
    familyId: input.familyId,
    name: `${input.productName} — Ø${diameter} mm`,
    supplier: "Zinko",
    articleCode: input.articleCode,
    sourceUrl: input.sourceUrl,
    parameterValues: {
        diameter,
        layerCount: input.layerCount,
        insulated: input.insulated,
        ...(input.metalWireReinforcement ===
            undefined
            ? {}
            : {
                metalWireReinforcement: input.metalWireReinforcement,
            }),
        ...(input.insulated
            ? {
                ecologicalConstruction: input.ecologicalConstruction,
            }
            : {}),
        ...(input.foilThickness ===
            undefined
            ? {}
            : {
                foilThickness: input.foilThickness,
            }),
    },
    active: true,
}));
export const HVAC_FLEXIBLE_DUCT_PRODUCT_VARIANTS = [
    ...flexibleDuctVariants({
        idPrefix: "zinko.flexible-duct.tfn3",
        familyId: UNINSULATED_FAMILY_ID,
        productName: "Tubulatură flexibilă neizolată în 3 straturi",
        articleCode: "TFN3",
        sourceUrl: "https://zinko.ro/produs/tubulatura-flexibila-neizolata/",
        layerCount: 3,
        insulated: false,
        ecologicalConstruction: false,
        metalWireReinforcement: true,
        foilThickness: 45,
    }),
    ...flexibleDuctVariants({
        idPrefix: "zinko.flexible-duct.tfi3",
        familyId: INSULATED_FAMILY_ID,
        productName: "Tubulatură flexibilă izolată în 3 straturi",
        articleCode: "TFI3",
        sourceUrl: "https://zinko.ro/produs/tubulatura-flexibila-izolata-in-3-straturi/",
        layerCount: 3,
        insulated: true,
        ecologicalConstruction: false,
    }),
    ...flexibleDuctVariants({
        idPrefix: "zinko.flexible-duct.tfi5-eco",
        familyId: INSULATED_FAMILY_ID,
        productName: "Tubulatură flexibilă izolată în 5 straturi — ECOLOGICĂ",
        articleCode: "TFI5",
        sourceUrl: "https://zinko.ro/produs/tubulatura-flexibila-izolata-in-5-straturi-ecologica/",
        layerCount: 5,
        insulated: true,
        ecologicalConstruction: true,
    }),
    {
        id: "zinko.flexible-connector.rectangular-rfar",
        familyId: ANTIVIBRATION_FAMILY_ID,
        name: "Racord flexibil antivibrant rectangular",
        supplier: "Zinko",
        articleCode: "RFAR",
        sourceUrl: "https://zinko.ro/produs/racord-flexibil-antivibrant/",
        parameterValues: {
            antivibration: true,
        },
        active: true,
    },
];
//# sourceMappingURL=hvac-flexible-duct-product-catalog.js.map