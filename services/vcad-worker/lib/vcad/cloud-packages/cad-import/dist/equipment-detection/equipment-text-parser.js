const TYPE_RULES = [
    {
        type: "fan-smoke-extract",
        confidence: 0.98,
        patterns: [
            /\bVENTILATOR(?:UL)?\s+(?:DE\s+)?DESFUMARE\b/,
            /\bEXTRACTOR\s+(?:DE\s+)?FUM\b/,
            /\bSMOKE\s+EXTRACT(?:ION)?\s+FAN\b/,
            /\bVED[-_ ]?\d*\b/,
        ],
    },
    {
        type: "fan-pressurization",
        confidence: 0.98,
        patterns: [
            /\bVENTILATOR(?:UL)?\s+(?:DE\s+)?PRESURIZARE\b/,
            /\bVENTILATOR(?:UL)?\s+(?:DE\s+)?SUPRAPRESIUNE\b/,
            /\bPRESSURIZATION\s+FAN\b/,
            /\bVPS[-_ ]?\d*\b/,
        ],
    },
    {
        type: "fan-jet",
        confidence: 0.98,
        patterns: [
            /\bJET\s*FAN\b/,
            /\bINDUCTION\s+FAN\b/,
            /\bVENTILATOR(?:UL)?\s+(?:CU\s+)?JET\b/,
            /\bVJF[-_ ]?\d*\b/,
        ],
    },
    {
        type: "fan-kitchen-exhaust",
        confidence: 0.96,
        patterns: [
            /\bVENTILATOR.*\bBUCATARIE\b/,
            /\bVENTILATOR.*\bHOTA\b/,
            /\bKITCHEN\s+EXHAUST\s+FAN\b/,
            /\bGREASE\s+EXHAUST\s+FAN\b/,
            /\bVEB[-_ ]?\d*\b/,
        ],
    },
    {
        type: "fan-circular-inline",
        confidence: 0.96,
        patterns: [
            /\bVENTILATOR.*\bCIRCULAR\b/,
            /\bCIRCULAR\s+(?:INLINE\s+)?FAN\b/,
            /\bINLINE\s+CIRCULAR\s+FAN\b/,
            /\bVCI[-_ ]?\d*\b/,
        ],
    },
    {
        type: "fan-rectangular-inline",
        confidence: 0.96,
        patterns: [
            /\bVENTILATOR.*\bRECTANGULAR\b/,
            /\bRECTANGULAR\s+(?:INLINE\s+)?FAN\b/,
            /\bVRI[-_ ]?\d*\b/,
        ],
    },
    {
        type: "fan-centrifugal",
        confidence: 0.95,
        patterns: [
            /\bVENTILATOR.*\bCENTRIFUGAL\b/,
            /\bCENTRIFUGAL\s+FAN\b/,
            /\bFAN\s+BOX\b/,
            /\bVCB[-_ ]?\d*\b/,
        ],
    },
    {
        type: "fan-axial",
        confidence: 0.95,
        patterns: [
            /\bVENTILATOR.*\bAXIAL\b/,
            /\bAXIAL\s+FAN\b/,
        ],
    },
    {
        type: "fan-roof",
        confidence: 0.95,
        patterns: [
            /\bVENTILATOR.*\bACOPERIS\b/,
            /\bROOF\s+FAN\b/,
            /\bVAC[-_ ]?\d+\b/,
        ],
    },
    {
        type: "heat-recovery-unit",
        confidence: 0.98,
        patterns: [
            /\bRECUPERATOR\s+(?:DE\s+)?CALDURA\b/,
            /\bHEAT\s+RECOVERY\s+UNIT\b/,
            /\bHRV[-_ ]?\d*\b/,
            /\bERV[-_ ]?\d*\b/,
        ],
    },
    {
        type: "air-handling-unit",
        confidence: 0.98,
        patterns: [
            /\bMINI\s*CTA\b/,
            /\bMINI\s*AHU\b/,
            /\bCTA[-_ ]?\d*[A-Z]*\b/,
            /\bAHU[-_ ]?\d*[A-Z]*\b/,
            /\bCENTRALA\s+DE\s+TRATARE\s+A\s+AERULUI\b/,
            /\bAIR\s+HANDLING\s+UNIT\b/,
        ],
    },
    {
        type: "chiller",
        confidence: 0.98,
        patterns: [
            /\bCHILLER\b/,
            /\bAGREGAT\s+DE\s+APA\s+RACITA\b/,
            /\bCH[-_ ]?\d+[A-Z]*\b/,
        ],
    },
    {
        type: "vrv-outdoor-unit",
        confidence: 0.97,
        patterns: [
            /\b(?:UE|OU)[-_ ]?(?:VRV|VRF)[-_ ]?\d*\b/,
            /\b(?:VRV|VRF).*\bUNITATE\s+EXTERIOARA\b/,
            /\b(?:VRV|VRF)\s+OUTDOOR\b/,
            /\bDVM[_ -]?OUTDOOR\b/,
        ],
    },
    {
        type: "vrv-indoor-unit",
        confidence: 0.97,
        patterns: [
            /\b(?:UI|IU)[-_ ]?(?:VRV|VRF)[-_ ]?\d*\b/,
            /\b(?:VRV|VRF).*\bUNITATE\s+INTERIOARA\b/,
            /\b(?:VRV|VRF)\s+INDOOR\b/,
            /\bDVM[_ -]?INDOOR\b/,
        ],
    },
    {
        type: "fan-coil",
        confidence: 0.96,
        patterns: [
            /\bVENTILOCONVECTOR\b/,
            /\bFAN\s*COIL\b/,
            /\bFCU[-_ ]?\d*\b/,
            /\bVCV[-_ ]?\d*\b/,
            /\bVC[-_ ]?\d+\b/,
        ],
    },
    {
        type: "heat-pump",
        confidence: 0.96,
        patterns: [
            /\bPOMPA\s+DE\s+CALDURA\b/,
            /\bHEAT\s+PUMP\b/,
            /\bPAC[-_ ]?\d*\b/,
        ],
    },
    {
        type: "cooling-coil",
        confidence: 0.97,
        patterns: [
            /\bBATERIE\s+(?:DE\s+)?RACIRE\b/,
            /\bBATERIE\s+APA\s+RACITA\b/,
            /\bCOOLING\s+COIL\b/,
            /\bCHILLED\s+WATER\s+COIL\b/,
            /\bDIRECT\s+EXPANSION\s+COIL\b/,
        ],
    },
    {
        type: "heating-coil",
        confidence: 0.97,
        patterns: [
            /\bBATERIE\s+(?:DE\s+)?INCALZIRE\b/,
            /\bBATERIE(?:\s+[A-Z]+){1,3}\s+(?:DE\s+)?INCALZIRE\b/,
            /\bBATERIE\s+APA\s+CALDA\b/,
            /\bHEATING\s+COIL\b/,
            /\bHOT\s+WATER\s+COIL\b/,
            /\bELECTRIC\s+HEATING\s+COIL\b/,
        ],
    },
    {
        type: "vav-terminal",
        confidence: 0.96,
        patterns: [
            /\bVAV(?:\s+BOX|[-_ ]?\d*)\b/,
            /\bDEBIT\s+VARIABIL\b/,
            /\bVARIABLE\s+AIR\s+VOLUME\b/,
        ],
    },
    {
        type: "cav-terminal",
        confidence: 0.96,
        patterns: [
            /\bCAV(?:\s+BOX|[-_ ]?\d*)\b/,
            /\bDEBIT\s+CONSTANT\b/,
            /\bCONSTANT\s+AIR\s+VOLUME\b/,
        ],
    },
    {
        type: "fire-damper",
        confidence: 0.97,
        patterns: [
            /\bCLAPETA\s+ANTIFOC\b/,
            /\bFIRE\s+DAMPER\b/,
            /\bCF[-_ ]?\d*\b/,
        ],
    },
    {
        type: "smoke-damper",
        confidence: 0.97,
        patterns: [
            /\bVOLET(?:UL)?\s+DE\s+DESFUMARE\b/,
            /\bSMOKE\s+(?:CONTROL\s+)?DAMPER\b/,
            /\bVD[-_ ]?\d{2,4}[X×]\d{2,4}\b/,
        ],
    },
    {
        type: "damper",
        confidence: 0.91,
        patterns: [
            /\bCLAPETA\b/,
            /\bDAMPER\b/,
            /\bREGISTRU\s+DE\s+REGLAJ\b/,
            /\bVA[-_ ]?\d{2,4}[X×]\d{2,4}\b/,
        ],
    },
    {
        type: "sound-attenuator",
        confidence: 0.96,
        patterns: [
            /\bATENUATOR(?:\s+DE\s+ZGOMOT)?\b/,
            /\bSILENCER\b/,
            /\bATZ[-_ ]?\d*\b/,
        ],
    },
    {
        type: "air-terminal-grille",
        confidence: 0.97,
        patterns: [
            /*
             * Denumire explicită.
             */
            /\bGRILA\b/,
            /\bGRILAJ\b/,
            /\bGRILLE\b/,
            /*
             * Coduri uzuale existente deja.
             */
            /\bGI[-_ ]?\d{2,4}[X×]\d{2,4}\b/,
            /\bGA[-_ ]?\d{2,4}[X×]\d{2,4}\b/,
            /\bBR\s*\d{2,4}[X×]\d{2,4}\b/,
            /*
             * PERLA:
             *
             * GD C20-400x200
             *
             * GD = grilă desfumare.
             */
            /\bGD\s+[A-Z0-9._-]+\s*[- ]?\s*\d{2,4}\s*[X×]\s*\d{2,4}\b/,
            /*
             * Variante:
             *
             * GD-400x200
             * GD 400x200
             */
            /\bGD[-_ ]+\d{2,4}\s*[X×]\s*\d{2,4}\b/,
            /*
             * PERLA:
             *
             * GP C21 450 900
             *
             * GP = grilă presurizare.
             *
             * În desen avem și legenda explicită
             * "Grila presurizare".
             */
            /\bGP\s+[A-Z0-9._-]+\s+\d{2,4}\s+\d{2,5}\b/,
            /*
             * Variantă GP cu A×B.
             */
            /\bGP[-_ ]+\d{2,4}\s*[X×]\s*\d{2,4}\b/,
            /*
             * Grilă exterioară:
             *
             * GExt WLS1000x600
             */
            /\bGEXT\s+[A-Z0-9._-]*\d{2,4}\s*[X×]\s*\d{2,4}\b/,
            /*
             * Variante mai explicite.
             */
            /\bGRILA\s+(?:DE\s+)?DESFUMARE\b/,
            /\bGRILA\s+(?:DE\s+)?PRESURIZARE\b/,
            /\bGRILA\s+EXTERIOARA\b/,
            /\bGRILA\s+EVACUARE\b/,
            /\bGRILA\s+INTRODUCERE\b/,
            /\bGRILA\s+ASPIRATIE\b/,
            /\bGRILA\s+REFULARE\b/,
        ],
    },
    {
        type: "air-terminal-diffuser",
        confidence: 0.94,
        patterns: [
            /\bDIFUZOR\b/,
            /\bDIFFUSER\b/,
            /\bANEMOSTAT\b/,
        ],
    },
    {
        type: "air-filter",
        confidence: 0.9,
        patterns: [
            /\bFILTRU\b/,
            /\bAIR\s+FILTER\b/,
            /\bF[-_ ]?(?:G|M|F|H|U)\d+\b/,
        ],
    },
    {
        type: "humidifier",
        confidence: 0.95,
        patterns: [
            /\bUMIDIFICATOR\b/,
            /\bHUMIDIFIER\b/,
        ],
    },
    {
        type: "plenum-box",
        confidence: 0.93,
        patterns: [
            /\bCUTIE\s+PLENUM\b/,
            /\bPLENUM\b/,
        ],
    },
    {
        type: "pump",
        confidence: 0.9,
        patterns: [
            /\bPOMPA\b/,
            /\bPUMP\b/,
        ],
    },
    {
        type: "fan",
        confidence: 0.82,
        patterns: [
            /\bVENTILATOR\b/,
            /\bFAN\b/,
            /\bVEX[-_ ]?\d*\b/,
            /\bVTI[-_ ]?\d*\b/,
        ],
    },
];
const TAG_PATTERN = /\b(?:(?:CTA|AHU|HRV|ERV|CH|VEX|VTI|VCI|VRI|VCB|VJF|VED|VPS|VEB|VAC|VRV|VRF|FCU|VCV|VC|PAC|VAV|CAV|ATZ|CF|GI|GA|GD|GP|GEXT|VA|VD|BI)[-_ ]?\d+[A-Z0-9._-]*|UVR|MINI\s*CTA)\b/;
const MODEL_PATTERN = /\b(?:MODEL|TIP|TYPE)\s*[:=]\s*([A-Z0-9][A-Z0-9._\/-]*)\b/;
const DIMENSION_PATTERN = /\b(\d{2,4})\s*[X×]\s*(\d{2,4})\b/;
const DIAMETER_PATTERN = /(?:Ø|%%C|\bDN\s*|\bDIA(?:METRU)?\s*)[:=]?\s*(\d{2,4})\b/;
const AIRFLOW_PATTERN = /(?:\bQV?\b|\bDEBIT(?:\s+DE\s+AER)?\b)?\s*[:=]?\s*([0-9][0-9 .']*(?:,[0-9]+)?)\s*(?:M3\s*\/\s*H|M³\s*\/\s*H|MC\s*\/\s*H)\b/;
const PRESSURE_PATTERN = /(?:\bPST\b|\bESP\b|\bDP\b|ΔP|\bPRESIUNE\b)?\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*PA\b/;
const COOLING_CAPACITY_PATTERN = /(?:\bQF\b|\bQC\b|\bCOOLING(?:\s+CAPACITY)?\b|\bPUTERE\s+(?:DE\s+)?(?:RACIRE|FRIGORIFICA)\b|\bBATERIE\s+(?:DE\s+)?RACIRE(?:\s+[A-Z]+){0,4})\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*KW\b/;
const HEATING_CAPACITY_PATTERN = /(?:\bQT\b|\bQH\b|\bHEATING(?:\s+CAPACITY)?\b|\bPUTERE\s+(?:DE\s+)?(?:INCALZIRE|TERMICA|ELECTRICA)\b|\bBATERIE\s+(?:DE\s+)?INCALZIRE(?:\s+[A-Z]+){0,4})\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*KW\b/;
const MOTOR_POWER_PATTERN = /(?:\bPM\b|\bPEL\b|\bP\s*MOTOR\b|\bPUTERE\s+ELECTRICA\s+NOMINALA\s+MOTOR\b|\bMOTOR\b)\s*[:=]?\s*(?:P\s*=\s*)?(\d+(?:[.,]\d+)?)\s*KW\b/;
const GENERIC_POWER_PATTERN = /(?:\bP\b|\bPUTERE\b|\bPOWER\b)?\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*KW\b/;
export class EquipmentTextParser {
    parse(rawText, context = "") {
        const normalizedText = this.normalize(rawText);
        const normalizedContext = this.normalize(context);
        const searchableText = `${normalizedText} ${normalizedContext}`
            .trim();
        const typeMatch = this.detectType(searchableText);
        const technicalData = this.extractTechnicalData(normalizedText, typeMatch.type);
        const technicalValueCount = Object.values(technicalData).filter((value) => value !== undefined).length;
        const confidence = Math.min(0.99, typeMatch.confidence +
            Math.min(0.18, technicalValueCount *
                0.03));
        return {
            rawText,
            normalizedText,
            equipmentType: typeMatch.type,
            equipmentTypeConfidence: typeMatch.confidence,
            technicalData,
            confidence,
        };
    }
    normalize(value) {
        return value
            .replace(/\\P/gi, " ")
            .replace(/%%C/gi, "Ø")
            .replace(/\\[A-Z][^;]*;/gi, " ")
            .replace(/[{}]/g, " ")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toUpperCase()
            .replace(/\s+/g, " ")
            .trim();
    }
    detectType(searchableText) {
        for (const rule of TYPE_RULES) {
            if (rule.patterns.some((pattern) => pattern.test(searchableText))) {
                return {
                    type: rule.type,
                    confidence: rule.confidence,
                };
            }
        }
        return {
            type: "unknown",
            confidence: 0,
        };
    }
    extractTechnicalData(text, equipmentType) {
        const result = {};
        const tagMatch = TAG_PATTERN.exec(text);
        if (tagMatch) {
            result.tag =
                tagMatch[0]
                    .replace(/\s+/g, "-");
        }
        const modelMatch = MODEL_PATTERN.exec(text);
        if (modelMatch) {
            result.model =
                modelMatch[1];
        }
        const dimensionMatch = DIMENSION_PATTERN.exec(text);
        if (dimensionMatch) {
            result.widthMm =
                Number(dimensionMatch[1]);
            result.heightMm =
                Number(dimensionMatch[2]);
        }
        const diameterMatch = DIAMETER_PATTERN.exec(text);
        if (diameterMatch) {
            result.diameterMm =
                Number(diameterMatch[1]);
        }
        const airflowMatch = AIRFLOW_PATTERN.exec(text);
        if (airflowMatch) {
            result.airflowM3h =
                this.parseAirflow(airflowMatch[1]);
        }
        const pressureMatch = PRESSURE_PATTERN.exec(text);
        if (pressureMatch) {
            result.pressurePa =
                this.parseDecimal(pressureMatch[1]);
        }
        const coolingMatch = COOLING_CAPACITY_PATTERN.exec(text);
        if (coolingMatch) {
            result.coolingCapacityKw =
                this.parseDecimal(coolingMatch[1]);
        }
        const heatingMatch = HEATING_CAPACITY_PATTERN.exec(text);
        if (heatingMatch) {
            result.heatingCapacityKw =
                this.parseDecimal(heatingMatch[1]);
        }
        const motorMatch = MOTOR_POWER_PATTERN.exec(text);
        if (motorMatch) {
            result.motorPowerKw =
                this.parseDecimal(motorMatch[1]);
        }
        const genericPowerMatch = GENERIC_POWER_PATTERN.exec(text);
        if (genericPowerMatch &&
            result.coolingCapacityKw ===
                undefined &&
            result.heatingCapacityKw ===
                undefined &&
            result.motorPowerKw ===
                undefined) {
            const power = this.parseDecimal(genericPowerMatch[1]);
            if (this.isFanType(equipmentType)) {
                result.motorPowerKw =
                    power;
            }
            else if (equipmentType ===
                "chiller") {
                result.coolingCapacityKw =
                    power;
            }
            else {
                result.powerKw =
                    power;
            }
        }
        return result;
    }
    isFanType(type) {
        return (type === "fan" ||
            type.startsWith("fan-"));
    }
    parseDecimal(value) {
        return Number(value.replace(",", "."));
    }
    parseAirflow(value) {
        const compact = value.replace(/[ '\u00A0]/g, "");
        if (/^\d{1,3}(?:[.,]\d{3})+$/.test(compact)) {
            return Number(compact.replace(/[.,]/g, ""));
        }
        return this.parseDecimal(compact);
    }
}
//# sourceMappingURL=equipment-text-parser.js.map