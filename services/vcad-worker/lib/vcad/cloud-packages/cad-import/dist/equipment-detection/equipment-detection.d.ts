import type { CadPoint } from "@v-cad/geometry-engine";
import type { PlanDocumentExtractionResult } from "../plan-document/plan-document.js";
export type DetectedEquipmentType = "air-handling-unit" | "heat-recovery-unit" | "chiller" | "fan" | "fan-circular-inline" | "fan-rectangular-inline" | "fan-centrifugal" | "fan-axial" | "fan-roof" | "fan-jet" | "fan-smoke-extract" | "fan-pressurization" | "fan-kitchen-exhaust" | "vrv-outdoor-unit" | "vrv-indoor-unit" | "fan-coil" | "heat-pump" | "cooling-coil" | "heating-coil" | "vav-terminal" | "cav-terminal" | "air-terminal-grille" | "air-terminal-diffuser" | "damper" | "fire-damper" | "smoke-damper" | "sound-attenuator" | "air-filter" | "humidifier" | "plenum-box" | "pump" | "unknown";
export interface EquipmentTechnicalData {
    tag?: string;
    model?: string;
    powerKw?: number;
    motorPowerKw?: number;
    coolingCapacityKw?: number;
    heatingCapacityKw?: number;
    airflowM3h?: number;
    pressurePa?: number;
    diameterMm?: number;
    widthMm?: number;
    heightMm?: number;
}
export interface EquipmentAnnotation {
    id: string;
    sourceEntityId: string;
    layer: string;
    position: CadPoint;
    rawText: string;
    normalizedText: string;
    equipmentType: DetectedEquipmentType;
    equipmentTypeConfidence: number;
    technicalData: EquipmentTechnicalData;
    confidence: number;
}
export type EquipmentEvidenceKind = "text" | "legend" | "component-type" | "block-name" | "layer" | "proximity" | "inside-bounds";
export type EquipmentDetectionSourceKind = "component" | "placement-text" | "specification-text";
export interface EquipmentEvidence {
    kind: EquipmentEvidenceKind;
    sourceId: string;
    description: string;
    score: number;
}
export interface DetectedEquipment {
    id: string;
    type: DetectedEquipmentType;
    sourceKind: EquipmentDetectionSourceKind;
    familyId?: string;
    sourceComponentId?: string;
    sourceEntityIds: string[];
    annotationIds: string[];
    position: CadPoint;
    layer?: string;
    technicalData: EquipmentTechnicalData;
    rawTexts: string[];
    displayLabel: string;
    confidence: number;
    evidence: EquipmentEvidence[];
}
export interface EquipmentDetectionResult {
    equipment: DetectedEquipment[];
    specifications: DetectedEquipment[];
    annotations: EquipmentAnnotation[];
    unassignedAnnotations: EquipmentAnnotation[];
    planDocument: PlanDocumentExtractionResult;
}
//# sourceMappingURL=equipment-detection.d.ts.map