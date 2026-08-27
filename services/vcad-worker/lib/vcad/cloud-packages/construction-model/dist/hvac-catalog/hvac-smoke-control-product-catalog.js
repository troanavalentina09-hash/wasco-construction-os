const millimetres = (key, label, required = true) => ({
    key,
    label,
    valueType: "number",
    unit: "mm",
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
const booleanParameter = (key, label) => ({
    key,
    label,
    valueType: "boolean",
    required: false,
});
const A = millimetres("A", "Lățime A");
const B = millimetres("B", "Înălțime B");
const C = millimetres("C", "Lățime C");
const D = millimetres("D", "Lățime D");
const A1 = millimetres("A1", "Lățime intrare A1");
const B1 = millimetres("B1", "Înălțime intrare B1");
const A2 = millimetres("A2", "Lățime ieșire A2");
const B2 = millimetres("B2", "Înălțime ieșire B2");
const length = millimetres("length", "Lungime L");
const radius = millimetres("radius", "Rază R", false);
const offsetE = millimetres("offsetE", "Deplasare e", false);
const offsetF = millimetres("offsetF", "Deplasare f", false);
const diameter = millimetres("diameter", "Diametru Ø");
const angle = {
    key: "angle",
    label: "Unghi",
    valueType: "number",
    unit: "grade",
    required: false,
    minimum: 0,
    maximum: 180,
};
const smokePerformanceParameters = [
    enumParameter("fireClassification", "Clasificare desfumare", [
        "E600 120 S (ho) 1500 Pa Single",
    ]),
    enumParameter("testStandard", "Standard de încercare", [
        "EN 1366-9",
    ]),
    enumParameter("productStandard", "Standard de produs", [
        "EN 12101-7",
    ]),
    {
        key: "maximumPressure",
        label: "Presiune maximă",
        valueType: "number",
        unit: "Pa",
        required: true,
        minimum: 0,
    },
    enumParameter("compartmentType", "Tip sistem", [
        "single-compartment",
        "multi-compartment",
    ]),
];
const smokeControlProduct = (input) => ({
    id: input.id,
    code: input.code,
    name: input.name,
    description: input.description,
    discipline: "smoke-control",
    kind: input.kind ??
        "fitting",
    category: "smoke-control-ductwork",
    geometryShape: input.geometryShape ??
        "rectangular",
    quantityUnit: input.quantityUnit,
    parameters: [
        ...input.parameters,
        ...smokePerformanceParameters,
    ],
    aliases: input.aliases,
    detectableFromCad: true,
    active: true,
});
export const HVAC_SMOKE_CONTROL_PRODUCT_FAMILIES = [
    smokeControlProduct({
        id: "smoke.rectangular.straight-duct",
        code: "RTD",
        name: "Canal drept desfumare standard L-1250",
        kind: "duct",
        quantityUnit: "m",
        parameters: [
            A,
            B,
            length,
            booleanParameter("freeFlange", "Flanșă liberă (FL)"),
        ],
        description: "Canal rectangular de desfumare cu profil de îmbinare DW30, fără izolare sau tratament suplimentar pentru clasificarea declarată.",
        aliases: [
            "canal drept desfumare",
            "tubulatură desfumare",
            "canal E600",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.elbow",
        code: "CRD",
        name: "Cot rectangular desfumare",
        quantityUnit: "buc",
        parameters: [
            A,
            B,
            radius,
            angle,
        ],
        aliases: [
            "cot desfumare",
            "cot rectangular E600",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.reduced-elbow",
        code: "RCRD",
        name: "Cot rectangular redus desfumare",
        quantityUnit: "buc",
        parameters: [
            A1,
            B1,
            A2,
            B2,
            radius,
            angle,
        ],
        aliases: [
            "cot redus desfumare",
            "cot cu reducție desfumare",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.reduction",
        code: "RRD",
        name: "Reducție rectangulară desfumare",
        quantityUnit: "buc",
        parameters: [
            A1,
            B1,
            A2,
            B2,
            length,
        ],
        description: "Ordinea dimensiunilor se păstrează exact ca în plan; A × B nu se inversează cu B × A.",
        aliases: [
            "reducție desfumare",
            "schimbare secțiune desfumare",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.equal-tee",
        code: "RTED",
        name: "Teu egal desfumare",
        quantityUnit: "buc",
        parameters: [
            A,
            B,
            C,
            D,
            radius,
        ],
        description: "Înălțimea B a teului este cea mai mare dintre înălțimile celor trei canale conectate; diferențele se tratează ca reducții separate.",
        aliases: [
            "teu desfumare",
            "teu egal E600",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.reduced-tee",
        code: "RTRD",
        name: "Teu redus desfumare",
        quantityUnit: "buc",
        parameters: [
            A,
            B,
            C,
            D,
            radius,
        ],
        description: "Lățimile A, C și D pot fi diferite. B-ul teului este valoarea maximă, iar racordurile cu B mai mic primesc reducții separate.",
        aliases: [
            "teu redus desfumare",
            "teu redus E600",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.level-change-s",
        code: "RSD",
        name: "Piesă S de schimbare de nivel desfumare",
        quantityUnit: "buc",
        parameters: [
            A,
            B,
            length,
            offsetE,
            offsetF,
        ],
        aliases: [
            "piesă S desfumare",
            "schimbare nivel desfumare",
            "etaj desfumare",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.lateral-branch",
        code: "RRLD",
        name: "Ramificație laterală desfumare",
        quantityUnit: "buc",
        parameters: [
            A,
            B,
            C,
            D,
            angle,
        ],
        aliases: [
            "ramificație laterală desfumare",
            "derivație desfumare",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.bilateral-branch",
        code: "RRBD",
        name: "Ramificație bilaterală desfumare",
        quantityUnit: "buc",
        parameters: [
            A,
            B,
            C,
            D,
        ],
        aliases: [
            "ramificație bilaterală desfumare",
            "dublă derivație desfumare",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.pants-branch",
        code: "RPD",
        name: "Ramificație pantalon desfumare",
        quantityUnit: "buc",
        parameters: [
            A,
            B,
            C,
            D,
            angle,
        ],
        aliases: [
            "pantalon desfumare",
            "bifurcație desfumare",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.flat-surface-connector",
        code: "RSPD",
        name: "Piesă racord rectangulară – suprafață plană",
        quantityUnit: "buc",
        parameters: [
            A,
            B,
        ],
        aliases: [
            "racord rectangular suprafață plană",
            "ștuț rectangular desfumare",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.circular-surface-connector",
        code: "RSCD",
        name: "Piesă racord rectangulară – suprafață circulară",
        quantityUnit: "buc",
        parameters: [
            A,
            B,
            diameter,
        ],
        aliases: [
            "racord rectangular suprafață circulară",
            "racord rectangular circular desfumare",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.to-circular-transition",
        code: "RSRCD",
        name: "Schimbare secțiune rectangulară/circulară desfumare",
        quantityUnit: "buc",
        parameters: [
            A,
            B,
            diameter,
            length,
        ],
        aliases: [
            "tranziție rectangular circular desfumare",
            "schimbare rectangulară circulară",
        ],
    }),
    smokeControlProduct({
        id: "smoke.rectangular.end-cap",
        code: "RCAD",
        name: "Capac desfumare",
        quantityUnit: "buc",
        parameters: [
            A,
            B,
        ],
        aliases: [
            "capac tubulatură desfumare",
            "închidere canal desfumare",
        ],
    }),
];
//# sourceMappingURL=hvac-smoke-control-product-catalog.js.map