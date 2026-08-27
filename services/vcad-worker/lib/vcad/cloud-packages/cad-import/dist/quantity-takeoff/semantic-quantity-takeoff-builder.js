import { ComponentExtractor, } from "../component-extraction/component-extractor.js";
export class SemanticQuantityTakeoffBuilder {
    build(hvac, entities) {
        const allComponents = new ComponentExtractor()
            .extract(entities);
        const allComponentById = new Map(allComponents.map((component) => [
            component.id,
            component,
        ]));
        /*
         * =====================================================
         * ASSIGNED SEMANTIC COMPONENTS
         * =====================================================
         */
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
        const assignedOwnerByComponentId = new Map();
        const assignedGroups = [];
        for (const { family, systems, } of semanticFamilies) {
            const componentById = new Map();
            for (const system of systems) {
                for (const component of system.components) {
                    const existingOwner = assignedOwnerByComponentId.get(component.id);
                    if (existingOwner &&
                        existingOwner !==
                            family) {
                        throw new Error([
                            "Component assigned to multiple HVAC families.",
                            `Component: ${component.id}`,
                            `First owner: ${existingOwner}`,
                            `Second owner: ${family}`,
                        ].join("\n"));
                    }
                    assignedOwnerByComponentId.set(component.id, family);
                    componentById.set(component.id, component);
                }
            }
            assignedGroups.push({
                family,
                systemCount: systems.length,
                components: this.summarize([
                    ...componentById.values(),
                ]),
            });
        }
        const assignedIds = new Set(assignedOwnerByComponentId.keys());
        /*
         * =====================================================
         * UNRESOLVED PRESSURE COMPONENTS
         * =====================================================
         */
        const unresolvedPressureSystemIds = new Set(hvac.unresolvedPressureSystemIds);
        const pressureUnresolvedComponentById = new Map();
        let unresolvedPressureSystemCount = 0;
        for (const system of hvac.unresolvedSystems) {
            if (!unresolvedPressureSystemIds.has(system.id)) {
                continue;
            }
            unresolvedPressureSystemCount++;
            for (const component of system.components) {
                if (assignedIds.has(component.id)) {
                    throw new Error([
                        "Pressure-unresolved component is already semantically assigned.",
                        `Component: ${component.id}`,
                        `System: ${system.id}`,
                    ].join("\n"));
                }
                pressureUnresolvedComponentById.set(component.id, component);
            }
        }
        const pressureUnresolvedIds = new Set(pressureUnresolvedComponentById.keys());
        /*
         * =====================================================
         * REMAINING COMPONENTS
         * =====================================================
         */
        const remaining = allComponents.filter((component) => !assignedIds.has(component.id) &&
            !pressureUnresolvedIds.has(component.id));
        const semanticUnassignedByFamily = new Map([
            [
                "EXHAUST",
                [],
            ],
            [
                "FRESH_AIR",
                [],
            ],
            [
                "SUPPLY_AIR",
                [],
            ],
        ]);
        const semanticUnassignedComponents = [];
        const unknownComponents = [];
        for (const component of remaining) {
            const family = this.detectFamily(component);
            if (!family) {
                unknownComponents.push({
                    id: component.id,
                    type: component.type,
                });
                continue;
            }
            semanticUnassignedByFamily
                .get(family)
                .push(component);
            semanticUnassignedComponents.push({
                id: component.id,
                type: component.type,
            });
        }
        const semanticUnassignedGroups = [
            ...semanticUnassignedByFamily
                .entries(),
        ]
            .map(([family, components,]) => ({
            family,
            components: this.summarize(components),
        }))
            .filter((group) => group.components.total >
            0);
        /*
         * =====================================================
         * RECONCILIATION
         * =====================================================
         */
        const total = this.summarize(allComponents);
        const assignedTotal = assignedIds.size;
        const pressureUnresolvedTotal = pressureUnresolvedIds.size;
        const semanticUnassignedTotal = semanticUnassignedComponents.length;
        const unknownTotal = unknownComponents.length;
        const accounted = assignedTotal +
            pressureUnresolvedTotal +
            semanticUnassignedTotal +
            unknownTotal;
        const difference = total.total -
            accounted;
        if (difference !==
            0) {
            throw new Error([
                "Quantity takeoff reconciliation failed.",
                `Total: ${total.total}`,
                `Accounted: ${accounted}`,
                `Difference: ${difference}`,
            ].join("\n"));
        }
        /*
         * Ensure every referenced component
         * really exists in extraction result.
         */
        for (const componentId of [
            ...assignedIds,
            ...pressureUnresolvedIds,
        ]) {
            if (!allComponentById.has(componentId)) {
                throw new Error(`Semantic component not found in extracted component set: ${componentId}`);
            }
        }
        return {
            total,
            assigned: {
                total: assignedTotal,
                groups: assignedGroups,
            },
            pressureUnresolved: {
                systemCount: unresolvedPressureSystemCount,
                components: this.summarize([
                    ...pressureUnresolvedComponentById
                        .values(),
                ]),
                componentIds: [
                    ...pressureUnresolvedIds,
                ].sort(),
            },
            semanticUnassigned: {
                total: semanticUnassignedTotal,
                groups: semanticUnassignedGroups,
                components: semanticUnassignedComponents,
            },
            unknown: {
                total: unknownTotal,
                components: unknownComponents,
            },
            reconciliation: {
                total: total.total,
                accounted,
                difference,
            },
        };
    }
    summarize(components) {
        const unique = new Map(components.map((component) => [
            component.id,
            component,
        ]));
        const byType = {};
        for (const component of unique.values()) {
            byType[component.type] =
                (byType[component.type] ?? 0) + 1;
        }
        return {
            total: unique.size,
            byType,
        };
    }
    detectFamily(component) {
        const layers = component.entities.map((entity) => entity.layer
            .trim()
            .toUpperCase());
        if (layers.some((layer) => layer.includes("EVACUARE AER"))) {
            return "EXHAUST";
        }
        if (layers.some((layer) => layer.includes("AER PROASPAT"))) {
            return "FRESH_AIR";
        }
        if (layers.some((layer) => layer.includes("INTRODUCERE AER"))) {
            return "SUPPLY_AIR";
        }
        return undefined;
    }
}
//# sourceMappingURL=semantic-quantity-takeoff-builder.js.map