import type { NormalizedSegment } from "./normalized-segment.js";
export declare class TJunctionSplitter {
    split(segments: NormalizedSegment[], tolerance?: number): NormalizedSegment[];
    private buildSpatialIndex;
    private querySpatialIndex;
    private addEndpointIfOnSegment;
    private projectPoint;
    private uniqueAndSort;
    private getBounds;
    private expandBounds;
    private cellKey;
    private distance;
}
//# sourceMappingURL=t-junction-splitter.d.ts.map