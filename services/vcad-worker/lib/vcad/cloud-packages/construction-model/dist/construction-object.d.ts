import type { Geometry } from "./geometry.js";
import type { SourceReference } from "./source-reference.js";
import type { Confidence, ObjectCategory } from "./types.js";
export interface ConstructionObject {
    id: string;
    category: ObjectCategory;
    subtype: string;
    geometry: Geometry;
    parameters: Record<string, unknown>;
    confidence: Confidence;
    source: SourceReference;
}
//# sourceMappingURL=construction-object.d.ts.map