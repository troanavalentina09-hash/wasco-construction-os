import type { DuctPieceType, DuctPieceUnit } from "./duct-piece.js";
export interface DuctPieceDefinition {
    type: DuctPieceType;
    code: string;
    label: string;
    unit: DuctPieceUnit;
}
export declare const DUCT_PIECE_CATALOG: Record<DuctPieceType, DuctPieceDefinition>;
//# sourceMappingURL=duct-piece-catalog.d.ts.map