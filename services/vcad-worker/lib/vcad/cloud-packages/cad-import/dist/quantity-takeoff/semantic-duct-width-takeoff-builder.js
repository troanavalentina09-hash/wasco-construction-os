import { DuctCenterlinePairingBuilder, } from "./duct-centerline-pairing-builder.js";
export class SemanticDuctWidthTakeoffBuilder {
    centerlineBuilder;
    constructor(centerlineBuilder = new DuctCenterlinePairingBuilder()) {
        this.centerlineBuilder = centerlineBuilder;
    }
    build(hvac, rawSystems, entities) {
        const rawSystemById = new Map(rawSystems.map((system) => [
            system.id,
            system,
        ]));
        const semanticFamilies = [
            {
                family: "VRV",
                systems: hvac.vrvSystems,
            },
            {
                family: "PRESSURE",
                systems: hvac.pressureSystems,
            },
            {
                family: "EXHAUST",
                systems: hvac.exhaustSystems,
            },
            {
                family: "FRESH_AIR",
                systems: hvac.freshAirSystems,
            },
            {
                family: "SUPPLY_AIR",
                systems: hvac.supplyAirSystems,
            },
        ];
        const quantities = new Map();
        for (const semanticFamily of semanticFamilies) {
            const sourceIds = new Set(semanticFamily.systems.flatMap((system) => system.sourceSystemIds));
            for (const sourceSystemId of sourceIds) {
                const rawSystem = rawSystemById.get(sourceSystemId);
                if (!rawSystem) {
                    throw new Error(`Unknown raw system "${sourceSystemId}".`);
                }
                const centerline = this.centerlineBuilder.build(rawSystem, entities);
                for (const width of centerline.widths) {
                    const roundedWidth = this.normalizeWidth(width.widthMm);
                    const key = `${semanticFamily.family}:${roundedWidth}`;
                    const current = quantities.get(key);
                    if (current) {
                        current.lengthMm +=
                            width.lengthMm;
                    }
                    else {
                        quantities.set(key, {
                            family: semanticFamily.family,
                            widthMm: roundedWidth,
                            lengthMm: width.lengthMm,
                        });
                    }
                }
            }
        }
        const rows = [...quantities.values()]
            .map((item) => ({
            family: item.family,
            widthMm: item.widthMm,
            lengthMm: item.lengthMm,
            lengthM: this.mmToM(item.lengthMm),
        }))
            .sort((a, b) => {
            const family = a.family.localeCompare(b.family);
            if (family !==
                0) {
                return family;
            }
            return (a.widthMm -
                b.widthMm);
        });
        const totalsByFamily = semanticFamilies.map(({ family }) => {
            const lengthMm = rows
                .filter((row) => row.family ===
                family)
                .reduce((sum, row) => sum +
                row.lengthMm, 0);
            return {
                family,
                lengthMm,
                lengthM: this.mmToM(lengthMm),
            };
        });
        const totalWidthResolvedLengthMm = rows.reduce((sum, row) => sum +
            row.lengthMm, 0);
        return {
            rows,
            totalsByFamily,
            totalWidthResolvedLengthMm,
            totalWidthResolvedLengthM: this.mmToM(totalWidthResolvedLengthMm),
        };
    }
    normalizeWidth(width) {
        return (Math.round(width /
            10) *
            10);
    }
    mmToM(value) {
        return Number((value /
            1000).toFixed(2));
    }
}
//# sourceMappingURL=semantic-duct-width-takeoff-builder.js.map