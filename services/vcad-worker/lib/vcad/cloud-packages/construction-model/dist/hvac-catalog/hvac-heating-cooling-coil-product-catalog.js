const numberParameter = (key, label, unit, required = false, description) => ({
    key,
    label,
    valueType: "number",
    unit,
    required,
    description,
    minimum: 0,
});
const temperatureParameter = (key, label, required = false, description) => ({
    key,
    label,
    valueType: "number",
    unit: "°C",
    required,
    description,
});
const stringParameter = (key, label, required = false, description) => ({
    key,
    label,
    valueType: "string",
    required,
    description,
});
const booleanParameter = (key, label, required = false, description) => ({
    key,
    label,
    valueType: "boolean",
    required,
    description,
});
const enumParameter = (key, label, allowedValues, required = false, description) => ({
    key,
    label,
    valueType: "enum",
    required,
    description,
    allowedValues,
});
export const HVAC_COIL_SECTION_SHAPES = [
    "rectangular",
    "circular",
];
export const HVAC_COIL_INSTALLATION_TYPES = [
    "duct-mounted",
    "ahu-section",
    "terminal-reheat",
];
export const HVAC_COIL_CASING_MATERIALS = [
    "galvanized-steel",
    "stainless-steel",
    "painted-steel",
    "aluminium",
];
export const HVAC_COIL_TUBE_MATERIALS = [
    "copper",
    "stainless-steel",
    "steel",
];
export const HVAC_COIL_FIN_MATERIALS = [
    "aluminium",
    "copper",
    "epoxy-coated-aluminium",
    "hydrophilic-aluminium",
];
export const HVAC_COIL_HYDRONIC_FLUIDS = [
    "water",
    "water-glycol",
];
export const HVAC_COIL_ELECTRIC_CONTROL_TYPES = [
    "on-off",
    "staged",
    "0-10-v",
    "pwm",
    "thyristor",
];
const HOT_WATER_COIL_FAMILY_ID = "equipment.heating-cooling-coil.hot-water-duct";
const CHILLED_WATER_COIL_FAMILY_ID = "equipment.heating-cooling-coil.chilled-water-duct";
const REVERSIBLE_WATER_COIL_FAMILY_ID = "equipment.heating-cooling-coil.reversible-water-duct";
const DIRECT_EXPANSION_COIL_FAMILY_ID = "equipment.heating-cooling-coil.direct-expansion-duct";
const ELECTRIC_COIL_FAMILY_ID = "equipment.heating-cooling-coil.electric-duct";
const COMMON_AIR_SIDE_PARAMETERS = [
    enumParameter("sectionShape", "Forma secțiunii de aer", HVAC_COIL_SECTION_SHAPES, true),
    numberParameter("connectionWidthA", "Lățime racord A", "mm", false, "Pentru secțiunea rectangulară, A × B se copiază exact în ordinea din plan sau fișa tehnică."),
    numberParameter("connectionHeightB", "Înălțime racord B", "mm", false, "Valoarea B nu se inversează cu A."),
    numberParameter("connectionDiameter", "Diametru racord", "mm", false, "Se completează pentru secțiunea circulară."),
    numberParameter("airflow", "Debit de aer", "m3/h", true),
    numberParameter("airVelocity", "Viteză aer", "m/s"),
    numberParameter("airPressureDrop", "Pierdere de presiune pe aer", "Pa"),
    temperatureParameter("enteringAirTemperature", "Temperatură aer la intrare"),
    temperatureParameter("leavingAirTemperature", "Temperatură aer la ieșire"),
];
const COMMON_CONSTRUCTION_PARAMETERS = [
    enumParameter("installationType", "Tip montaj", HVAC_COIL_INSTALLATION_TYPES, true),
    enumParameter("casingMaterial", "Material carcasă", HVAC_COIL_CASING_MATERIALS),
    enumParameter("tubeMaterial", "Material țevi schimbător", HVAC_COIL_TUBE_MATERIALS),
    enumParameter("finMaterial", "Material aripioare", HVAC_COIL_FIN_MATERIALS),
    numberParameter("rowCount", "Număr rânduri", "buc"),
    numberParameter("finSpacing", "Pas aripioare", "mm"),
    numberParameter("width", "Lățime totală", "mm", true),
    numberParameter("height", "Înălțime totală", "mm", true),
    numberParameter("depth", "Adâncime totală", "mm", true),
    numberParameter("weight", "Masă", "kg"),
    stringParameter("airflowDirection", "Sensul aerului", false, "Orientarea se copiază exact din plan sau din selecția producătorului."),
    stringParameter("serviceSide", "Parte acces service"),
];
const COMMON_HYDRONIC_PARAMETERS = [
    enumParameter("fluidType", "Tip agent termic", HVAC_COIL_HYDRONIC_FLUIDS, true),
    numberParameter("glycolConcentration", "Concentrație glicol", "%"),
    numberParameter("fluidFlow", "Debit agent termic", "l/s"),
    numberParameter("fluidPressureDrop", "Pierdere de presiune pe agent", "Pa"),
    numberParameter("maximumWorkingPressure", "Presiune maximă de lucru", "bar"),
    stringParameter("supplyConnection", "Racord tur", true),
    stringParameter("returnConnection", "Racord retur", true, "Ordinea tur/retur se copiază exact și nu se inversează automat."),
    stringParameter("connectionSide", "Parte racorduri hidraulice"),
    booleanParameter("airVentIncluded", "Aerisitor inclus"),
    booleanParameter("drainConnectionIncluded", "Racord de golire inclus"),
    booleanParameter("controlValveIncluded", "Vană de reglaj inclusă"),
    stringParameter("controlValveType", "Tip vană de reglaj"),
];
const COMMON_COOLING_PARAMETERS = [
    numberParameter("enteringAirRelativeHumidity", "Umiditate relativă aer la intrare", "%"),
    numberParameter("leavingAirRelativeHumidity", "Umiditate relativă aer la ieșire", "%"),
    numberParameter("sensibleCoolingCapacity", "Putere frigorifică sensibilă", "kW"),
    booleanParameter("condensateTrayIncluded", "Tavă de condens inclusă", true),
    enumParameter("condensateTrayMaterial", "Material tavă de condens", [
        "stainless-steel",
        "galvanized-steel",
        "painted-steel",
        "polymer",
    ]),
    stringParameter("condensateConnection", "Racord evacuare condens", true),
    booleanParameter("dropletEliminatorIncluded", "Separator de picături inclus"),
];
export const HVAC_HEATING_COOLING_COIL_PRODUCT_FAMILIES = [
    {
        id: HOT_WATER_COIL_FAMILY_ID,
        code: "BIA",
        name: "Baterie de încălzire cu apă",
        description: "Baterie montată pe canal, în CTA sau la terminal, utilizată pentru încălzirea ori reîncălzirea aerului cu apă caldă sau amestec apă-glicol.",
        discipline: "heating-cooling",
        kind: "equipment",
        category: "heating-cooling-coil",
        geometryShape: "equipment",
        quantityUnit: "buc",
        parameters: [
            ...COMMON_AIR_SIDE_PARAMETERS,
            numberParameter("heatingCapacity", "Putere termică", "kW", true),
            temperatureParameter("fluidSupplyTemperature", "Temperatură agent pe tur", true),
            temperatureParameter("fluidReturnTemperature", "Temperatură agent pe retur", true, "Regimul se păstrează în ordinea tur/retur din proiect."),
            ...COMMON_HYDRONIC_PARAMETERS,
            booleanParameter("frostProtectionThermostat", "Termostat antiîngheț inclus"),
            ...COMMON_CONSTRUCTION_PARAMETERS,
        ],
        aliases: [
            "baterie încălzire",
            "baterie apă caldă",
            "baterie reîncălzire",
            "hot water coil",
            "duct heater water",
            "BIA",
        ],
        detectableFromCad: true,
        active: true,
    },
    {
        id: CHILLED_WATER_COIL_FAMILY_ID,
        code: "BRA",
        name: "Baterie de răcire cu apă",
        description: "Baterie montată pe canal sau în CTA pentru răcirea și, după caz, dezumidificarea aerului cu apă răcită ori amestec apă-glicol.",
        discipline: "heating-cooling",
        kind: "equipment",
        category: "heating-cooling-coil",
        geometryShape: "equipment",
        quantityUnit: "buc",
        parameters: [
            ...COMMON_AIR_SIDE_PARAMETERS,
            numberParameter("coolingCapacity", "Putere frigorifică totală", "kW", true),
            ...COMMON_COOLING_PARAMETERS,
            temperatureParameter("fluidSupplyTemperature", "Temperatură agent pe tur", true),
            temperatureParameter("fluidReturnTemperature", "Temperatură agent pe retur", true, "Regimul se păstrează în ordinea tur/retur din proiect."),
            ...COMMON_HYDRONIC_PARAMETERS,
            ...COMMON_CONSTRUCTION_PARAMETERS,
        ],
        aliases: [
            "baterie răcire",
            "baterie apă răcită",
            "chilled water coil",
            "cooling coil",
            "BRA",
        ],
        detectableFromCad: true,
        active: true,
    },
    {
        id: REVERSIBLE_WATER_COIL_FAMILY_ID,
        code: "BRV",
        name: "Baterie reversibilă cu apă",
        description: "Baterie unică utilizată sezonier atât pentru încălzirea, cât și pentru răcirea aerului, alimentată dintr-un circuit hidronic reversibil.",
        discipline: "heating-cooling",
        kind: "equipment",
        category: "heating-cooling-coil",
        geometryShape: "equipment",
        quantityUnit: "buc",
        parameters: [
            ...COMMON_AIR_SIDE_PARAMETERS,
            numberParameter("heatingCapacity", "Putere termică", "kW", true),
            numberParameter("coolingCapacity", "Putere frigorifică totală", "kW", true),
            ...COMMON_COOLING_PARAMETERS,
            stringParameter("heatingFluidRegime", "Regim agent în încălzire", true, "Exemplu: 45/40 °C; ordinea tur/retur se păstrează."),
            stringParameter("coolingFluidRegime", "Regim agent în răcire", true, "Exemplu: 7/12 °C; ordinea tur/retur se păstrează."),
            ...COMMON_HYDRONIC_PARAMETERS,
            booleanParameter("frostProtectionThermostat", "Termostat antiîngheț inclus"),
            ...COMMON_CONSTRUCTION_PARAMETERS,
        ],
        aliases: [
            "baterie reversibilă",
            "baterie încălzire răcire",
            "changeover coil",
            "reversible water coil",
            "BRV",
        ],
        detectableFromCad: true,
        active: true,
    },
    {
        id: DIRECT_EXPANSION_COIL_FAMILY_ID,
        code: "BDX",
        name: "Baterie cu detentă directă",
        description: "Baterie frigorifică DX montată pe canal sau în CTA, conectată direct la circuitul de agent frigorific pentru răcire ori funcționare reversibilă.",
        discipline: "refrigeration",
        kind: "equipment",
        category: "heating-cooling-coil",
        geometryShape: "equipment",
        quantityUnit: "buc",
        parameters: [
            ...COMMON_AIR_SIDE_PARAMETERS,
            numberParameter("coolingCapacity", "Putere frigorifică totală", "kW", true),
            numberParameter("heatingCapacity", "Putere termică în regim reversibil", "kW"),
            ...COMMON_COOLING_PARAMETERS,
            stringParameter("refrigerant", "Agent frigorific", true),
            numberParameter("refrigerantCircuitCount", "Număr circuite frigorifice", "buc", true),
            stringParameter("liquidPipeConnections", "Racorduri conductă lichid", true),
            stringParameter("gasPipeConnections", "Racorduri conductă gaz", true, "Pentru fiecare circuit, ordinea lichid/gaz se copiază exact din selecție și nu se inversează."),
            booleanParameter("reversibleOperation", "Funcționare reversibilă"),
            booleanParameter("expansionValveIncluded", "Ventil de expansiune inclus"),
            stringParameter("expansionValveType", "Tip ventil de expansiune"),
            booleanParameter("distributorIncluded", "Distribuitor frigorific inclus"),
            ...COMMON_CONSTRUCTION_PARAMETERS,
        ],
        aliases: [
            "baterie DX",
            "baterie detentă directă",
            "direct expansion coil",
            "evaporator de canal",
            "BDX",
        ],
        detectableFromCad: true,
        active: true,
    },
    {
        id: ELECTRIC_COIL_FAMILY_ID,
        code: "BE",
        name: "Baterie electrică de încălzire",
        description: "Baterie electrică montată pe canal, în CTA sau la terminal, utilizată pentru preîncălzirea, încălzirea ori reîncălzirea aerului.",
        discipline: "heating-cooling",
        kind: "equipment",
        category: "heating-cooling-coil",
        geometryShape: "equipment",
        quantityUnit: "buc",
        parameters: [
            ...COMMON_AIR_SIDE_PARAMETERS,
            numberParameter("heatingCapacity", "Putere termică", "kW", true),
            numberParameter("electricalInput", "Putere electrică absorbită", "kW", true),
            numberParameter("heatingStageCount", "Număr trepte de putere", "buc"),
            enumParameter("controlType", "Tip reglaj putere", HVAC_COIL_ELECTRIC_CONTROL_TYPES, true),
            numberParameter("voltage", "Tensiune alimentare", "V", true),
            numberParameter("frequency", "Frecvență alimentare", "Hz"),
            numberParameter("ratedCurrent", "Curent nominal", "A"),
            stringParameter("powerSupply", "Alimentare electrică", true, "Exemplu: 400 V / 3 Ph / 50 Hz."),
            stringParameter("heatingElementMaterial", "Material elemente de încălzire"),
            booleanParameter("automaticResetThermostat", "Termostat de siguranță cu resetare automată", true),
            booleanParameter("manualResetThermostat", "Termostat de siguranță cu resetare manuală", true),
            booleanParameter("airflowSwitchIncluded", "Presostat sau senzor de debit inclus"),
            booleanParameter("contactorIncluded", "Contactor inclus"),
            booleanParameter("powerControllerIncluded", "Regulator de putere inclus"),
            stringParameter("controlSignal", "Semnal de comandă"),
            stringParameter("electricalProtectionDegree", "Grad de protecție electrică"),
            ...COMMON_CONSTRUCTION_PARAMETERS,
        ],
        aliases: [
            "baterie electrică",
            "încălzitor electric de canal",
            "electric duct heater",
            "electric heating coil",
            "BE",
        ],
        detectableFromCad: true,
        active: true,
    },
];
/*
 * Variantele comerciale se adaugă numai după selectarea
 * producătorilor și a seriilor. Datele de performanță trebuie
 * păstrate împreună cu punctul exact de funcționare folosit
 * în selecție: debit, temperaturi, umiditate și regim de agent.
 */
export const HVAC_HEATING_COOLING_COIL_PRODUCT_VARIANTS = [];
//# sourceMappingURL=hvac-heating-cooling-coil-product-catalog.js.map