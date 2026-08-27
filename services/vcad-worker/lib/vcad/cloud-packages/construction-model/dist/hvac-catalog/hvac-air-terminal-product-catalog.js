const numberParameter = (key, label, unit, required = false) => ({
    key,
    label,
    valueType: "number",
    unit,
    required,
    minimum: 0,
});
const enumParameter = (key, label, allowedValues, required = false) => ({
    key,
    label,
    valueType: "enum",
    required,
    allowedValues,
});
const stringParameter = (key, label, required = false) => ({
    key,
    label,
    valueType: "string",
    required,
});
const width = numberParameter("width", "Lățime", "mm", true);
const height = numberParameter("height", "Înălțime", "mm", true);
const diameter = numberParameter("diameter", "Diametru racord Ø", "mm", true);
const length = numberParameter("length", "Lungime", "mm", true);
const commonAirPerformance = [
    numberParameter("airflow", "Debit de aer", "m3/h"),
    numberParameter("pressureDrop", "Pierdere de presiune", "Pa"),
    numberParameter("noiseLevel", "Nivel de zgomot", "dB"),
    enumParameter("airFunction", "Funcție aer", [
        "supply",
        "extract",
        "supply-extract",
        "transfer",
    ]),
    stringParameter("finishRal", "Culoare RAL"),
    enumParameter("regulationAccessory", "Accesoriu de reglaj", [
        "none",
        "PBD",
        "OBD",
        "filter-access",
        "insulated-plenum",
        "uninsulated-plenum",
    ]),
];
const airTerminal = (input) => ({
    id: input.id,
    code: input.code,
    name: input.name,
    description: input.description,
    discipline: "ventilation",
    kind: input.kind ??
        "terminal",
    category: "air-terminal",
    geometryShape: input.geometryShape ??
        "rectangular",
    quantityUnit: "buc",
    parameters: [
        ...input.parameters,
        ...(input.includeAirPerformance ===
            false
            ? []
            : commonAirPerformance),
    ],
    aliases: input.aliases,
    detectableFromCad: true,
    active: true,
});
export const HVAC_AIR_TERMINAL_PRODUCT_FAMILIES = [
    airTerminal({
        id: "vent.terminal.design-diffuser",
        code: "AD",
        name: "Anemostat Design",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "anemostat design",
            "difuzor design",
        ],
    }),
    airTerminal({
        id: "vent.terminal.tile-face-diffuser",
        code: "ATC-P",
        name: "Anemostat în placă pentru tavan casetat",
        parameters: [
            width,
            height,
            diameter,
        ],
        description: "Anemostat montat în placă de tavan casetat, uzual 595 × 595 mm, cu difuzia aerului pe patru direcții.",
        aliases: [
            "anemostat în placă",
            "anemostat 595x595",
        ],
    }),
    airTerminal({
        id: "vent.terminal.tile-diffuser",
        code: "ATC",
        name: "Anemostat pentru tavan casetat",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "anemostat tavan casetat",
            "difuzor tavan casetat",
        ],
    }),
    airTerminal({
        id: "vent.terminal.supply-valve",
        code: "VR",
        name: "Valvă de refulare",
        geometryShape: "circular",
        parameters: [
            diameter,
        ],
        aliases: [
            "valvă refulare",
            "valvă introducere aer",
        ],
    }),
    airTerminal({
        id: "vent.terminal.extract-valve",
        code: "VA",
        name: "Valvă de aspirație",
        geometryShape: "circular",
        parameters: [
            diameter,
        ],
        aliases: [
            "valvă aspirație",
            "valvă evacuare aer",
        ],
    }),
    airTerminal({
        id: "vent.terminal.jet-diffuser",
        code: "JD",
        name: "Jet difuzor",
        geometryShape: "circular",
        parameters: [
            diameter,
        ],
        aliases: [
            "jet difuzor",
            "duză cu jet lung",
        ],
    }),
    airTerminal({
        id: "vent.terminal.circular-external-grille",
        code: "GEC",
        name: "Grilă de exterior circulară",
        geometryShape: "circular",
        parameters: [
            diameter,
        ],
        aliases: [
            "grilă exterioară circulară",
            "grilă circulară fațadă",
        ],
    }),
    airTerminal({
        id: "vent.terminal.circular-diffuser",
        code: "AC",
        name: "Anemostat circular",
        geometryShape: "circular",
        parameters: [
            diameter,
        ],
        aliases: [
            "anemostat circular",
            "difuzor circular",
        ],
    }),
    airTerminal({
        id: "vent.terminal.slot-diffuser",
        code: "SD",
        name: "Slot difuzor",
        geometryShape: "linear",
        parameters: [
            length,
            numberParameter("slotWidth", "Lățime fantă", "mm", true),
            numberParameter("slotCount", "Număr fante", "buc", true),
        ],
        aliases: [
            "slot difuzor",
            "difuzor liniar cu fante",
        ],
    }),
    airTerminal({
        id: "vent.terminal.spiro-double-deflection-grille",
        code: "G2D-SP",
        name: "Grilă dublă deflexie SPIRO",
        parameters: [
            width,
            height,
            diameter,
        ],
        aliases: [
            "grilă dublă deflexie SPIRO",
            "grilă pentru tubulatură circulară",
        ],
    }),
    airTerminal({
        id: "vent.terminal.spiro-single-deflection-grille",
        code: "G1D-SP",
        name: "Grilă simplă deflexie SPIRO",
        parameters: [
            width,
            height,
            diameter,
        ],
        aliases: [
            "grilă simplă deflexie SPIRO",
            "grilă un rând lamele SPIRO",
        ],
    }),
    airTerminal({
        id: "vent.terminal.access-door",
        code: "UV",
        name: "Ușă de vizitare",
        kind: "accessory",
        parameters: [
            width,
            height,
        ],
        includeAirPerformance: false,
        aliases: [
            "ușă vizitare",
            "trapă vizitare tubulatură",
        ],
    }),
    airTerminal({
        id: "vent.terminal.external-grille",
        code: "GE",
        name: "Grilă exterioară",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "grilă exterior",
            "grilă fațadă",
            "grilă cu jaluzele fixe",
        ],
    }),
    airTerminal({
        id: "vent.terminal.transfer-grille",
        code: "GT",
        name: "Grilă de transfer",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "grilă transfer",
            "grilă ușă",
        ],
    }),
    airTerminal({
        id: "vent.terminal.wire-mesh-frame",
        code: "RPS",
        name: "Ramă cu plasă de sârmă",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "ramă cu plasă",
            "plasă de sârmă ventilație",
        ],
    }),
    airTerminal({
        id: "vent.terminal.gravity-grille",
        code: "GG",
        name: "Grilă gravitațională",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "grilă gravitațională",
            "grilă suprapresiune",
        ],
    }),
    airTerminal({
        id: "vent.terminal.floor-grille",
        code: "GP",
        name: "Grilă de pardoseală",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "grilă pardoseală",
            "grilă de podea",
        ],
    }),
    airTerminal({
        id: "vent.terminal.linear-grille",
        code: "GL",
        name: "Grilă liniară",
        geometryShape: "linear",
        parameters: [
            length,
            height,
        ],
        aliases: [
            "grilă liniară",
            "linear bar grille",
        ],
    }),
    airTerminal({
        id: "vent.terminal.mechanical-grille",
        code: "GM",
        name: "Grilă mecanică",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "grilă mecanică",
            "grilă ventilație mecanică",
        ],
    }),
    airTerminal({
        id: "vent.terminal.perforated-grille",
        code: "GPERF",
        name: "Grilă perforată",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "grilă perforată",
            "grilă tablă perforată",
        ],
    }),
    airTerminal({
        id: "vent.terminal.eggcrate-grille",
        code: "GEGG",
        name: "Grilă Eggcrate",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "grilă eggcrate",
            "grilă fagure",
        ],
    }),
    airTerminal({
        id: "vent.terminal.return-grille",
        code: "GR",
        name: "Grilă Return",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "grilă return",
            "grilă retur",
            "grilă aspirație",
        ],
    }),
    airTerminal({
        id: "vent.terminal.double-deflection-grille",
        code: "G2D",
        name: "Grilă dublă deflexie",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "grilă dublă deflexie",
            "grilă două rânduri lamele",
        ],
    }),
    airTerminal({
        id: "vent.terminal.single-deflection-grille",
        code: "G1D",
        name: "Grilă simplă deflexie",
        parameters: [
            width,
            height,
        ],
        aliases: [
            "grilă simplă deflexie",
            "grilă un rând lamele",
        ],
    }),
];
//# sourceMappingURL=hvac-air-terminal-product-catalog.js.map