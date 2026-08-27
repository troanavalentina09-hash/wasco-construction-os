import type { CadEntity } from "@v-cad/geometry-engine";
import type { DuctPiece } from "./duct-piece.js";
export declare class DuctProductCatalogDetector {
    private readonly families;
    detect(entities: CadEntity[]): DuctPiece[];
    private match;
    private containsCode;
    private containsAlias;
    private parseParameters;
    private quantityFor;
    private textHasPhysicalContext;
    private groups;
    private position;
    private blockText;
    private contentText;
    private metadataString;
    private normalize;
    private escapeRegex;
    private deduplicate;
}
//# sourceMappingURL=duct-product-catalog-detector.d.ts.map