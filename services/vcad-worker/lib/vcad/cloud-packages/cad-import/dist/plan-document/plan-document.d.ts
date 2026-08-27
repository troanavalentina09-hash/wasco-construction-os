import type { CadEntity, CadPoint } from "@v-cad/geometry-engine";
import type { DetectedEquipmentType, EquipmentTechnicalData } from "../equipment-detection/equipment-detection.js";
export interface PlanTextFragment {
    id: string;
    sourceEntityId: string;
    layer: string;
    attributeTag?: string;
    parentBlockId?: string;
    parentBlockName?: string;
    position: CadPoint;
    rotationDeg?: number;
    rawText: string;
    normalizedText: string;
}
export type PlanLegendEntryCategory = "equipment" | "duct-material" | "air-control" | "filter" | "fire-protection" | "general";
export interface PlanLegendEntry {
    id: string;
    code?: string;
    category: PlanLegendEntryCategory;
    description: string;
    rawTexts: string[];
    sourceEntityIds: string[];
    position: CadPoint;
    equipmentType: DetectedEquipmentType;
    technicalData: EquipmentTechnicalData;
    attributes: Record<string, string>;
    confidence: number;
}
export interface PlanMetadataValue {
    value: string;
    rawText: string;
    sourceEntityIds: string[];
    confidence: number;
}
export interface PlanTitleBlock {
    client?: PlanMetadataValue;
    projectName?: PlanMetadataValue;
    projectAddress?: PlanMetadataValue;
    designer?: PlanMetadataValue;
    chiefDesigner?: PlanMetadataValue;
    projectManager?: PlanMetadataValue;
    drawnBy?: PlanMetadataValue;
    checkedBy?: PlanMetadataValue;
    approvedBy?: PlanMetadataValue;
    phase?: PlanMetadataValue;
    discipline?: PlanMetadataValue;
    drawingTitle?: PlanMetadataValue;
    drawingNumber?: PlanMetadataValue;
    scale?: PlanMetadataValue;
    date?: PlanMetadataValue;
    revision?: PlanMetadataValue;
    additionalFields: Record<string, PlanMetadataValue>;
}
export interface PlanDocumentExtractionResult {
    documentName?: string;
    textFragments: PlanTextFragment[];
    legendEntries: PlanLegendEntry[];
    titleBlock: PlanTitleBlock;
    legendSourceEntityIds: string[];
    titleBlockSourceEntityIds: string[];
}
export interface PlanDocumentExtractionContext {
    documentName?: string;
    documentEntities?: CadEntity[];
}
//# sourceMappingURL=plan-document.d.ts.map