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
const booleanParameter = (key, label) => ({
    key,
    label,
    valueType: "boolean",
    required: false,
});
const diameter = numberParameter("diameter", "Diametru Ø", "mm", true);
const width = numberParameter("width", "Lățime", "mm", true);
const height = numberParameter("height", "Înălțime", "mm", true);
const angleRange = [
    numberParameter("minimumAngle", "Unghi minim", "grade"),
    numberParameter("maximumAngle", "Unghi maxim", "grade"),
];
const airControlProduct = (input) => ({
    id: input.id,
    code: input.code,
    name: input.name,
    description: input.description,
    discipline: "controls",
    kind: "control-device",
    category: "air-control-device",
    geometryShape: input.geometryShape,
    quantityUnit: "buc",
    parameters: input.parameters,
    aliases: input.aliases,
    detectableFromCad: true,
    active: true,
});
export const HVAC_AIR_CONTROL_PRODUCT_FAMILIES = [
    airControlProduct({
        id: "vent.control.circular.manual-balancing-butterfly",
        code: "DRL",
        name: "Clapetă de reglaj manuală tip fluture",
        geometryShape: "circular",
        description: "Clapetă circulară manuală pentru reglaj și echilibrare ocazională, cu lamelă rotativă și garnituri EPDM la capete.",
        parameters: [
            diameter,
            ...angleRange,
            booleanParameter("epdmGasket", "Garnitură EPDM"),
            booleanParameter("airtightClosure", "Închidere etanșă"),
        ],
        aliases: [
            "DRL",
            "clapetă reglaj manuală circulară",
            "clapetă fluture circulară",
        ],
    }),
    airControlProduct({
        id: "vent.control.circular.manual-shutoff-butterfly",
        code: "DSL",
        name: "Clapetă de închidere manuală tip fluture",
        geometryShape: "circular",
        description: "Clapetă circulară manuală de închidere, cu lamelă rotativă reglabilă între 0° și 90°.",
        parameters: [
            diameter,
            ...angleRange,
            booleanParameter("epdmGasket", "Garnitură EPDM"),
            booleanParameter("airtightClosure", "Închidere etanșă"),
        ],
        aliases: [
            "DSL",
            "clapetă închidere manuală",
            "clapetă shut-off circulară",
        ],
    }),
    airControlProduct({
        id: "vent.control.circular.backdraft-damper",
        code: "CAR-C",
        name: "Clapetă antiretur circulară",
        geometryShape: "circular",
        description: "Clapetă circulară antiretur care permite curgerea aerului într-un singur sens.",
        parameters: [
            diameter,
            enumParameter("bladeOperation", "Funcționare lamele", [
                "gravity",
                "spring",
            ]),
        ],
        aliases: [
            "clapetă antiretur circulară",
            "clapetă sens unic circulară",
        ],
    }),
    airControlProduct({
        id: "vent.control.circular.iris-damper",
        code: "IRIS",
        name: "Clapetă de reglaj tip iris",
        geometryShape: "circular",
        description: "Clapetă circulară manuală tip iris, cu prize pentru măsurarea presiunii diferențiale și determinarea debitului de aer.",
        parameters: [
            diameter,
            numberParameter("airflow", "Debit de aer", "m3/h"),
            numberParameter("differentialPressure", "Presiune diferențială", "Pa"),
            numberParameter("flowCoefficient", "Coeficient de debit", undefined),
        ],
        aliases: [
            "IRIS",
            "clapetă iris",
            "regulator debit iris",
        ],
    }),
    airControlProduct({
        id: "vent.control.rectangular.backdraft-damper",
        code: "RSG",
        name: "Clapetă antiretur rectangulară",
        geometryShape: "rectangular",
        description: "Clapetă antiretur rectangulară cu jaluzele gravitaționale din aluminiu și flanșe de racordare la ambele capete.",
        parameters: [
            width,
            height,
            numberParameter("flangeWidth", "Lățime profil flanșă", "mm"),
            enumParameter("bladeOperation", "Funcționare lamele", [
                "gravity",
            ]),
        ],
        aliases: [
            "RSG",
            "clapetă antiretur rectangulară",
            "jaluzele gravitaționale",
        ],
    }),
    airControlProduct({
        id: "vent.control.rectangular.volume-control-damper",
        code: "VCD-R",
        name: "Clapetă de reglaj debit rectangulară",
        geometryShape: "rectangular",
        description: "Clapetă rectangulară pentru reglarea debitului de aer, cu lamele comandate simultan.",
        parameters: [
            width,
            height,
            enumParameter("bladeMovement", "Mișcare lamele", [
                "parallel",
                "opposed",
            ]),
            enumParameter("actuation", "Tip acționare", [
                "manual",
                "motor-ready",
                "motorized",
            ]),
            booleanParameter("airtightClosure", "Închidere etanșă"),
        ],
        aliases: [
            "clapetă reglaj debit rectangulară",
            "registru rectangular",
            "VCD rectangular",
        ],
    }),
    airControlProduct({
        id: "vent.control.rectangular.butterfly-damper",
        code: "RCRF",
        name: "Clapetă de reglaj tip fluture",
        geometryShape: "rectangular",
        description: "Clapetă rectangulară cu lamelă reglabilă manual între 0° și 90°, manetă blocabilă și profil de flanșă.",
        parameters: [
            width,
            height,
            ...angleRange,
            numberParameter("flangeWidth", "Lățime profil flanșă", "mm"),
        ],
        aliases: [
            "RCRF",
            "clapetă fluture rectangulară",
            "clapetă reglaj manuală rectangulară",
        ],
    }),
];
//# sourceMappingURL=hvac-air-control-product-catalog.js.map