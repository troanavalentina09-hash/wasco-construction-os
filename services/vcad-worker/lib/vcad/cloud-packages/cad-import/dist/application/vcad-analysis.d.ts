import type { EquipmentTechnicalData } from "../equipment-detection/equipment-detection.js";
import type { VcadDiscipline } from "@v-cad/construction-model";
import type { PlanDocumentExtractionResult, PlanTitleBlock } from "../plan-document/plan-document.js";
import type { VcadPlanRegionSource, VcadPlanViewportReference } from "../plan-region.js";
export type VcadResolutionStatus = "resolved" | "unresolved";
export type VcadReviewDecision = "pending" | "keep" | "discard";
export interface VcadAnalysisSummary {
    modelSpaceEntities: number;
    paperSpaceEntities: number;
    systems: number;
    semanticSystems: number;
    components: number;
    equipment: number;
    centerlines: number;
    centerlineLengthMm: number;
    junctions: number;
    straightRuns: number;
    resolvedStraightRuns: number;
    unresolvedStraightRuns: number;
    straightPieces: number;
    freeFlangePieces: number;
    fittings: number;
    pipePieces: number;
    unresolvedJunctions: number;
    reviewItems: number;
    bomLines: number;
    sanitaryItems?: number;
    thermalItems?: number;
    electricalItems?: number;
    partitionItems?: number;
    fireItems?: number;
    detectedDiscipline?: VcadDiscipline;
    disciplineConfidence?: number;
}
export interface VcadEquipmentItem {
    id: string;
    type: string;
    tag?: string;
    label: string;
    technicalData: EquipmentTechnicalData;
    x: number;
    y: number;
    layer?: string;
    source: string;
    confidence: number;
    evidence: string[];
    sourceIds?: string[];
}
export interface VcadDuctRunItem {
    id: string;
    systemId: string;
    lengthMm: number;
    geometryWidthMm: number;
    section: string;
    centerlineIds?: string[];
    start?: { x: number; y: number };
    end?: { x: number; y: number };
    widthMm?: number;
    heightMm?: number;
    dimensionSource?: string;
    confidence?: number;
    status: VcadResolutionStatus;
    qualityStatus?: "verified" | "review" | "unresolved";
    qualityReason?: string;
    geometryDifferenceMm?: number;
}
export interface VcadDuctPieceItem {
    id: string;
    code: string;
    type: string;
    label: string;
    parameters: Record<string, number>;
    quantity: number;
    unit: string;
    systemId?: string;
    confidence: number;
    evidence: string[];
    sourceIds?: string[];
    x?: number;
    y?: number;
    detectionMode?: string;
    reviewRequired?: boolean;
    catalogFamilyId?: string;
    catalogCategory?: string;
    catalogKind?: string;
    includeInBom?: boolean;
}
export interface VcadPipeItem {
    id: string;
    circuit: "refrigerant" | "condensate";
    pieceType: "straight" | "elbow" | "tee" | "cross";
    code: string;
    label: string;
    diameterMm?: number;
    lengthMm?: number;
    quantity: number;
    unit: "m" | "buc";
    layer: string;
    confidence: number;
    status: VcadResolutionStatus;
    sourceIds: string[];
}
export interface VcadDisciplineItem {
    id: string;
    discipline: Exclude<VcadDiscipline, "hvac">;
    code: string;
    label: string;
    category: string;
    kind: string;
    parameters: Record<string, string | number | boolean>;
    quantity: number;
    unit: "m" | "m2" | "buc" | "set";
    lengthMm?: number;
    layer?: string;
    x?: number;
    y?: number;
    confidence: number;
    status: VcadResolutionStatus;
    reviewRequired: boolean;
    evidence: string[];
    sourceIds: string[];
}
export interface VcadUnresolvedItem {
    id: string;
    category: "straight-run" | "junction" | "reduction" | "elbow" | "system" | "equipment" | "pipe" | "discipline";
    discipline?: Exclude<VcadDiscipline, "hvac">;
    systemId?: string;
    description: string;
    sourceIds: string[];
}
export interface VcadBomLine {
    id: string;
    category: "duct" | "fitting" | "equipment" | "pipe" | "sanitary" | "thermal" | "electrical" | "partition" | "fire" | "other";
    discipline?: VcadDiscipline;
    code: string;
    description: string;
    parameters: string;
    quantity: number;
    unit: string;
    confidence: number;
    status: VcadResolutionStatus;
    sourceIds: string[];
    reviewItemIds: string[];
}
export interface VcadPreviewLine {
    id: string;
    systemId: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    widthMm: number;
    sourceIds?: string[];
    status: VcadResolutionStatus;
    section?: string;
}
export interface VcadPreviewPolyline {
    id: string;
    layer: string;
    type: string;
    points: Array<{
        x: number;
        y: number;
    }>;
}
export interface VcadPreviewText {
    id: string;
    text: string;
    x: number;
    y: number;
    height?: number;
    rotation?: number;
    layer?: string;
}
export interface VcadPreviewPoint {
    id: string;
    type: string;
    label: string;
    x: number;
    y: number;
    reviewId?: string;
    code?: string;
    status?: VcadResolutionStatus;
    sourceIds?: string[];
    evidence?: string[];
    centerlineId?: string;
    geometry?: VcadPreviewPolyline[];
}
export interface VcadReviewItem {
    id: string;
    category: "fitting" | "equipment" | "discipline" | "unresolved";
    discipline?: Exclude<VcadDiscipline, "hvac">;
    sourceId: string;
    code?: string;
    label: string;
    systemId?: string;
    x: number;
    y: number;
    confidence: number;
    status: VcadResolutionStatus;
    defaultDecision: VcadReviewDecision;
    parameters: Record<string, string | number | boolean>;
    evidence: string[];
    sourceIds: string[];
}
export interface VcadPreview {
    bounds: {
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
    };
    drawingBounds?: {
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
    };
    /**
     * Cadrul planului principal: geometria din jurul traseelor, fără obiecte
     * rătăcite/cartuşe foarte îndepărtate. Este cadrul implicit în viewer.
     */
    planBounds?: {
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
    };
    background: VcadPreviewPolyline[];
    texts?: VcadPreviewText[];
    centerlines: VcadPreviewLine[];
    equipment: VcadPreviewPoint[];
    fittings: VcadPreviewPoint[];
    unresolved: VcadPreviewPoint[];
}
export interface VcadExactTraceRoute {
    sourceId: string;
    routeCode: string;
    layer: string;
    lineType?: string;
    lineTypePatternText?: string;
    lengthMm: number;
    lengthSource?: "AutoCAD Curve" | "geometrie V-CAD";
    points: Array<{
        x: number;
        y: number;
        z?: number;
    }>;
    material?: string;
    DN?: number;
    specTextId?: string;
    specDistanceMm?: number;
    specStatus?: string;
    sourceClass?: "physical" | "reference" | "context";
}
export interface VcadExactTraceText {
    sourceId: string;
    entityType: string;
    layer: string;
    text: string;
    x: number;
    y: number;
    parentBlockName?: string;
    sourceClass?: "physical" | "reference" | "context";
    routeCode?: string;
    material?: string;
    DN?: number;
    nearestRouteSourceId?: string;
    routeDistanceMm?: number;
    associationStatus?: "route-spec" | "physical-text" | "reference" | "context" | "unassigned";
}
export interface VcadExactTrace {
    engine: "AutoCAD Exact Trace";
    routeEntities: VcadExactTraceRoute[];
    routeCandidates?: VcadExactTraceRoute[];
    texts: VcadExactTraceText[];
    summary: {
        routeEntityCount: number;
        textEntityCount: number;
        physicalTextEntityCount?: number;
        referenceTextEntityCount?: number;
        contextTextEntityCount?: number;
        pipeSpecTextCount: number;
        matchedPipeSpecTextCount?: number;
        droppedRouteEntityCount: number;
        unassignedPipeSpecTextCount: number;
        byRoute: Record<string, {
            entities: number;
            lengthMm: number;
            takeoffLengthMm?: number;
            deltaMm?: number;
        }>;
    };
}
export interface VcadPlanResult {
    id: string;
    name: string;
    source: VcadPlanRegionSource;
    bounds: {
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
    };
    layoutNames: string[];
    viewportIds: string[];
    viewports: VcadPlanViewportReference[];
    confidence: number;
    evidence: string[];
    summary: VcadAnalysisSummary;
    titleBlock: PlanTitleBlock;
    legend: PlanDocumentExtractionResult["legendEntries"];
    equipment: VcadEquipmentItem[];
    ductRuns: VcadDuctRunItem[];
    ductPieces: VcadDuctPieceItem[];
    pipes: VcadPipeItem[];
    disciplineItems: VcadDisciplineItem[];
    bom: VcadBomLine[];
    reviewItems: VcadReviewItem[];
    unresolved: VcadUnresolvedItem[];
    warnings: string[];
    exactTrace?: VcadExactTrace;
    preview: VcadPreview;
}
export interface VcadAnalysisResult {
    version: "2.3";
    generatedAt: string;
    documentName: string;
    summary: VcadAnalysisSummary;
    titleBlock: PlanTitleBlock;
    legend: PlanDocumentExtractionResult["legendEntries"];
    equipment: VcadEquipmentItem[];
    ductRuns: VcadDuctRunItem[];
    ductPieces: VcadDuctPieceItem[];
    pipes: VcadPipeItem[];
    disciplineItems: VcadDisciplineItem[];
    bom: VcadBomLine[];
    reviewItems: VcadReviewItem[];
    unresolved: VcadUnresolvedItem[];
    warnings: string[];
    exactTrace?: VcadExactTrace;
    preview: VcadPreview;
    /** Planul principal recomandat pentru afișarea inițială. */
    primaryPlanId?: string;
    plans: VcadPlanResult[];
}
//# sourceMappingURL=vcad-analysis.d.ts.map