import type { HvacProductFamily, HvacProductVariant } from "./hvac-product.js";
export declare const HVAC_COMPLETE_PRODUCT_FAMILIES: readonly HvacProductFamily[];
export declare const HVAC_COMPLETE_PRODUCT_VARIANTS: readonly HvacProductVariant[];
export declare const HVAC_COMPLETE_PRODUCT_FAMILY_BY_ID: ReadonlyMap<string, HvacProductFamily>;
export declare const HVAC_COMPLETE_PRODUCT_FAMILY_BY_CODE: ReadonlyMap<string, HvacProductFamily[]>;
export declare const searchHvacProductFamilies: (query: string) => HvacProductFamily[];
//# sourceMappingURL=hvac-complete-product-catalog.d.ts.map