export type DuctPieceType = "straight-duct" | "reduction" | "lateral-branch" | "bilateral-branch" | "rectangular-elbow" | "tee" | "reduced-tee" | "pants-branch" | "eccentric-transition" | "square-elbow" | "offset-piece" | "yaka" | "concentric-transition" | "turning-vane-elbow" | "end-cap" | "plenum" | "catalog-ductwork-piece";
export type DuctPieceUnit = "m" | "buc";
export interface DuctPieceParameters {
    A?: number;
    A1?: number;
    A2?: number;
    B?: number;
    B1?: number;
    B2?: number;
    C?: number;
    D?: number;
    R?: number;
    L?: number;
    e?: number;
    f?: number;
    angle?: number;
    diameter?: number;
    diameter1?: number;
    diameter2?: number;
    diameter3?: number;
    diameter4?: number;
    width?: number;
    height?: number;
    length?: number;
    radius?: number;
    offsetE?: number;
    offsetF?: number;
    radiusRatio?: number;
    [key: string]: number | undefined;
}
export interface DuctPiece {
    id: string;
    type: DuctPieceType;
    code: string;
    label: string;
    parameters: DuctPieceParameters;
    unit: DuctPieceUnit;
    quantity: number;
    sourceEntityIds: string[];
    sourceSystemId?: string;
    confidence: number;
    evidence: string[];
    position?: {
        x: number;
        y: number;
        z?: number;
    };
    detectionMode?: "geometry-shape" | "centerline-topology" | "boundary-transition" | "catalog-block" | "catalog-text" | "catalog-product" | "straight-run" | "topology";
    reviewRequired?: boolean;
    catalogFamilyId?: string;
    catalogCategory?: string;
    catalogKind?: string;
    includeInBom?: boolean;
}
//# sourceMappingURL=duct-piece.d.ts.map