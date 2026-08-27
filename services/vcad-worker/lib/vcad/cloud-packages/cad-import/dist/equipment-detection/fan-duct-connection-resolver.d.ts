import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepComponent } from "../component-extraction/mep-component.js";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
export type FanDuctAxis = "horizontal" | "vertical";
export type FanDuctPortSide = "negative" | "positive";
export type FanDuctDataStatus = "resolved" | "ambiguous" | "unresolved";
export type FanDuctEvidenceSource = "direct-annotation" | "straight-run" | "inferred-run";
export interface FanDuctDimensionEvidence {
    centerlineId: string;
    widthMm: number;
    heightMm: number;
    airflowM3h?: number;
    annotationId?: string;
    rawText?: string;
    confidence: number;
    source: FanDuctEvidenceSource;
}
export interface ResolvedFanDuctData {
    widthMm: number;
    heightMm: number;
    airflowM3h?: number;
    annotationId?: string;
    rawText?: string;
    confidence: number;
    source: FanDuctEvidenceSource;
}
type StopReason = "dead-end" | "junction" | "equipment" | "loop" | "maximum-distance";
export interface FanDuctCrossedReduction {
    fromCenterlineId: string;
    toCenterlineId: string;
    fromWidthMm: number;
    toWidthMm: number;
}
export interface FanDuctConnectionPath {
    port: FanDuctPortSide;
    seedCenterlineId: string;
    seedEndpoint: "start" | "end";
    endpointDistanceMm: number;
    angleDifferenceDeg: number;
    centerlineIds: string[];
    traversedLengthMm: number;
    crossedReductions: FanDuctCrossedReduction[];
    stopReason: StopReason;
    dataStatus: FanDuctDataStatus;
    resolvedData?: ResolvedFanDuctData;
    conflictingEvidence: FanDuctDimensionEvidence[];
}
export interface FanDuctConnectionResult {
    fanId: string;
    axis: FanDuctAxis;
    geometryStatus: "connected" | "unresolved";
    dataStatus: FanDuctDataStatus;
    connectedPorts: FanDuctPortSide[];
    unresolvedPorts: FanDuctPortSide[];
    paths: FanDuctConnectionPath[];
    resolvedData?: ResolvedFanDuctData;
    conflictingEvidence: FanDuctDimensionEvidence[];
}
export interface FanDuctConnectionResolverConfig {
    endpointToleranceMm: number;
    alignmentToleranceDeg: number;
    seedAmbiguityToleranceMm: number;
    nodeToleranceMm: number;
    sameSystemNodeToleranceMm: number;
    directionGroupingToleranceDeg: number;
    minimumWidthToleranceMm: number;
    widthToleranceRatio: number;
    equipmentClearanceMm: number;
    maximumTraversalMm: number;
    minimumDirectEvidenceConfidence: number;
    minimumEvidenceConfidence: number;
    conflictPathToleranceMm: number;
}
export declare class FanDuctConnectionResolver {
    private readonly config;
    constructor(config?: Partial<FanDuctConnectionResolverConfig>);
    resolveAll(fans: MepComponent[], centerlines: DuctCenterlineSegment[], entities: CadEntity[], evidence?: FanDuctDimensionEvidence[], barriers?: MepComponent[]): FanDuctConnectionResult[];
    resolve(fan: MepComponent, centerlines: DuctCenterlineSegment[], entities: CadEntity[], evidence?: FanDuctDimensionEvidence[], barriers?: MepComponent[]): FanDuctConnectionResult;
    private fanAxis;
    private ports;
    private endpoints;
    private seeds;
    private pointsOutward;
    private walk;
    private nextGroups;
    private pathData;
    private combine;
    private conflicts;
    private resolvedConflicts;
    private evidenceMap;
    private layerMap;
    private layersCompatible;
    private widthsCompatible;
    private hasBarrier;
    private axisAngle;
}
export {};
//# sourceMappingURL=fan-duct-connection-resolver.d.ts.map