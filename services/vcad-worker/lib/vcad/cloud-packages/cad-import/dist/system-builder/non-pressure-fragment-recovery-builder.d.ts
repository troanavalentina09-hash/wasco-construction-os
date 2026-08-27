import type { MepSystem } from "./mep-system.js";
import type { AirflowSemanticSystem } from "./airflow-semantic-system-builder.js";
import type { SupplyAirSemanticSystem } from "./supply-air-system-builder.js";
export interface NonPressureFragmentRecoveryResult {
    airflowSystems: AirflowSemanticSystem[];
    supplyAirSystems: SupplyAirSemanticSystem[];
    absorbedFragmentIds: string[];
}
export declare class NonPressureFragmentRecoveryBuilder {
    build(fragments: MepSystem[], airflowSystems: AirflowSemanticSystem[], supplyAirSystems: SupplyAirSemanticSystem[]): NonPressureFragmentRecoveryResult;
    private absorb;
    private minimumNodeDistance;
}
//# sourceMappingURL=non-pressure-fragment-recovery-builder.d.ts.map