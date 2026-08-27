import type { DetectedEquipmentType, EquipmentTechnicalData } from "./equipment-detection.js";
export interface ParsedEquipmentText {
    rawText: string;
    normalizedText: string;
    equipmentType: DetectedEquipmentType;
    equipmentTypeConfidence: number;
    technicalData: EquipmentTechnicalData;
    confidence: number;
}
export declare class EquipmentTextParser {
    parse(rawText: string, context?: string): ParsedEquipmentText;
    normalize(value: string): string;
    private detectType;
    private extractTechnicalData;
    private isFanType;
    private parseDecimal;
    private parseAirflow;
}
//# sourceMappingURL=equipment-text-parser.d.ts.map