export interface BomItem {
    id: string;
    article: string;
    category: string;
    subtype: string;
    unit: "buc" | "m" | "m2" | "m3" | "kg";
    quantity: number;
    parameters: Record<string, unknown>;
    instanceIds: string[];
}
export interface BomResult {
    id: string;
    analysisId: string;
    items: BomItem[];
    createdAt: string;
}
//# sourceMappingURL=bom.d.ts.map