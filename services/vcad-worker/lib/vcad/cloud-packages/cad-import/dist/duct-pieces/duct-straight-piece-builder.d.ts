import type { DuctPiece } from "./duct-piece.js";
import type { ResolvedDuctStraightRun } from "./duct-straight-run-dimension-resolver.js";
import type { InferredDuctStraightRun } from "./duct-straight-run-inference-resolver.js";
type AnyResolvedStraightRun = ResolvedDuctStraightRun | InferredDuctStraightRun;
export interface DuctStraightPieceBuildResult {
    pieces: DuctPiece[];
    freeFlangePieces: number;
    acceptedRuns: number;
    rejectedRuns: number;
    acceptedDirectRuns: number;
    acceptedInferredRuns: number;
    rejectedDirectRuns: number;
    rejectedInferredRuns: number;
    totalRunLengthMm: number;
    totalStockLengthMm: number;
    wasteMm: number;
}
export declare class DuctStraightPieceBuilder {
    build(runs: AnyResolvedStraightRun[]): DuctStraightPieceBuildResult;
    private allocateStock;
    private createPiece;
}
export {};
//# sourceMappingURL=duct-straight-piece-builder.d.ts.map