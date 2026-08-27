import type { CadEntity } from "@v-cad/geometry-engine";
export interface CandidateSelection {
    candidates: CadEntity[];
    rejected: CadEntity[];
}
export declare function selectCadCandidates(entities: CadEntity[]): CandidateSelection;
//# sourceMappingURL=candidate-selector.d.ts.map