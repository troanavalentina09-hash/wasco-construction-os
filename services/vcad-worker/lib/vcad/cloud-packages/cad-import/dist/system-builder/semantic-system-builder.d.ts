import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepSystem } from "./mep-system.js";
import type { SemanticMepSystem } from "./semantic-mep-system.js";
export declare class SemanticSystemBuilder {
    build(systems: MepSystem[], entities: CadEntity[]): SemanticMepSystem[];
    private createSystemInfo;
    private getLayerCounts;
    private findAssignment;
    private classifyConfidence;
    private distanceBetweenSystems;
    private mergeComponents;
    private mergeNodes;
    private toAssignment;
}
//# sourceMappingURL=semantic-system-builder.d.ts.map