export type HvacProductUnit = "buc" | "m" | "m2" | "m3" | "kg" | "litru" | "set" | "rola" | "cutie" | "pereche" | "pachet";
export type HvacParameterUnit = "mm" | "m" | "mm2" | "m2" | "mm3" | "m3" | "kg" | "litru" | "l/s" | "m/s" | "m3/h" | "Pa" | "bar" | "W" | "kW" | "V" | "N" | "A" | "Hz" | "Nm" | "rpm" | "dB" | "°C" | "%" | "grade" | "buc" | "W/mK" | "min" | "µm" | "kg/h";
export type HvacDiscipline = "ventilation" | "smoke-control" | "air-conditioning" | "refrigeration" | "heating-cooling" | "condensate" | "controls" | "installation";
export type HvacProductKind = "duct" | "fitting" | "terminal" | "equipment" | "control-device" | "pipe" | "pipe-fitting" | "insulation" | "support" | "accessory" | "consumable";
export type HvacProductCategory = "rectangular-ductwork" | "circular-ductwork" | "smoke-control-ductwork" | "flexible-ductwork" | "air-terminal" | "air-control-device" | "sound-attenuation" | "duct-insulation" | "mounting-and-fixing" | "sheet-metal" | "air-handling-unit" | "heat-recovery-unit" | "chiller" | "heat-pump" | "vrv-vrf-outdoor-unit" | "vrv-vrf-indoor-unit" | "vrv-vrf-distribution" | "fan-coil" | "fan" | "heating-cooling-coil" | "vav-cav-terminal" | "air-filter" | "humidification" | "refrigerant-pipe" | "refrigerant-fitting" | "refrigerant-insulation" | "condensate-pipe" | "condensate-fitting" | "condensate-pump" | "hydronic-pipe" | "hydronic-fitting" | "valve" | "pump" | "expansion-vessel" | "automation" | "electrical-accessory" | "other";
export type HvacGeometryShape = "rectangular" | "circular" | "oval" | "linear" | "flexible" | "equipment" | "none";
export type HvacParameterValue = string | number | boolean;
export type HvacParameterValueType = "number" | "string" | "boolean" | "enum";
export interface HvacProductParameterDefinition {
    key: string;
    label: string;
    valueType: HvacParameterValueType;
    unit?: HvacParameterUnit;
    required: boolean;
    description?: string;
    minimum?: number;
    maximum?: number;
    allowedValues?: readonly string[];
}
export type HvacProductParameterValues = Record<string, HvacParameterValue>;
export interface HvacProductFamily {
    id: string;
    code: string;
    name: string;
    description?: string;
    discipline: HvacDiscipline;
    kind: HvacProductKind;
    category: HvacProductCategory;
    geometryShape: HvacGeometryShape;
    quantityUnit: HvacProductUnit;
    parameters: readonly HvacProductParameterDefinition[];
    aliases?: readonly string[];
    detectableFromCad: boolean;
    active: boolean;
}
export interface HvacProductVariant {
    id: string;
    familyId: string;
    name: string;
    manufacturer?: string;
    supplier?: string;
    articleCode?: string;
    sourceUrl?: string;
    parameterValues: HvacProductParameterValues;
    description?: string;
    active: boolean;
}
export type HvacProductSelectionSource = "cad-detection" | "annotation" | "catalog-selection" | "manual" | "inference";
export interface HvacProductSelection {
    id: string;
    familyId: string;
    variantId?: string;
    quantity: number;
    unit: HvacProductUnit;
    parameterValues: HvacProductParameterValues;
    source: HvacProductSelectionSource;
    sourceEntityIds: string[];
    sourceSystemId?: string;
    confidence: number;
    evidence: string[];
}
export interface HvacProductValidationResult {
    valid: boolean;
    missingParameters: string[];
    invalidParameters: Array<{
        key: string;
        reason: string;
    }>;
}
//# sourceMappingURL=hvac-product.d.ts.map