const INTRO_LAYER = "I-TUBULATURA-INTRODUCERE AER";
export class SupplyAirSystemBuilder {
    build(systems, entities) {
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const result = [];
        for (const system of systems) {
            const entityIds = new Set();
            for (const node of system.nodes) {
                for (const entityId of node.entityIds) {
                    entityIds.add(entityId);
                }
            }
            /*
             * Fara geometrie de retea identificabila
             * nu clasificam semantic.
             */
            if (entityIds.size ===
                0) {
                continue;
            }
            let validEntityCount = 0;
            let pureIntro = true;
            for (const entityId of entityIds) {
                const entity = entityById.get(entityId);
                if (!entity) {
                    continue;
                }
                validEntityCount++;
                if (entity.layer !==
                    INTRO_LAYER) {
                    pureIntro =
                        false;
                    break;
                }
            }
            /*
             * Regula este intentionat stricta:
             *
             * TOATE entitatile de retea cunoscute
             * trebuie sa fie exact pe layer-ul INTRO.
             */
            if (validEntityCount ===
                0 ||
                !pureIntro) {
                continue;
            }
            result.push({
                ...system,
                kind: "supply-air",
                sourceSystemIds: [system.id],
            });
        }
        return result;
    }
}
//# sourceMappingURL=supply-air-system-builder.js.map