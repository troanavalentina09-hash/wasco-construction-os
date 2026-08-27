const numberParameter = (key, label, unit, required = false, description) => ({
    key,
    label,
    valueType: "number",
    unit,
    required,
    description,
    minimum: 0,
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
export const CHILLER_CONDENSER_TYPES = [
    "air-cooled",
    "water-cooled",
];
export const CHILLER_OPERATING_MODES = [
    "cooling-only",
    "reversible-heat-pump",
];
export const CHILLER_INSTALLATION_TYPES = [
    "indoor",
    "outdoor",
];
export const CHILLER_COMPRESSOR_TYPES = [
    "scroll",
    "screw",
    "centrifugal",
    "reciprocating",
];
export const CHILLER_EVAPORATOR_TYPES = [
    "brazed-plate",
    "shell-and-tube",
    "flooded-shell-and-tube",
];
export const CHILLER_CAPACITY_CONTROL_TYPES = [
    "on-off-stages",
    "inverter",
    "slide-valve",
    "variable-speed-drive",
];
export const CHILLER_STARTING_METHODS = [
    "direct-on-line",
    "star-delta",
    "soft-starter",
    "inverter",
];
const CHILLER_FAMILY_ID = "equipment.chiller";
export const HVAC_CHILLER_PRODUCT_FAMILIES = [
    {
        id: CHILLER_FAMILY_ID,
        code: "CH",
        name: "Chiller",
        description: "Echipament frigorific pentru producerea apei răcite, răcit cu aer sau cu apă, disponibil în versiune numai răcire ori reversibilă.",
        discipline: "heating-cooling",
        kind: "equipment",
        category: "chiller",
        geometryShape: "equipment",
        quantityUnit: "buc",
        parameters: [
            enumParameter("condenserType", "Tip răcire condensator", CHILLER_CONDENSER_TYPES, true),
            enumParameter("operatingMode", "Regim funcționare", CHILLER_OPERATING_MODES, true),
            enumParameter("installationType", "Tip montaj", CHILLER_INSTALLATION_TYPES, true),
            enumParameter("compressorType", "Tip compresor", CHILLER_COMPRESSOR_TYPES, true),
            numberParameter("compressorCount", "Număr compresoare", "buc"),
            numberParameter("refrigerantCircuitCount", "Număr circuite frigorifice", "buc"),
            stringParameter("refrigerant", "Agent frigorific", true),
            numberParameter("refrigerantCharge", "Încărcare totală agent frigorific", "kg"),
            enumParameter("evaporatorType", "Tip vaporizator", CHILLER_EVAPORATOR_TYPES),
            enumParameter("capacityControlType", "Tip reglaj capacitate", CHILLER_CAPACITY_CONTROL_TYPES),
            numberParameter("minimumCapacityStep", "Treaptă minimă de capacitate", "%"),
            numberParameter("nominalCoolingCapacity", "Putere frigorifică nominală", "kW", true),
            stringParameter("chilledWaterRegime", "Regim apă răcită", true, "Regimul se copiază exact în ordinea în care apare în plan sau în fișa tehnică; valorile nu se inversează."),
            numberParameter("chilledWaterInletTemperature", "Temperatură intrare apă în vaporizator", "°C"),
            numberParameter("chilledWaterOutletTemperature", "Temperatură ieșire apă din vaporizator", "°C"),
            numberParameter("chilledWaterFlow", "Debit apă răcită", "m3/h"),
            numberParameter("evaporatorPressureDrop", "Pierdere de presiune vaporizator", "Pa"),
            numberParameter("evaporatorMaximumWorkingPressure", "Presiune maximă de lucru vaporizator", "bar"),
            numberParameter("nominalHeatingCapacity", "Putere termică nominală", "kW"),
            stringParameter("hotWaterRegime", "Regim apă caldă", false, "Pentru chillere reversibile; ordinea temperaturilor se păstrează exact."),
            numberParameter("hotWaterFlow", "Debit apă caldă", "m3/h"),
            stringParameter("condenserWaterRegime", "Regim apă condensator", false, "Se completează pentru chillerele răcite cu apă, fără inversarea ordinii temperaturilor."),
            numberParameter("condenserWaterFlow", "Debit apă condensator", "m3/h"),
            numberParameter("condenserPressureDrop", "Pierdere de presiune condensator", "Pa"),
            numberParameter("condenserMaximumWorkingPressure", "Presiune maximă de lucru condensator", "bar"),
            numberParameter("eer", "EER", undefined),
            numberParameter("eseer", "ESEER", undefined),
            numberParameter("seer", "SEER", undefined),
            numberParameter("cop", "COP", undefined),
            numberParameter("scop", "SCOP", undefined),
            numberParameter("iplv", "IPLV", undefined),
            booleanParameter("freeCooling", "Free-cooling integrat"),
            numberParameter("freeCoolingCapacity", "Putere free-cooling", "kW"),
            booleanParameter("heatRecovery", "Recuperare de căldură din condensare"),
            numberParameter("heatRecoveryCapacity", "Putere recuperată", "kW"),
            booleanParameter("integratedHydraulicModule", "Modul hidraulic integrat"),
            numberParameter("pumpCount", "Număr pompe", "buc"),
            numberParameter("pumpAvailablePressure", "Presiune disponibilă pompă", "Pa"),
            booleanParameter("standbyPump", "Pompă de rezervă inclusă"),
            booleanParameter("bufferTank", "Rezervor tampon integrat"),
            numberParameter("bufferTankVolume", "Volum rezervor tampon", "litru"),
            booleanParameter("expansionVessel", "Vas de expansiune integrat"),
            booleanParameter("waterFilter", "Filtru de apă inclus"),
            booleanParameter("flowSwitch", "Flow-switch inclus"),
            booleanParameter("safetyValve", "Supapă de siguranță inclusă"),
            enumParameter("startingMethod", "Metodă pornire", CHILLER_STARTING_METHODS),
            numberParameter("electricalInputPower", "Putere electrică absorbită", "kW"),
            numberParameter("voltage", "Tensiune alimentare", "V"),
            numberParameter("frequency", "Frecvență alimentare", "Hz"),
            numberParameter("ratedCurrent", "Curent nominal", "A"),
            numberParameter("maximumCurrent", "Curent maxim", "A"),
            numberParameter("startingCurrent", "Curent de pornire", "A"),
            stringParameter("powerSupply", "Alimentare electrică", false, "Exemplu: 400 V / 3 Ph / 50 Hz."),
            booleanParameter("integratedAutomation", "Automatizare integrată"),
            stringParameter("communicationProtocols", "Protocoale comunicație", false, "Exemple: Modbus, BACnet, LonWorks sau contacte fără potențial."),
            booleanParameter("bmsReady", "Pregătit pentru BMS"),
            booleanParameter("remoteController", "Controler la distanță inclus"),
            booleanParameter("energyMeter", "Contor de energie integrat"),
            numberParameter("soundPowerLevel", "Nivel de putere sonoră", "dB"),
            numberParameter("soundPressureLevel", "Nivel de presiune sonoră", "dB"),
            numberParameter("minimumOutdoorTemperatureCooling", "Temperatură exterioară minimă în răcire", "°C"),
            numberParameter("maximumOutdoorTemperatureCooling", "Temperatură exterioară maximă în răcire", "°C"),
            numberParameter("minimumOutdoorTemperatureHeating", "Temperatură exterioară minimă în încălzire", "°C"),
            numberParameter("maximumOutdoorTemperatureHeating", "Temperatură exterioară maximă în încălzire", "°C"),
            booleanParameter("lowAmbientKit", "Kit funcționare la temperatură exterioară joasă"),
            numberParameter("width", "Lățime totală", "mm", true),
            numberParameter("height", "Înălțime totală", "mm", true),
            numberParameter("length", "Lungime totală", "mm", true),
            numberParameter("operatingWeight", "Masă în funcționare", "kg"),
            numberParameter("shippingWeight", "Masă la transport", "kg"),
            booleanParameter("antivibrationMounts", "Suporți antivibranți incluși"),
            booleanParameter("protectiveGrilles", "Grile de protecție incluse"),
            stringParameter("evaporatorConnections", "Racorduri circuit apă răcită", false, "Dimensiunea și tipul racordurilor se păstrează exact din fișa tehnică."),
            stringParameter("condenserConnections", "Racorduri circuit apă condensator"),
            stringParameter("condensateConnection", "Racord evacuare condens"),
        ],
        aliases: [
            "chiller",
            "CH",
            "agregat apă răcită",
            "grup frigorific",
            "unitate producere apă răcită",
            "chiller aer-apă",
            "chiller apă-apă",
        ],
        detectableFromCad: true,
        active: true,
    },
];
/*
 * Variantele comerciale vor fi adăugate după alegerea
 * producătorilor și a seriilor. Familia tehnică poate fi deja
 * utilizată de importul CAD și de listele de cantități.
 */
export const HVAC_CHILLER_PRODUCT_VARIANTS = [];
//# sourceMappingURL=hvac-chiller-product-catalog.js.map