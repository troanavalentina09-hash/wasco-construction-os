import type { CadEntity } from "@v-cad/geometry-engine";
import { EquipmentTextParser } from "../equipment-detection/equipment-text-parser.js";
import type { PlanDocumentExtractionContext, PlanDocumentExtractionResult } from "./plan-document.js";
import { PlanTextExtractor } from "./plan-text-extractor.js";
export interface PlanDocumentExtractorConfig {
    legendClusterLinkDistanceMm: number;
    maxLegendCodeDescriptionDistanceMm: number;
    maxTitleBlockLabelValueDistanceMm: number;
    titleBlockRowToleranceMm: number;
}
export declare class PlanDocumentExtractor {
    private readonly textExtractor;
    private readonly equipmentTextParser;
    private readonly config;
    constructor(config?: Partial<PlanDocumentExtractorConfig>, textExtractor?: PlanTextExtractor, equipmentTextParser?: EquipmentTextParser);
    extract(entities: CadEntity[], context?: PlanDocumentExtractionContext): PlanDocumentExtractionResult;
    private extractLegend;
    private createLegendEntry;
    private extractTitleBlock;
    private connectedRegion;
    private nearestTitleBlockValue;
    private legendPairScore;
    private bestLegendDescription;
    private looksLikeEquipmentLegendCode;
    private looksLikeLegendCode;
    private looksLikeSpecification;
    private legendCategory;
    private extractAttributes;
    private logicalLines;
    private inlineValue;
    private isExactLabel;
    private isTitleBlockLabel;
    private isStrongTitleBlockAnchor;
    private isValidTitleBlockValue;
    private isTechnicalSpecificationLabel;
    private normalizeAttributeLabel;
    private isKnownTitleBlockAttribute;
    private isTitleBlockAttribute;
    private setTitleBlockField;
    private distance;
}
//# sourceMappingURL=plan-document-extractor.d.ts.map