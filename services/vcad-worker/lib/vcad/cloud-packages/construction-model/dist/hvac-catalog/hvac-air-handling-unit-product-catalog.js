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
export const AHU_CONFIGURATIONS = [
    "supply-only",
    "extract-only",
    "double-flow",
];
export const AHU_INSTALLATION_TYPES = [
    "indoor",
    "outdoor",
];
export const AHU_CONSTRUCTION_TYPES = [
    "compact",
    "modular",
];
export const AHU_HEAT_RECOVERY_TYPES = [
    "none",
    "plate-crossflow",
    "plate-counterflow",
    "rotary",
    "run-around-coil",
];
export const AHU_FAN_TYPES = [
    "ec-plug-fan",
    "ac-plug-fan",
    "centrifugal-forward-curved",
    "centrifugal-backward-curved",
];
export const AHU_HEATING_COIL_TYPES = [
    "none",
    "hot-water",
    "electric",
    "direct-expansion",
    "refrigerant",
];
export const AHU_COOLING_COIL_TYPES = [
    "none",
    "chilled-water",
    "direct-expansion",
    "refrigerant",
];
export const AHU_ACCESS_SIDES = [
    "left",
    "right",
    "both",
];
const AHU_FAMILY_ID = "equipment.air-handling-unit";
export const HVAC_AIR_HANDLING_UNIT_PRODUCT_FAMILIES = [
    {
        id: AHU_FAMILY_ID,
        code: "CTA",
        name: "Centrală de tratare a aerului",
        description: "Echipament compact sau modular pentru introducerea, evacuarea, filtrarea, recuperarea energiei și tratarea termică ori higrometrică a aerului.",
        discipline: "ventilation",
        kind: "equipment",
        category: "air-handling-unit",
        geometryShape: "equipment",
        quantityUnit: "buc",
        parameters: [
            enumParameter("configuration", "Configurație aer", AHU_CONFIGURATIONS, true, "Introducere, evacuare sau dublu flux."),
            enumParameter("constructionType", "Tip construcție", AHU_CONSTRUCTION_TYPES, true),
            enumParameter("installationType", "Tip montaj", AHU_INSTALLATION_TYPES, true),
            stringParameter("orientation", "Orientare racorduri", false, "Ordinea și direcția racordurilor, copiate exact din plan sau fișa tehnică."),
            enumParameter("accessSide", "Parte de acces service", AHU_ACCESS_SIDES),
            numberParameter("supplyAirflow", "Debit aer introdus", "m3/h"),
            numberParameter("extractAirflow", "Debit aer evacuat", "m3/h"),
            numberParameter("supplyExternalStaticPressure", "Presiune statică externă introducere", "Pa"),
            numberParameter("extractExternalStaticPressure", "Presiune statică externă evacuare", "Pa"),
            booleanParameter("heatRecovery", "Recuperare de căldură", true),
            enumParameter("heatRecoveryType", "Tip recuperator", AHU_HEAT_RECOVERY_TYPES, true),
            numberParameter("heatRecoveryEfficiency", "Randament recuperare", "%"),
            booleanParameter("heatRecoveryBypass", "Bypass recuperator"),
            booleanParameter("frostProtection", "Protecție antiîngheț"),
            enumParameter("heatingCoilType", "Tip baterie de încălzire", AHU_HEATING_COIL_TYPES, true),
            numberParameter("heatingCapacity", "Putere baterie de încălzire", "kW"),
            stringParameter("heatingFluidRegime", "Regim agent termic încălzire", false, "Exemplu: 60/40 °C. Ordinea temperaturilor se păstrează."),
            enumParameter("coolingCoilType", "Tip baterie de răcire", AHU_COOLING_COIL_TYPES, true),
            numberParameter("coolingCapacity", "Putere baterie de răcire", "kW"),
            stringParameter("coolingFluidRegime", "Regim agent frigorific sau apă răcită", false, "Exemplu: 7/12 °C. Ordinea temperaturilor se păstrează."),
            booleanParameter("condensateDrain", "Racord evacuare condens"),
            booleanParameter("humidifier", "Umidificator inclus"),
            numberParameter("humidificationCapacity", "Capacitate de umidificare", "kg/h"),
            enumParameter("supplyFanType", "Tip ventilator introducere", AHU_FAN_TYPES),
            numberParameter("supplyFanPower", "Putere ventilator introducere", "kW"),
            enumParameter("extractFanType", "Tip ventilator evacuare", AHU_FAN_TYPES),
            numberParameter("extractFanPower", "Putere ventilator evacuare", "kW"),
            booleanParameter("variableSpeedControl", "Control turație variabilă"),
            stringParameter("supplyFilterStages", "Trepte filtrare introducere", false, "Clasele și ordinea filtrelor se păstrează exact ca în fișa tehnică."),
            stringParameter("extractFilterStages", "Trepte filtrare evacuare"),
            booleanParameter("filterPressureMonitoring", "Monitorizare presiune filtre"),
            booleanParameter("integratedSilencer", "Atenuator de zgomot integrat"),
            numberParameter("soundPowerLevel", "Nivel de putere sonoră", "dB"),
            numberParameter("electricalPower", "Putere electrică totală", "kW"),
            numberParameter("voltage", "Tensiune alimentare", "V"),
            numberParameter("frequency", "Frecvență alimentare", "Hz"),
            numberParameter("ratedCurrent", "Curent nominal", "A"),
            booleanParameter("integratedAutomation", "Automatizare integrată"),
            stringParameter("communicationProtocols", "Protocoale comunicație", false, "Exemple: Modbus, BACnet, KNX sau contacte fără potențial."),
            booleanParameter("bmsReady", "Pregătită pentru BMS"),
            booleanParameter("fireAlarmInterface", "Interfață cu instalația de detectare incendiu"),
            booleanParameter("smokeDetectorInterface", "Interfață detector de fum"),
            numberParameter("width", "Lățime totală", "mm", true),
            numberParameter("height", "Înălțime totală", "mm", true),
            numberParameter("length", "Lungime totală", "mm", true),
            numberParameter("weight", "Masă echipament", "kg"),
            numberParameter("panelThickness", "Grosime panou carcasă", "mm"),
            booleanParameter("baseFrame", "Cadru de bază inclus"),
            booleanParameter("weatherproofRoof", "Acoperiș de protecție exterior"),
            booleanParameter("antivibrationMounts", "Suporți antivibranți incluși"),
            booleanParameter("flexibleConnections", "Racorduri flexibile incluse"),
            stringParameter("ductConnections", "Dimensiuni racorduri tubulatură", false, "Dimensiunile A×B se păstrează în ordinea în care apar în plan sau în fișa tehnică."),
            stringParameter("hydraulicConnections", "Racorduri hidraulice"),
            stringParameter("refrigerantConnections", "Racorduri agent frigorific"),
            stringParameter("condensateConnection", "Dimensiune racord condens"),
        ],
        aliases: [
            "CTA",
            "centrală tratare aer",
            "unitate tratare aer",
            "AHU",
            "air handling unit",
            "centrală ventilație",
        ],
        detectableFromCad: true,
        active: true,
    },
];
/*
 * Variantele comerciale se adaugă numai după alegerea
 * producătorilor și a seriilor. Nu introducem un model generic
 * drept produs comercial și nu inventăm performanțe.
 */
export const HVAC_AIR_HANDLING_UNIT_PRODUCT_VARIANTS = [];
//# sourceMappingURL=hvac-air-handling-unit-product-catalog.js.map