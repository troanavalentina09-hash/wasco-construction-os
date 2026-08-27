import type { CadEntity } from "@v-cad/geometry-engine";
import type { NetworkNode } from "../graph/network-node.js";
import type { MepSystem } from "./mep-system.js";
export type AirflowSemanticKind = "exhaust" | "fresh-air";
export interface AirflowContinuityLink {
    firstSourceSystemId: string;
    secondSourceSystemId: string;
    distance: number;
    damperComponentId: string;
}
export interface AirflowSemanticSystem {
    id: string;
    kind: AirflowSemanticKind;
    sourceSystemIds: string[];
    components: MepSystem["components"];
    nodes: NetworkNode[];
    continuityLinks: AirflowContinuityLink[];
}
export interface AirflowSemanticBuildResult {
    systems: AirflowSemanticSystem[];
    exhaustSystems: AirflowSemanticSystem[];
    freshAirSystems: AirflowSemanticSystem[];
    consumedSourceSystemIds: string[];
    continuityLinks: AirflowContinuityLink[];
}
export declare class AirflowSemanticSystemBuilder {
    build(systems: MepSystem[], entities: CadEntity[], excludedSourceSystemIds?: Iterable<string>): AirflowSemanticBuildResult;
}
//# sourceMappingURL=airflow-semantic-system-builder.d.ts.map