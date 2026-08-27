import type { MepSystem } from "./mep-system.js";
export type SemanticSystemKind = "vrv-supply" | "unresolved";
export type SemanticAssignmentConfidence = "very-strong" | "strong";
export interface SemanticSystemAssignment {
    sourceSystemId: string;
    distance: number;
    secondDistance: number;
    gap: number;
    ratio: number;
    confidence: SemanticAssignmentConfidence;
}
export interface SemanticMepSystem extends MepSystem {
    kind: SemanticSystemKind;
    sourceSystemIds: string[];
    anchorComponentId?: string;
    assignments: SemanticSystemAssignment[];
}
//# sourceMappingURL=semantic-mep-system.d.ts.map