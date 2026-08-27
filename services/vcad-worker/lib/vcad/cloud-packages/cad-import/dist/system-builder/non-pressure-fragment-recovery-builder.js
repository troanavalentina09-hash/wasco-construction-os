const MAX_RECOVERY_DISTANCE = 200;
export class NonPressureFragmentRecoveryBuilder {
    build(fragments, airflowSystems, supplyAirSystems) {
        const targets = [
            ...airflowSystems.map((system) => ({
                ...system,
                sourceSystemIds: [...system.sourceSystemIds],
                components: [...system.components],
                nodes: [...system.nodes],
                continuityLinks: [...system.continuityLinks],
            })),
            ...supplyAirSystems.map((system) => ({
                ...system,
                sourceSystemIds: [...system.sourceSystemIds],
                components: [...system.components],
                nodes: [...system.nodes],
            })),
        ];
        const targetById = new Map(targets.map((target) => [
            target.id,
            target,
        ]));
        const absorbedFragmentIds = [];
        for (const fragment of fragments) {
            const matches = targets
                .map((target) => ({
                targetId: target.id,
                distance: this.minimumNodeDistance(fragment, target),
            }))
                .filter((match) => match.distance <=
                MAX_RECOVERY_DISTANCE)
                .sort((a, b) => a.distance -
                b.distance);
            /*
             * Conservator:
             * trebuie sa existe exact un target
             * semantic in raza de recovery.
             *
             * Daca sunt doua sisteme semantice
             * sub 200 mm, nu ghicim.
             */
            if (matches.length !==
                1) {
                continue;
            }
            const match = matches[0];
            const target = targetById.get(match.targetId);
            if (!target) {
                continue;
            }
            this.absorb(target, fragment);
            absorbedFragmentIds.push(fragment.id);
        }
        const recoveredAirflowSystems = targets.filter((system) => system.kind ===
            "exhaust" ||
            system.kind ===
                "fresh-air");
        const recoveredSupplyAirSystems = targets.filter((system) => system.kind ===
            "supply-air");
        return {
            airflowSystems: recoveredAirflowSystems,
            supplyAirSystems: recoveredSupplyAirSystems,
            absorbedFragmentIds,
        };
    }
    absorb(target, fragment) {
        if (!target.sourceSystemIds.includes(fragment.id)) {
            target.sourceSystemIds.push(fragment.id);
            target.sourceSystemIds.sort();
        }
        const componentById = new Map(target.components.map((component) => [
            component.id,
            component,
        ]));
        for (const component of fragment.components) {
            componentById.set(component.id, component);
        }
        target.components = [
            ...componentById.values(),
        ];
        const nodeById = new Map(target.nodes.map((node) => [
            node.id,
            node,
        ]));
        for (const node of fragment.nodes) {
            nodeById.set(node.id, node);
        }
        target.nodes = [
            ...nodeById.values(),
        ];
    }
    minimumNodeDistance(first, second) {
        let best = Number.POSITIVE_INFINITY;
        for (const firstNode of first.nodes) {
            for (const secondNode of second.nodes) {
                const distance = Math.hypot(firstNode.position.x -
                    secondNode.position.x, firstNode.position.y -
                    secondNode.position.y);
                if (distance <
                    best) {
                    best =
                        distance;
                }
            }
        }
        return best;
    }
}
//# sourceMappingURL=non-pressure-fragment-recovery-builder.js.map