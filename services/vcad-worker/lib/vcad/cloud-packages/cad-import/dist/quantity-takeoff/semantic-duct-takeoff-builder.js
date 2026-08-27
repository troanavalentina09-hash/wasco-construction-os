import { DuctCenterlinePairingBuilder, } from "./duct-centerline-pairing-builder.js";
export class SemanticDuctTakeoffBuilder {
    centerlineBuilder;
    constructor(centerlineBuilder = new DuctCenterlinePairingBuilder()) {
        this.centerlineBuilder = centerlineBuilder;
    }
    build(hvac, rawSystems, entities) {
        const rawSystemById = new Map(rawSystems.map((system) => [
            system.id,
            system,
        ]));
        const lengthBySystemId = new Map();
        for (const system of rawSystems) {
            const result = this.centerlineBuilder.build(system, entities);
            lengthBySystemId.set(system.id, result.centerlineLength);
        }
        const ownership = new Map();
        const groups = [
            this.buildGroup("VRV", hvac.vrvSystems, rawSystemById, lengthBySystemId, ownership),
            this.buildGroup("PRESSURE", hvac.pressureSystems, rawSystemById, lengthBySystemId, ownership),
            this.buildGroup("EXHAUST", hvac.exhaustSystems, rawSystemById, lengthBySystemId, ownership),
            this.buildGroup("FRESH_AIR", hvac.freshAirSystems, rawSystemById, lengthBySystemId, ownership),
            this.buildGroup("SUPPLY_AIR", hvac.supplyAirSystems, rawSystemById, lengthBySystemId, ownership),
        ];
        const unresolvedPressureIds = new Set(hvac.unresolvedPressureSystemIds);
        const unresolvedPressureSystems = hvac.unresolvedSystems.filter((system) => unresolvedPressureIds.has(system.id));
        const unresolvedPressureLength = this.sumRawSystems(unresolvedPressureSystems, lengthBySystemId);
        const unresolvedOtherSystems = hvac.unresolvedSystems.filter((system) => !unresolvedPressureIds.has(system.id));
        const unresolvedOtherLength = this.sumRawSystems(unresolvedOtherSystems, lengthBySystemId);
        const accountedIds = new Set([
            ...ownership.keys(),
            ...unresolvedPressureSystems.map((system) => system.id),
            ...unresolvedOtherSystems.map((system) => system.id),
        ]);
        for (const systemId of unresolvedPressureIds) {
            if (ownership.has(systemId)) {
                throw new Error(`Pressure unresolved system "${systemId}" is already assigned to semantic family "${ownership.get(systemId)}".`);
            }
        }
        const semanticLength = groups.reduce((sum, group) => sum +
            group.centerlineLengthMm, 0);
        const totalLength = semanticLength +
            unresolvedPressureLength +
            unresolvedOtherLength;
        const difference = rawSystems.length -
            accountedIds.size;
        if (difference !==
            0) {
            const missing = rawSystems
                .filter((system) => !accountedIds.has(system.id))
                .map((system) => system.id);
            throw new Error([
                `Semantic duct takeoff reconciliation failed.`,
                `Raw systems: ${rawSystems.length}`,
                `Accounted systems: ${accountedIds.size}`,
                `Difference: ${difference}`,
                `Missing: ${missing.join(", ")}`,
            ].join("\n"));
        }
        return {
            groups,
            total: {
                sourceSystemCount: accountedIds.size,
                centerlineLengthMm: totalLength,
                centerlineLengthM: this.mmToM(totalLength),
            },
            unresolvedPressure: {
                systemCount: unresolvedPressureSystems.length,
                centerlineLengthMm: unresolvedPressureLength,
                centerlineLengthM: this.mmToM(unresolvedPressureLength),
            },
            unresolvedOther: {
                systemCount: unresolvedOtherSystems.length,
                centerlineLengthMm: unresolvedOtherLength,
                centerlineLengthM: this.mmToM(unresolvedOtherLength),
            },
            reconciliation: {
                rawSystemCount: rawSystems.length,
                accountedSystemCount: accountedIds.size,
                difference,
            },
        };
    }
    buildGroup(family, systems, rawSystemById, lengthBySystemId, ownership) {
        const sourceIds = new Set();
        for (const system of systems) {
            for (const sourceSystemId of system.sourceSystemIds) {
                const rawSystem = rawSystemById.get(sourceSystemId);
                if (!rawSystem) {
                    throw new Error(`Semantic ${family} references unknown source system "${sourceSystemId}".`);
                }
                const existingOwner = ownership.get(sourceSystemId);
                if (existingOwner &&
                    existingOwner !==
                        family) {
                    throw new Error(`Source system "${sourceSystemId}" belongs to both "${existingOwner}" and "${family}".`);
                }
                ownership.set(sourceSystemId, family);
                sourceIds.add(sourceSystemId);
            }
        }
        let length = 0;
        for (const sourceSystemId of sourceIds) {
            length +=
                lengthBySystemId.get(sourceSystemId) ??
                    0;
        }
        return {
            family,
            semanticSystemCount: systems.length,
            sourceSystemCount: sourceIds.size,
            centerlineLengthMm: length,
            centerlineLengthM: this.mmToM(length),
        };
    }
    sumRawSystems(systems, lengthBySystemId) {
        let result = 0;
        for (const system of systems) {
            result +=
                lengthBySystemId.get(system.id) ??
                    0;
        }
        return result;
    }
    mmToM(value) {
        return Number((value /
            1000).toFixed(2));
    }
}
//# sourceMappingURL=semantic-duct-takeoff-builder.js.map