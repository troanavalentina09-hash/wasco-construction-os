export class ComponentProvenanceSystemBuilder {
    build(systems) {
        const exhaustSystems = [];
        const freshAirSystems = [];
        const supplyAirSystems = [];
        const consumedSourceSystemIds = [];
        for (const system of systems) {
            const kind = this.detectKind(system);
            if (!kind) {
                continue;
            }
            consumedSourceSystemIds.push(system.id);
            if (kind ===
                "exhaust") {
                exhaustSystems.push({
                    id: `SEM-EXH-PROV-${system.id}`,
                    kind: "exhaust",
                    sourceSystemIds: [system.id],
                    components: [...system.components],
                    nodes: [...system.nodes],
                    continuityLinks: [],
                });
                continue;
            }
            if (kind ===
                "fresh-air") {
                freshAirSystems.push({
                    id: `SEM-FRESH-PROV-${system.id}`,
                    kind: "fresh-air",
                    sourceSystemIds: [system.id],
                    components: [...system.components],
                    nodes: [...system.nodes],
                    continuityLinks: [],
                });
                continue;
            }
            supplyAirSystems.push({
                ...system,
                id: `SEM-SUPPLY-PROV-${system.id}`,
                kind: "supply-air",
                sourceSystemIds: [system.id],
            });
        }
        return {
            airflowSystems: [
                ...exhaustSystems,
                ...freshAirSystems,
            ],
            exhaustSystems,
            freshAirSystems,
            supplyAirSystems,
            consumedSourceSystemIds,
        };
    }
    detectKind(system) {
        const evidence = new Set();
        for (const component of system.components) {
            for (const entity of component.entities) {
                const kind = this.kindFromLayer(entity.layer);
                if (kind) {
                    evidence.add(kind);
                }
            }
        }
        /*
         * Conservator:
         *
         * Clasificam numai daca provenance-ul
         * componentelor indica exact o singura
         * familie HVAC.
         *
         * Daca exista conflict, sistemul ramane
         * unresolved.
         */
        if (evidence.size !==
            1) {
            return undefined;
        }
        return [
            ...evidence,
        ][0];
    }
    kindFromLayer(layer) {
        const normalized = layer
            .toUpperCase()
            .trim();
        if (normalized.includes("AER PROASPAT")) {
            return "fresh-air";
        }
        if (normalized.includes("EVACUARE AER")) {
            return "exhaust";
        }
        if (normalized.includes("INTRODUCERE AER")) {
            return "supply-air";
        }
        return undefined;
    }
}
//# sourceMappingURL=component-provenance-system-builder.js.map