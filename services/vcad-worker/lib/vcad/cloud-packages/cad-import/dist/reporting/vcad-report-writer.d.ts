import type { VcadAnalysisResult } from "../application/vcad-analysis.js";
export declare class VcadReportWriter {
    toJson(result: VcadAnalysisResult): string;
    bomToCsv(result: VcadAnalysisResult): string;
    unresolvedToCsv(result: VcadAnalysisResult): string;
    private bomRow;
}
//# sourceMappingURL=vcad-report-writer.d.ts.map