import type { CadEntity } from "@v-cad/geometry-engine";
import { DuctCenterlinePairingBuilder, type DuctCenterlineSegment } from "./duct-centerline-pairing-builder.js";
import type { DuctDimensionAnnotation } from "../duct-pieces/duct-dimension-annotation-extractor.js";
export interface DuctCenterlineDiscoveryResult {
    candidateEntities: number;
    layerGroups: number;
    seededLayerGroups: number;
    centerlines: DuctCenterlineSegment[];
}
export declare class DuctCenterlineDiscoveryBuilder {
    private readonly pairingBuilder;
    constructor(pairingBuilder?: DuctCenterlinePairingBuilder);
    build(entities: CadEntity[], annotations?: DuctDimensionAnnotation[]): DuctCenterlineDiscoveryResult;
    merge(primary: DuctCenterlineSegment[], discovered: DuctCenterlineSegment[]): DuctCenterlineSegment[];
    private buildForLayers;
    private isEligibleSeedLayer;
    private annotationSeedLayers;
    private expandTrustedSeededLayers;
    private bestConfirmedByAnnotations;
    private distancePointToEntity;
    private distancePointToSegment;
    private normalizeLayer;
    private deduplicate;
    private samePhysicalCenterline;
    private mergePhysicalCenterlines;
    private preferredCenterline;
    private isDiscoverySystem;
    private unitDirection;
    private projectOnAxis;
    private distancePointToInfiniteLine;
}
//# sourceMappingURL=duct-centerline-discovery-builder.d.ts.map