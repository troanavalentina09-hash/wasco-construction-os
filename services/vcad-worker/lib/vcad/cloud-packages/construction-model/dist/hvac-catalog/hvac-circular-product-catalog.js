const circularProduct = (input) => ({
    id: input.id,
    code: input.code,
    name: input.name,
    description: input.description,
    discipline: "ventilation",
    kind: input.kind ??
        "fitting",
    category: input.category ??
        "circular-ductwork",
    geometryShape: "circular",
    quantityUnit: input.quantityUnit,
    parameters: input.parameters,
    aliases: input.aliases,
    detectableFromCad: input.detectableFromCad ??
        true,
    active: true,
});
const millimetres = (key, label, required = true) => ({
    key,
    label,
    valueType: "number",
    unit: "mm",
    required,
    minimum: 0,
});
const booleanParameter = (key, label, required = false) => ({
    key,
    label,
    valueType: "boolean",
    required,
});
const enumParameter = (key, label, allowedValues, required = true) => ({
    key,
    label,
    valueType: "enum",
    required,
    allowedValues,
});
const diameter = millimetres("diameter", "Diametru Ø");
const diameter1 = millimetres("diameter1", "Diametru intrare Ø1");
const diameter2 = millimetres("diameter2", "Diametru ieșire Ø2");
const diameter3 = millimetres("diameter3", "Diametru ramificație Ø3");
const diameter4 = millimetres("diameter4", "Diametru ramificație Ø4");
const length = millimetres("length", "Lungime L");
const angle = {
    key: "angle",
    label: "Unghi",
    valueType: "number",
    unit: "grade",
    required: true,
    minimum: 0,
    maximum: 180,
};
const radiusRatio = {
    key: "radiusRatio",
    label: "Raport rază/diametru R/Ø",
    valueType: "number",
    required: false,
    minimum: 0,
};
const gasket = booleanParameter("gasket", "Garnitură de etanșare");
export const HVAC_CIRCULAR_PRODUCT_FAMILIES = [
    circularProduct({
        id: "vent.circular.spiro-duct",
        code: "SPIRO",
        name: "Canal de aer circular SPIRO",
        kind: "duct",
        quantityUnit: "m",
        parameters: [
            diameter,
            length,
        ],
        aliases: [
            "tubulatură SPIRO",
            "canal circular",
            "conductă circulară",
        ],
    }),
    circularProduct({
        id: "vent.circular.pressed-elbow",
        code: "SP-COT-P",
        name: "Cot circular presat cu garnitură",
        quantityUnit: "buc",
        parameters: [
            diameter,
            angle,
            gasket,
        ],
        aliases: [
            "cot circular presat",
            "cot presat cu garnitură",
            "cot 15 grade",
            "cot 30 grade",
            "cot 45 grade",
            "cot 60 grade",
            "cot 90 grade",
        ],
    }),
    circularProduct({
        id: "vent.circular.segmented-elbow-r1",
        code: "BFL",
        name: "Cot circular din segmente fălțuite R = 1 × Ø",
        quantityUnit: "buc",
        parameters: [
            diameter,
            angle,
            radiusRatio,
        ],
        aliases: [
            "BFL",
            "cot din segmente fălțuite",
            "cot segmentat R 1D",
        ],
    }),
    circularProduct({
        id: "vent.circular.segmented-elbow-r06",
        code: "BKFL",
        name: "Cot circular din segmente fălțuite R = 0,6 × Ø",
        quantityUnit: "buc",
        parameters: [
            diameter,
            angle,
            radiusRatio,
        ],
        aliases: [
            "BKFL",
            "cot segmentat R 0.6D",
        ],
    }),
    circularProduct({
        id: "vent.circular.symmetric-reduction",
        code: "SP-RS",
        name: "Reducție circulară simetrică",
        quantityUnit: "buc",
        parameters: [
            diameter1,
            diameter2,
            length,
        ],
        aliases: [
            "reducție simetrică",
            "reducție circulară concentrică",
        ],
    }),
    circularProduct({
        id: "vent.circular.straight-reduction",
        code: "SP-RD",
        name: "Reducție circulară dreaptă",
        quantityUnit: "buc",
        parameters: [
            diameter1,
            diameter2,
            length,
        ],
        aliases: [
            "reducție dreaptă",
            "reducție circulară excentrică",
        ],
    }),
    circularProduct({
        id: "vent.circular.tee",
        code: "SP-TEU",
        name: "Teu circular",
        quantityUnit: "buc",
        parameters: [
            diameter1,
            diameter2,
            diameter3,
        ],
        aliases: [
            "teu SPIRO",
            "teu circular 90 grade",
        ],
    }),
    circularProduct({
        id: "vent.circular.tee-45",
        code: "SP-TEU45",
        name: "Teu circular înclinat la 45°",
        quantityUnit: "buc",
        parameters: [
            diameter1,
            diameter2,
            diameter3,
            angle,
        ],
        aliases: [
            "teu înclinat la 45 grade",
            "teu circular 45 grade",
        ],
    }),
    circularProduct({
        id: "vent.circular.double-branch-45",
        code: "SP-RD45",
        name: "Ramificație circulară dublă la 45°",
        quantityUnit: "buc",
        parameters: [
            diameter1,
            diameter2,
            diameter3,
            diameter4,
            angle,
        ],
        aliases: [
            "ramificație dublă la 45 grade",
            "dublă derivație circulară",
        ],
    }),
    circularProduct({
        id: "vent.circular.y-branch-45",
        code: "SP-Y45",
        name: "Ramificație circulară Y la 45°",
        quantityUnit: "buc",
        parameters: [
            diameter1,
            diameter2,
            diameter3,
            angle,
        ],
        aliases: [
            "ramificație Y",
            "Y circular 45 grade",
        ],
    }),
    circularProduct({
        id: "vent.circular.cross",
        code: "SP-CRUCE",
        name: "Piesă circulară tip cruce",
        quantityUnit: "buc",
        parameters: [
            diameter1,
            diameter2,
            diameter3,
            diameter4,
        ],
        aliases: [
            "piesă tip cruce",
            "cruce SPIRO",
        ],
    }),
    circularProduct({
        id: "vent.circular.saddle-branch",
        code: "SP-SA",
        name: "Piesă de ramificație circulară tip șa",
        quantityUnit: "buc",
        parameters: [
            diameter1,
            diameter2,
        ],
        aliases: [
            "ramificație tip șa",
            "șa SPIRO",
            "șa circulară",
        ],
    }),
    circularProduct({
        id: "vent.circular.flat-surface-male-connector",
        code: "SP-RSP-T",
        name: "Racord circular pentru suprafață plană – tată",
        quantityUnit: "buc",
        parameters: [
            diameter,
        ],
        aliases: [
            "racord circular suprafață plană",
            "ștuț circular tată",
        ],
    }),
    circularProduct({
        id: "vent.circular.mesh-spigot",
        code: "SP-PLASA",
        name: "Ștuț circular cu plasă de sârmă",
        quantityUnit: "buc",
        parameters: [
            diameter,
        ],
        aliases: [
            "ștuț cu plasă",
            "racord cu plasă de sârmă",
        ],
    }),
    circularProduct({
        id: "vent.circular.female-connector",
        code: "SP-MAMA",
        name: "Conector circular pentru fitinguri – mamă",
        quantityUnit: "buc",
        parameters: [
            diameter,
        ],
        aliases: [
            "conector mamă",
            "mufă circulară",
        ],
    }),
    circularProduct({
        id: "vent.circular.male-connector",
        code: "SP-TATA",
        name: "Conector circular pentru tuburi – tată",
        quantityUnit: "buc",
        parameters: [
            diameter,
        ],
        aliases: [
            "conector tată",
            "niplu circular",
        ],
    }),
    circularProduct({
        id: "vent.circular.air-intake-45",
        code: "SP-PA45",
        name: "Priză de aer circulară cu plasă de sârmă la 45°",
        kind: "terminal",
        quantityUnit: "buc",
        parameters: [
            diameter,
            angle,
        ],
        aliases: [
            "priză de aer cu plasă",
            "priză aer 45 grade",
        ],
    }),
    circularProduct({
        id: "vent.circular.ventilation-cowl",
        code: "SP-CACIULA",
        name: "Căciulă de ventilație circulară",
        kind: "terminal",
        quantityUnit: "buc",
        parameters: [
            diameter,
            enumParameter("connectionType", "Tip racordare", [
                "standard",
                "flange",
                "spiro",
            ]),
        ],
        aliases: [
            "căciulă de ventilație",
            "căciulă cu flanșă",
            "căciulă racordare SPIRO",
        ],
    }),
    circularProduct({
        id: "vent.circular.internal-cap",
        code: "SP-CAP-I",
        name: "Capac interior pentru tubulatură SPIRO",
        quantityUnit: "buc",
        parameters: [
            diameter,
        ],
        aliases: [
            "capac interior SPIRO",
            "capac tubulatură circulară",
        ],
    }),
    circularProduct({
        id: "vent.circular.external-cap",
        code: "SP-CAP-E",
        name: "Capac exterior pentru fitinguri circulare",
        quantityUnit: "buc",
        parameters: [
            diameter,
        ],
        aliases: [
            "capac exterior SPIRO",
            "capac fiting circular",
        ],
    }),
    circularProduct({
        id: "vent.circular.flexible-antivibration-connector",
        code: "SP-RAF",
        name: "Racord flexibil antivibrant circular",
        quantityUnit: "buc",
        parameters: [
            diameter,
            length,
            enumParameter("fireResistance", "Rezistență la foc", [
                "standard",
                "fire-resistant",
            ]),
        ],
        aliases: [
            "racord flexibil antivibrant",
            "racord antivibrant standard",
            "racord antivibrant rezistent la foc",
        ],
    }),
];
//# sourceMappingURL=hvac-circular-product-catalog.js.map