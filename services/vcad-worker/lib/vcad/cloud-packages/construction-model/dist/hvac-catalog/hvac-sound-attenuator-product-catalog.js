const numberParameter = (key, label, unit, required = false) => ({
    key,
    label,
    valueType: "number",
    unit,
    required,
    minimum: 0,
});
const materialParameter = {
    key: "casingMaterial",
    label: "Material carcasă",
    valueType: "enum",
    required: true,
    allowedValues: [
        "galvanized-steel",
        "stainless-steel",
        "aluminium",
    ],
};
const acousticParameters = [
    numberParameter("airflow", "Debit de aer", "m3/h"),
    numberParameter("pressureDrop", "Cădere de presiune", "Pa"),
    numberParameter("acousticAttenuation", "Atenuare acustică", "dB"),
    numberParameter("referenceFrequency", "Frecvență de referință", "Hz"),
];
const RECTANGULAR_FAMILY_ID = "vent.sound-attenuator.rectangular";
const CIRCULAR_FAMILY_ID = "vent.sound-attenuator.circular";
export const HVAC_SOUND_ATTENUATOR_PRODUCT_FAMILIES = [
    {
        id: RECTANGULAR_FAMILY_ID,
        code: "ATZ-R",
        name: "Atenuator de zgomot rectangular",
        description: "Atenuator rectangular montat în linie pe tubulatura de ventilație. Carcasa este realizată din tablă, iar în interior sunt montate panouri fonoabsorbante dimensionate în funcție de atenuarea necesară și de căderea de presiune acceptată.",
        discipline: "ventilation",
        kind: "equipment",
        category: "sound-attenuation",
        geometryShape: "rectangular",
        quantityUnit: "buc",
        parameters: [
            numberParameter("width", "Lățime A", "mm", true),
            numberParameter("height", "Înălțime B", "mm", true),
            numberParameter("length", "Lungime L", "mm", true),
            numberParameter("splitterCount", "Număr panouri fonoabsorbante", "buc"),
            numberParameter("splitterThickness", "Grosime panou fonoabsorbant", "mm"),
            materialParameter,
            {
                key: "flangeConnection",
                label: "Racord cu profil flanșă",
                valueType: "boolean",
                required: true,
            },
            ...acousticParameters,
        ],
        aliases: [
            "ATZ",
            "atenuator rectangular",
            "silencer rectangular",
            "amortizor de zgomot rectangular",
        ],
        detectableFromCad: true,
        active: true,
    },
    {
        id: CIRCULAR_FAMILY_ID,
        code: "ATZ-C",
        name: "Atenuator de zgomot circular",
        description: "Atenuator circular montat în linie înainte sau după ventilatoare ori agregate de tratare a aerului, pentru reducerea zgomotului produs de curgerea aerului și de vibrațiile echipamentelor.",
        discipline: "ventilation",
        kind: "equipment",
        category: "sound-attenuation",
        geometryShape: "circular",
        quantityUnit: "buc",
        parameters: [
            numberParameter("diameter", "Diametru nominal ØD", "mm", true),
            numberParameter("length", "Lungime L", "mm", true),
            numberParameter("insulationThickness", "Grosime strat fonoabsorbant", "mm", true),
            materialParameter,
            ...acousticParameters,
        ],
        aliases: [
            "SLL",
            "atenuator circular",
            "silencer circular",
            "amortizor de zgomot circular",
        ],
        detectableFromCad: true,
        active: true,
    },
];
export const HVAC_SOUND_ATTENUATOR_PRODUCT_VARIANTS = [
    {
        id: "zinko.atz.rectangular",
        familyId: RECTANGULAR_FAMILY_ID,
        name: "Atenuator de zgomot rectangular",
        supplier: "Zinko",
        articleCode: "ATZ",
        sourceUrl: "https://zinko.ro/produs/atenuator-de-zgomot-rectangular/",
        parameterValues: {
            casingMaterial: "galvanized-steel",
            flangeConnection: true,
        },
        description: "Carcasă din tablă de oțel zincată, panouri fonoabsorbante interioare și profil flanșă de îmbinare.",
        active: true,
    },
    {
        id: "zinko.sll.circular.50mm",
        familyId: CIRCULAR_FAMILY_ID,
        name: "Atenuator de zgomot circular cu grosimea izolației de 50 mm",
        supplier: "Zinko",
        articleCode: "SLL50",
        sourceUrl: "https://zinko.ro/produs/atenuator-de-zgomot-circular-cu-grosimea-izolatiei-de-50mm/",
        parameterValues: {
            insulationThickness: 50,
            casingMaterial: "galvanized-steel",
        },
        active: true,
    },
    {
        id: "zinko.sll.circular.100mm",
        familyId: CIRCULAR_FAMILY_ID,
        name: "Atenuator de zgomot circular cu grosimea izolației de 100 mm",
        supplier: "Zinko",
        sourceUrl: "https://zinko.ro/produs/atenuator-de-zgomot-circular-cu-grosimea-izolatiei-de-50mm-2/",
        parameterValues: {
            insulationThickness: 100,
            casingMaterial: "galvanized-steel",
        },
        active: true,
    },
];
//# sourceMappingURL=hvac-sound-attenuator-product-catalog.js.map