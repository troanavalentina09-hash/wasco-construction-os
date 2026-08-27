import type { CadEntity } from "@v-cad/geometry-engine";
import type { NormalizedSegment } from "./normalized-segment.js";
import { TJunctionSplitter } from "./t-junction-splitter.js";
export declare class GraphNormalizer {
    private readonly tJunctionSplitter;
    constructor(tJunctionSplitter?: TJunctionSplitter);
    normalize(entities: CadEntity[]): NormalizedSegment[];
}
//# sourceMappingURL=graph-normalizer.d.ts.map