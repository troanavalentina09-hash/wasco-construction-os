import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepSystem } from "./mep-system.js";
import { SemanticSystemBuilder } from "./semantic-system-builder.js";
import type { SemanticMepSystem } from "./semantic-mep-system.js";
import { PressureSystemBuilder } from "./pressure-system-builder.js";
import type { PressureSemanticSystem } from "./pressure-system-builder.js";
import { VrvSupplyContactSystemBuilder } from "./vrv-supply-contact-system-builder.js";
import { VrvIntroGapRecoveryBuilder } from "./vrv-intro-gap-recovery-builder.js";
import { AirflowSemanticSystemBuilder } from "./airflow-semantic-system-builder.js";
import type { AirflowContinuityLink, AirflowSemanticSystem } from "./airflow-semantic-system-builder.js";
import { SupplyAirSystemBuilder } from "./supply-air-system-builder.js";
import type { SupplyAirSemanticSystem } from "./supply-air-system-builder.js";
import { NonPressureFragmentRecoveryBuilder } from "./non-pressure-fragment-recovery-builder.js";
import { ComponentProvenanceSystemBuilder } from "./component-provenance-system-builder.js";
export interface HvacSemanticBuildResult {
    vrvSystems: SemanticMepSystem[];
    pressureSystems: PressureSemanticSystem[];
    airflowSystems: AirflowSemanticSystem[];
    exhaustSystems: AirflowSemanticSystem[];
    freshAirSystems: AirflowSemanticSystem[];
    supplyAirSystems: SupplyAirSemanticSystem[];
    unresolvedSystems: MepSystem[];
    consumedSourceSystemIds: string[];
    unresolvedPressureSystemIds: string[];
    absorbedPressureFragmentIds: string[];
    airflowContinuityLinks: AirflowContinuityLink[];
}
export declare class HvacSemanticSystemBuilder {
    private readonly vrvBuilder;
    private readonly vrvSupplyContactBuilder;
    private readonly vrvIntroGapRecoveryBuilder;
    private readonly pressureBuilder;
    private readonly airflowBuilder;
    private readonly supplyAirBuilder;
    private readonly nonPressureRecoveryBuilder;
    private readonly componentProvenanceBuilder;
    constructor(vrvBuilder?: SemanticSystemBuilder, vrvSupplyContactBuilder?: VrvSupplyContactSystemBuilder, vrvIntroGapRecoveryBuilder?: VrvIntroGapRecoveryBuilder, pressureBuilder?: PressureSystemBuilder, airflowBuilder?: AirflowSemanticSystemBuilder, supplyAirBuilder?: SupplyAirSystemBuilder, nonPressureRecoveryBuilder?: NonPressureFragmentRecoveryBuilder, componentProvenanceBuilder?: ComponentProvenanceSystemBuilder);
    build(systems: MepSystem[], entities: CadEntity[]): HvacSemanticBuildResult;
}
//# sourceMappingURL=hvac-semantic-system-builder.d.ts.map