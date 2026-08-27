export type VcadDiscipline = "hvac" | "sanitary" | "thermal" | "electrical" | "partition" | "fire";
export type VcadCatalogQuantityUnit = "m" | "m2" | "buc" | "set";
export interface VcadDisciplineProductFamily {
    id: string;
    code: string;
    name: string;
    description: string;
    discipline: VcadDiscipline;
    category: string;
    kind: string;
    quantityUnit: VcadCatalogQuantityUnit;
    parameters: string[];
    aliases: string[];
    detectableFromCad: boolean;
    sourceLabel?: string;
    sourceUrl?: string;
}
export interface VcadDisciplineProductVariant {
    id: string;
    familyId: string;
    name: string;
    manufacturer?: string;
    articleCode?: string;
    sourceUrl?: string;
    parameterValues: Record<string, string | number | boolean>;
}
//# sourceMappingURL=vcad-discipline-product.d.ts.map