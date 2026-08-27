import { SemanticSystemBuilder, } from "./semantic-system-builder.js";
import { PressureSystemBuilder, } from "./pressure-system-builder.js";
import { VrvSupplyContactSystemBuilder, } from "./vrv-supply-contact-system-builder.js";
import { VrvIntroGapRecoveryBuilder, } from "./vrv-intro-gap-recovery-builder.js";
import { AirflowSemanticSystemBuilder, } from "./airflow-semantic-system-builder.js";
import { SupplyAirSystemBuilder, } from "./supply-air-system-builder.js";
import { NonPressureFragmentRecoveryBuilder, } from "./non-pressure-fragment-recovery-builder.js";
import { ComponentProvenanceSystemBuilder, } from "./component-provenance-system-builder.js";
export class HvacSemanticSystemBuilder {
    vrvBuilder;
    vrvSupplyContactBuilder;
    vrvIntroGapRecoveryBuilder;
    pressureBuilder;
    airflowBuilder;
    supplyAirBuilder;
    nonPressureRecoveryBuilder;
    componentProvenanceBuilder;
    constructor(vrvBuilder = new SemanticSystemBuilder(), vrvSupplyContactBuilder = new VrvSupplyContactSystemBuilder(), vrvIntroGapRecoveryBuilder = new VrvIntroGapRecoveryBuilder(), pressureBuilder = new PressureSystemBuilder(), airflowBuilder = new AirflowSemanticSystemBuilder(), supplyAirBuilder = new SupplyAirSystemBuilder(), nonPressureRecoveryBuilder = new NonPressureFragmentRecoveryBuilder(), componentProvenanceBuilder = new ComponentProvenanceSystemBuilder()) {
        this.vrvBuilder = vrvBuilder;
        this.vrvSupplyContactBuilder = vrvSupplyContactBuilder;
        this.vrvIntroGapRecoveryBuilder = vrvIntroGapRecoveryBuilder;
        this.pressureBuilder = pressureBuilder;
        this.airflowBuilder = airflowBuilder;
        this.supplyAirBuilder = supplyAirBuilder;
        this.nonPressureRecoveryBuilder = nonPressureRecoveryBuilder;
        this.componentProvenanceBuilder = componentProvenanceBuilder;
    }
    build(systems, entities) {
        /*
         * =====================================================
         * VRV
         * =====================================================
         */
        const vrvResult = this.vrvBuilder.build(systems, entities);
        const existingVrvSystems = vrvResult.filter((system) => system.kind ===
            "vrv-supply");
        const contactAnchoredVrvSystems = this.vrvSupplyContactBuilder
            .build(systems, entities, existingVrvSystems);
        const contactCompleteVrvSystems = [
            ...existingVrvSystems,
            ...contactAnchoredVrvSystems,
        ];
        /*
         * =====================================================
         * VRV INTRO GAP RECOVERY
         * =====================================================
         */
        const vrvSystems = this.vrvIntroGapRecoveryBuilder
            .build(systems, entities, contactCompleteVrvSystems);
        /*
         * =====================================================
         * PRESSURIZATION
         * =====================================================
         */
        const pressureResult = this.pressureBuilder.build(systems, entities);
        const pressureSystems = pressureResult.systems;
        /*
         * =====================================================
         * VRV + PRESSURE SOURCE OWNERSHIP
         * =====================================================
         */
        const vrvSourceIds = new Set(vrvSystems.flatMap((system) => system.sourceSystemIds));
        const pressureSourceIds = new Set(pressureSystems.flatMap((system) => system.sourceSystemIds));
        const vrvPressureOverlap = [
            ...vrvSourceIds,
        ].filter((systemId) => pressureSourceIds.has(systemId));
        if (vrvPressureOverlap.length >
            0) {
            throw new Error([
                "HVAC VRV/pressure source-system overlap detected:",
                ...vrvPressureOverlap,
            ].join("\n"));
        }
        const consumedBeforeAirflow = new Set([
            ...vrvSourceIds,
            ...pressureSourceIds,
        ]);
        /*
         * =====================================================
         * EXHAUST + FRESH AIR
         * =====================================================
         */
        const airflowResult = this.airflowBuilder.build(systems, entities, consumedBeforeAirflow);
        const initialAirflowSystems = airflowResult.systems;
        const initialAirflowSourceIds = new Set(airflowResult
            .consumedSourceSystemIds);
        /*
         * =====================================================
         * AIRFLOW OVERLAP CHECK
         * =====================================================
         */
        const airflowOverlap = [
            ...initialAirflowSourceIds,
        ].filter((systemId) => consumedBeforeAirflow.has(systemId));
        if (airflowOverlap.length >
            0) {
            throw new Error([
                "HVAC airflow source-system overlap detected:",
                ...airflowOverlap,
            ].join("\n"));
        }
        /*
         * =====================================================
         * CONSUMED BEFORE GENERIC SUPPLY AIR
         * =====================================================
         */
        const consumedBeforeSupplyAir = new Set([
            ...consumedBeforeAirflow,
            ...initialAirflowSourceIds,
        ]);
        /*
         * =====================================================
         * GENERIC SUPPLY AIR
         * =====================================================
         */
        const supplyAirCandidates = systems.filter((system) => !consumedBeforeSupplyAir.has(system.id));
        const initialSupplyAirSystems = this.supplyAirBuilder.build(supplyAirCandidates, entities);
        const initialSupplyAirSourceIds = new Set(initialSupplyAirSystems.flatMap((system) => system.sourceSystemIds));
        /*
         * =====================================================
         * NON-PRESSURE PROXIMITY RECOVERY
         * =====================================================
         */
        const consumedBeforeRecovery = new Set([
            ...consumedBeforeSupplyAir,
            ...initialSupplyAirSourceIds,
        ]);
        const unresolvedPressureIds = new Set(pressureResult
            .unresolvedPressureSystemIds);
        const recoveryCandidates = systems.filter((system) => !consumedBeforeRecovery.has(system.id) &&
            !unresolvedPressureIds.has(system.id));
        const recoveryResult = this.nonPressureRecoveryBuilder
            .build(recoveryCandidates, initialAirflowSystems, initialSupplyAirSystems);
        const recoveredAirflowSystems = recoveryResult
            .airflowSystems;
        const recoveredSupplyAirSystems = recoveryResult
            .supplyAirSystems;
        const proximityRecoveredIds = new Set(recoveryResult
            .absorbedFragmentIds);
        /*
         * =====================================================
         * COMPONENT PROVENANCE RECOVERY
         * =====================================================
         */
        const consumedBeforeProvenance = new Set([
            ...consumedBeforeRecovery,
            ...proximityRecoveredIds,
        ]);
        const provenanceCandidates = systems.filter((system) => !consumedBeforeProvenance.has(system.id) &&
            !unresolvedPressureIds.has(system.id));
        const provenanceResult = this.componentProvenanceBuilder
            .build(provenanceCandidates);
        /*
         * =====================================================
         * FINAL SEMANTIC SYSTEMS
         * =====================================================
         */
        const airflowSystems = [
            ...recoveredAirflowSystems,
            ...provenanceResult
                .airflowSystems,
        ];
        const exhaustSystems = airflowSystems.filter((system) => system.kind ===
            "exhaust");
        const freshAirSystems = airflowSystems.filter((system) => system.kind ===
            "fresh-air");
        const supplyAirSystems = [
            ...recoveredSupplyAirSystems,
            ...provenanceResult
                .supplyAirSystems,
        ];
        const provenanceSourceIds = new Set(provenanceResult
            .consumedSourceSystemIds);
        /*
         * =====================================================
         * FINAL SOURCE OWNERSHIP
         * =====================================================
         */
        const consumedSourceIds = new Set([
            ...consumedBeforeProvenance,
            ...provenanceSourceIds,
        ]);
        /*
         * =====================================================
         * UNRESOLVED
         * =====================================================
         */
        const unresolvedSystems = systems.filter((system) => !consumedSourceIds.has(system.id));
        return {
            vrvSystems,
            pressureSystems,
            airflowSystems,
            exhaustSystems,
            freshAirSystems,
            supplyAirSystems,
            unresolvedSystems,
            consumedSourceSystemIds: [
                ...consumedSourceIds,
            ],
            unresolvedPressureSystemIds: pressureResult
                .unresolvedPressureSystemIds,
            absorbedPressureFragmentIds: pressureResult
                .absorbedFragmentIds,
            airflowContinuityLinks: airflowResult
                .continuityLinks,
        };
    }
}
//# sourceMappingURL=hvac-semantic-system-builder.js.map