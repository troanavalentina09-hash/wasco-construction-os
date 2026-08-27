import type { DuctSectionZone } from "./duct-section-zone-builder.js";
import type { DuctAnnotationOwnership, DuctDimensionAnnotationInput } from "./duct-annotation-ownership-builder.js";
export interface ResolvedDuctSection {
    widthMm: number;
    heightMm: number;
    annotationId: string;
    annotationLayer: string;
    ownerZoneId: string;
    ownerCenterlineId: string;
    distanceMm: number;
    confidence: number;
    evidence: string[];
}
export interface DuctReductionSectionResolverOptions {
    minOwnershipConfidence?: number;
    minAnnotationConfidence?: number;
}
export declare class DuctReductionSectionResolver {
    private readonly minOwnershipConfidence;
    private readonly minAnnotationConfidence;
    constructor(options?: DuctReductionSectionResolverOptions);
    resolve(zone: DuctSectionZone, ownerships: DuctAnnotationOwnership[], annotations: DuctDimensionAnnotationInput[]): ResolvedDuctSection | undefined;
    private calculateAmbiguityConfidence;
}
//# sourceMappingURL=duct-reduction-section-resolver.d.ts.map