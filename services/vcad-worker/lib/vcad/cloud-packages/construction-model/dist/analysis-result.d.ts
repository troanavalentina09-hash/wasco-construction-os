import type { ConstructionInstance } from "./construction-instance.js";
import type { ConstructionSelection } from "./selection.js";
export type AnalysisStatus = "completed" | "requires_review" | "failed";
export interface AnalysisIssue {
    id: string;
    entityIds: string[];
    message: string;
    severity: "warning" | "error";
}
export interface ConstructionAnalysisResult {
    id: string;
    fileId: string;
    selection: ConstructionSelection;
    status: AnalysisStatus;
    instances: ConstructionInstance[];
    issues: AnalysisIssue[];
    createdAt: string;
}
//# sourceMappingURL=analysis-result.d.ts.map