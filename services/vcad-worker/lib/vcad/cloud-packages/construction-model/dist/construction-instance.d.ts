import type { Geometry } from "./geometry.js";
import type { SourceReference } from "./source-reference.js";
import type { Confidence } from "./types.js";
export interface ConstructionInstance {
    id: string;
    typeId: string;
    geometry: Geometry;
    parameters: Record<string, unknown>;
    confidence: Confidence;
    source: SourceReference;
}
//# sourceMappingURL=construction-instance.d.ts.map