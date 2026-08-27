import type { CadEntity } from "@v-cad/geometry-engine";
import type { EquipmentAnnotation } from "./equipment-detection.js";
import { EquipmentTextParser } from "./equipment-text-parser.js";
export declare class EquipmentAnnotationExtractor {
    private readonly parser;
    constructor(parser?: EquipmentTextParser);
    extract(entities: CadEntity[]): EquipmentAnnotation[];
    private readTextValues;
    private collectTextValues;
    private readContext;
    private readPosition;
}
//# sourceMappingURL=equipment-annotation-extractor.d.ts.map