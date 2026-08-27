import type { MepSystem } from "./mep-system.js";
import type { AirflowSemanticSystem } from "./airflow-semantic-system-builder.js";
import type { SupplyAirSemanticSystem } from "./supply-air-system-builder.js";
export interface ComponentProvenanceBuildResult {
    airflowSystems: AirflowSemanticSystem[];
    exhaustSystems: AirflowSemanticSystem[];
    freshAirSystems: AirflowSemanticSystem[];
    supplyAirSystems: SupplyAirSemanticSystem[];
    consumedSourceSystemIds: string[];
}
export declare class ComponentProvenanceSystemBuilder {
    build(systems: MepSystem[]): ComponentProvenanceBuildResult;
    private detectKind;
    private kindFromLayer;
}
//# sourceMappingURL=component-provenance-system-builder.d.ts.map