import type { DuctReductionShapeCandidate } from "./duct-reduction-shape-detector.js";
export interface DuctReductionShapeValidationResult {
    accepted: DuctReductionShapeCandidate[];
    rejected: DuctReductionShapeCandidate[];
    inputCandidates: number;
    acceptedCandidates: number;
    rejectedCandidates: number;
    rejectedByConfidence: number;
    rejectedByLength: number;
    rejectedByOffset: number;
    rejectedByPathStructure: number;
}
export declare class DuctReductionShapeValidator {
    validate(candidates: DuctReductionShapeCandidate[]): DuctReductionShapeValidationResult;
}
//# sourceMappingURL=duct-reduction-shape-validator.d.ts.map