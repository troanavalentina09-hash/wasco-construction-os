import type { MepComponent } from "../component-extraction/mep-component.js";
import { FanComponentAssemblyBuilder } from "../component-extraction/fan-component-assembly-builder.js";
import type { EquipmentDetectionResult } from "./equipment-detection.js";
import { EquipmentAnnotationExtractor } from "./equipment-annotation-extractor.js";
import type { PlanDocumentExtractionContext } from "../plan-document/plan-document.js";
import { PlanDocumentExtractor } from "../plan-document/plan-document-extractor.js";
import { EquipmentTextParser } from "./equipment-text-parser.js";
export interface EquipmentDetectorConfig {
    maxComponentAssociationDistanceMm: number;
    maxTextClusterDistanceMm: number;
    minimumAssociationScore: number;
    minimumTextOnlyConfidence: number;
}
export declare class EquipmentDetector {
    private readonly annotationExtractor;
    private readonly fanAssemblyBuilder;
    private readonly textParser;
    private readonly planDocumentExtractor;
    private readonly config;
    constructor(config?: Partial<EquipmentDetectorConfig>, annotationExtractor?: EquipmentAnnotationExtractor, fanAssemblyBuilder?: FanComponentAssemblyBuilder, textParser?: EquipmentTextParser, planDocumentExtractor?: PlanDocumentExtractor);
    detect(entities: Parameters<EquipmentAnnotationExtractor["extract"]>[0], components: MepComponent[], context?: PlanDocumentExtractionContext): EquipmentDetectionResult;
    private buildComponentCandidates;
    private assignAnnotations;
    private buildComponentEquipment;
    private buildTextOnlyEquipment;
    private isReferenceOnlyEquipmentText;
    private isDuctPerformanceAnnotation;
    private isSpecificationAnnotation;
    private attachSpecifications;
    private attachLegendSpecifications;
    private isEligibleComponentAnnotation;
    private normalizeIdentity;
    private identityTokens;
    private specificationContainsIdentity;
    private associationScore;
    private typeCompatibilityScore;
    private resolveType;
    private mergeTechnicalData;
    private componentContext;
    private componentTypeToEquipmentType;
    private distanceToBounds;
    private pointDistance;
    private isFanType;
    private isDamperType;
    private isAirTerminalType;
    private familyId;
    private displayLabel;
    private formatNumber;
}
//# sourceMappingURL=equipment-detector.d.ts.map