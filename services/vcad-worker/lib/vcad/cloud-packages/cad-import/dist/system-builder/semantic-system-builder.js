const INTRODUCTION_LAYER = "I-TUBULATURA-INTRODUCERE AER";
export class SemanticSystemBuilder {
    build(systems, entities) {
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const infos = systems.map((system) => this.createSystemInfo(system, entityById));
        /*
         * Ancora VRV trebuie sa apartina
         * semantic retelei de introducere.
         *
         * Nu este suficient doar sa contina
         * accidental o entitate de pe layer.
         */
        const vrvAnchors = infos.filter((info) => info.hasVrv &&
            info.dominantLayer ===
                INTRODUCTION_LAYER);
        const assignments = new Map();
        for (const fragment of infos) {
            if (!fragment
                .eligibleForVrvMerge) {
                continue;
            }
            if (fragment.dominantLayer !==
                INTRODUCTION_LAYER) {
                continue;
            }
            const candidate = this.findAssignment(fragment, vrvAnchors);
            if (!candidate) {
                continue;
            }
            assignments.set(fragment.system.id, candidate);
        }
        /*
         * Grupam fragmentele acceptate
         * dupa ancora VRV.
         */
        const fragmentsByAnchor = new Map();
        for (const assignment of assignments.values()) {
            const anchorId = assignment.anchor
                .system.id;
            const existing = fragmentsByAnchor.get(anchorId);
            if (existing) {
                existing.push(assignment);
            }
            else {
                fragmentsByAnchor.set(anchorId, [
                    assignment,
                ]);
            }
        }
        const result = [];
        const consumedSourceSystems = new Set();
        /*
         * Construim sistemele VRV.
         */
        let semanticVrvIndex = 1;
        for (const anchor of vrvAnchors) {
            const assigned = fragmentsByAnchor.get(anchor.system.id) ?? [];
            const sourceSystems = [
                anchor.system,
                ...assigned.map((item) => item.fragment.system),
            ];
            for (const sourceSystem of sourceSystems) {
                consumedSourceSystems.add(sourceSystem.id);
            }
            const anchorComponent = anchor.system.components.find((component) => component.type ===
                "vrv-indoor-unit");
            result.push({
                id: `SEM-VRV-${String(semanticVrvIndex).padStart(4, "0")}`,
                kind: "vrv-supply",
                sourceSystemIds: sourceSystems.map((system) => system.id),
                anchorComponentId: anchorComponent?.id,
                components: this.mergeComponents(sourceSystems),
                nodes: this.mergeNodes(sourceSystems),
                assignments: assigned.map((item) => this.toAssignment(item)),
            });
            semanticVrvIndex++;
        }
        /*
         * Orice nu a fost absorbit ramane
         * exact cum era.
         *
         * Nu incercam sa ghicim exhaust,
         * fresh-air, pressure etc. in etapa
         * aceasta.
         */
        for (const info of infos) {
            if (consumedSourceSystems.has(info.system.id)) {
                continue;
            }
            result.push({
                id: `SEM-RAW-${info.system.id}`,
                kind: "unresolved",
                sourceSystemIds: [
                    info.system.id,
                ],
                components: [
                    ...info.system.components,
                ],
                nodes: [
                    ...info.system.nodes,
                ],
                assignments: [],
            });
        }
        return result;
    }
    createSystemInfo(system, entityById) {
        const layers = this.getLayerCounts(system, entityById);
        const dominantLayer = [...layers.entries()]
            .sort((a, b) => b[1] -
            a[1])[0]?.[0];
        const hasVrv = system.components.some((component) => component.type ===
            "vrv-indoor-unit");
        /*
         * Conservator:
         *
         * un fragment candidat pentru VRV
         * poate contine DOAR grile si/sau
         * clapete.
         *
         * Fan/plenum/orice altceva ramane
         * in afara auto-merge-ului.
         */
        const eligibleForVrvMerge = !hasVrv &&
            system.components.length >
                0 &&
            system.components.every((component) => component.type ===
                "grille" ||
                component.type ===
                    "damper");
        return {
            system,
            dominantLayer,
            layers,
            hasVrv,
            eligibleForVrvMerge,
        };
    }
    getLayerCounts(system, entityById) {
        const entityIds = new Set();
        for (const node of system.nodes) {
            for (const entityId of node.entityIds) {
                entityIds.add(entityId);
            }
        }
        const result = new Map();
        for (const entityId of entityIds) {
            const entity = entityById.get(entityId);
            if (!entity) {
                continue;
            }
            result.set(entity.layer, (result.get(entity.layer) ?? 0) + 1);
        }
        return result;
    }
    findAssignment(fragment, anchors) {
        const candidates = [];
        for (const anchor of anchors) {
            const distance = this.distanceBetweenSystems(fragment.system, anchor.system);
            if (!Number.isFinite(distance)) {
                continue;
            }
            candidates.push({
                anchor,
                distance,
            });
        }
        candidates.sort((a, b) => a.distance -
            b.distance);
        const nearest = candidates[0];
        const second = candidates[1];
        if (!nearest ||
            !second) {
            return undefined;
        }
        const gap = second.distance -
            nearest.distance;
        const ratio = nearest.distance >
            0.001
            ? second.distance /
                nearest.distance
            : Number.POSITIVE_INFINITY;
        const confidence = this.classifyConfidence(nearest.distance, gap, ratio);
        /*
         * Moderate si ambiguous NU se
         * auto-merge-uiesc.
         *
         * Preferam sa lasam un fragment
         * separat decat sa il atasam la
         * VRV-ul gresit.
         */
        if (!confidence) {
            return undefined;
        }
        return {
            fragment,
            anchor: nearest.anchor,
            distance: nearest.distance,
            secondDistance: second.distance,
            gap,
            ratio,
            confidence,
        };
    }
    classifyConfidence(nearest, gap, ratio) {
        /*
         * Hard limit.
         */
        if (nearest >
            1500) {
            return undefined;
        }
        /*
         * VERY STRONG
         */
        if (nearest <=
            500 &&
            (gap >=
                750 ||
                ratio >=
                    2)) {
            return "very-strong";
        }
        /*
         * STRONG
         */
        if (nearest <=
            1000 &&
            (gap >=
                500 ||
                ratio >=
                    1.75)) {
            return "strong";
        }
        /*
         * Am decis intentionat sa NU
         * acceptam aici nivelul moderate.
         */
        return undefined;
    }
    distanceBetweenSystems(first, second) {
        let best = Number.POSITIVE_INFINITY;
        for (const firstNode of first.nodes) {
            for (const secondNode of second.nodes) {
                const dx = firstNode.position.x -
                    secondNode.position.x;
                const dy = firstNode.position.y -
                    secondNode.position.y;
                const distance = Math.hypot(dx, dy);
                if (distance <
                    best) {
                    best =
                        distance;
                }
            }
        }
        return best;
    }
    mergeComponents(systems) {
        const byId = new Map();
        for (const system of systems) {
            for (const component of system.components) {
                byId.set(component.id, component);
            }
        }
        return [
            ...byId.values(),
        ];
    }
    mergeNodes(systems) {
        const byId = new Map();
        for (const system of systems) {
            for (const node of system.nodes) {
                byId.set(node.id, node);
            }
        }
        return [
            ...byId.values(),
        ];
    }
    toAssignment(candidate) {
        return {
            sourceSystemId: candidate.fragment
                .system.id,
            distance: candidate.distance,
            secondDistance: candidate.secondDistance,
            gap: candidate.gap,
            ratio: candidate.ratio,
            confidence: candidate.confidence,
        };
    }
}
//# sourceMappingURL=semantic-system-builder.js.map