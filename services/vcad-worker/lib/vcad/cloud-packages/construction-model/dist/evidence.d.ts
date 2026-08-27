export type EvidenceType = "geometry" | "topology" | "metadata" | "text" | "rule" | "user_confirmation";
export interface ClassificationEvidence {
    id: string;
    type: EvidenceType;
    description: string;
    entityIds: string[];
    value?: string | number | boolean;
    weight?: number;
}
export interface ClassificationDecision {
    instanceId: string;
    ruleId: string;
    classification: string;
    score: number;
    evidence: ClassificationEvidence[];
}
//# sourceMappingURL=evidence.d.ts.map