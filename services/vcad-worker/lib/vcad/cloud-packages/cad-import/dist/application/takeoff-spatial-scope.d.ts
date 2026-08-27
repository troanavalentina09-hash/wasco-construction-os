import type { CadEntity, CadPoint } from "@v-cad/geometry-engine";
export interface TakeoffSpatialScopeResult {
    enabled: boolean;
    bounds?: {
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
    };
    confidence: number;
    evidence: string[];
    contains(entity: CadEntity): boolean;
    containsPoint(point: CadPoint): boolean;
}
export declare const isTakeoffReferenceEntity: (entity: CadEntity) => boolean;
export declare class TakeoffSpatialScopeBuilder {
    build(entities: CadEntity[]): TakeoffSpatialScopeResult;
    private disabled;
}
//# sourceMappingURL=takeoff-spatial-scope.d.ts.map