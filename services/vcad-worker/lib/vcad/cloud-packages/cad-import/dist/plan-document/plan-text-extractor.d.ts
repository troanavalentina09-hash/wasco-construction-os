import type { CadEntity } from "@v-cad/geometry-engine";
import type { PlanTextFragment } from "./plan-document.js";
export declare class PlanTextExtractor {
    extract(entities: CadEntity[]): PlanTextFragment[];
    normalize(value: string): string;
    private readTextValues;
    private collectTextValues;
    private readPosition;
    private readMetadataString;
    private asPoint;
    private readRotation;
}
//# sourceMappingURL=plan-text-extractor.d.ts.map