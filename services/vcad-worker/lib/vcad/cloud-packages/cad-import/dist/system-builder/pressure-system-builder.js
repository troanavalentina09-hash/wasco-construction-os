import { FanAssemblyBuilder, } from "./fan-assembly-builder.js";
const PRESSURE_LAYER = "I-TUBULATURA-PRESURIZARE";
export class PressureSystemBuilder {
    fanAssemblyBuilder;
    constructor(fanAssemblyBuilder = new FanAssemblyBuilder()) {
        this.fanAssemblyBuilder = fanAssemblyBuilder;
    }
    build(systems, entities) {
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const systemById = new Map(systems.map((system) => [
            system.id,
            system,
        ]));
        const fanAssemblies = this.fanAssemblyBuilder
            .build(systems)
            .assemblies;
        const groups = this.buildFanGroups(fanAssemblies, systemById);
        const consumedByAnchors = new Set(groups.flatMap((group) => group
            .sourceSystemIds));
        const infos = systems.map((system) => this.createSystemInfo(system, entityById));
        /*
         * Toate fragmentele topologice
         * dominate de PRESURIZARE care nu
         * fac deja parte din ancora unui
         * grup de ventilatoare.
         */
        const pressureFragments = infos.filter((info) => info.dominantLayer ===
            PRESSURE_LAYER &&
            !consumedByAnchors.has(info.system.id));
        /*
         * Pentru AUTO-MERGE acceptam
         * conservator doar grile si clapete.
         *
         * Plenumurile raman momentan
         * nerezolvate.
         */
        const eligibleFragments = pressureFragments.filter((info) => info.eligible);
        const assignments = new Map();
        for (const fragment of eligibleFragments) {
            const assignment = this.findAssignment(fragment, groups);
            if (!assignment) {
                continue;
            }
            assignments.set(fragment.system.id, assignment);
        }
        const assignmentsByGroup = new Map();
        for (const assignment of assignments.values()) {
            const existing = assignmentsByGroup.get(assignment.group.id);
            if (existing) {
                existing.push(assignment);
            }
            else {
                assignmentsByGroup.set(assignment.group.id, [
                    assignment,
                ]);
            }
        }
        const result = [];
        let index = 1;
        for (const group of groups) {
            const groupAssignments = assignmentsByGroup.get(group.id) ?? [];
            const sourceSystems = [
                ...group.sourceSystems,
                ...groupAssignments.map((assignment) => assignment
                    .fragment
                    .system),
            ];
            result.push({
                id: `SEM-PRESS-${String(index).padStart(3, "0")}`,
                kind: "pressurization",
                fanAssemblyIds: group.assemblies.map((assembly) => assembly.id),
                sourceSystemIds: [
                    ...new Set(sourceSystems.map((system) => system.id)),
                ],
                components: this.mergeComponents(sourceSystems),
                nodes: this.mergeNodes(sourceSystems),
                assignments: groupAssignments.map((assignment) => ({
                    sourceSystemId: assignment
                        .fragment
                        .system.id,
                    distance: assignment.distance,
                    secondDistance: assignment
                        .secondDistance,
                    gap: assignment.gap,
                    ratio: assignment.ratio,
                })),
            });
            index++;
        }
        const absorbedFragmentIds = [
            ...assignments.keys(),
        ];
        /*
         * Aici includem inclusiv:
         *
         * - fragmente ambigue
         * - fragmente prea departe
         * - plenumuri
         *
         * astfel incat sa vedem clar ce
         * NU am rezolvat automat.
         */
        const unresolvedPressureSystemIds = pressureFragments
            .filter((fragment) => !assignments.has(fragment.system.id))
            .map((fragment) => fragment.system.id);
        return {
            systems: result,
            absorbedFragmentIds,
            unresolvedPressureSystemIds,
        };
    }
    createSystemInfo(system, entityById) {
        const dominantLayer = this.getDominantLayer(system, entityById);
        const hasFan = system.components.some((component) => component.type ===
            "fan");
        const eligible = !hasFan &&
            system.components.length >
                0 &&
            system.components.every((component) => component.type ===
                "grille" ||
                component.type ===
                    "damper" ||
                component.type ===
                    "plenum");
        return {
            system,
            dominantLayer,
            eligible,
        };
    }
    getDominantLayer(system, entityById) {
        const entityIds = new Set();
        for (const node of system.nodes) {
            for (const entityId of node.entityIds) {
                entityIds.add(entityId);
            }
        }
        const counts = new Map();
        for (const entityId of entityIds) {
            const entity = entityById.get(entityId);
            if (!entity) {
                continue;
            }
            counts.set(entity.layer, (counts.get(entity.layer) ?? 0) + 1);
        }
        return [
            ...counts.entries(),
        ]
            .sort((a, b) => b[1] -
            a[1])[0]?.[0];
    }
    buildFanGroups(assemblies, systemById) {
        const parent = assemblies.map((_, index) => index);
        const find = (index) => {
            if (parent[index] !==
                index) {
                parent[index] =
                    find(parent[index]);
            }
            return parent[index];
        };
        const union = (first, second) => {
            const rootA = find(first);
            const rootB = find(second);
            if (rootA ===
                rootB) {
                return;
            }
            parent[rootB] =
                rootA;
        };
        /*
         * Doua FanAssembly apartin aceluiasi
         * sistem fizic initial daca impart
         * cel putin un MepSystem topologic.
         */
        for (let i = 0; i < assemblies.length; i++) {
            const firstSystems = new Set(assemblies[i]
                .sourceSystemIds);
            for (let j = i + 1; j < assemblies.length; j++) {
                const overlaps = assemblies[j]
                    .sourceSystemIds
                    .some((systemId) => firstSystems.has(systemId));
                if (overlaps) {
                    union(i, j);
                }
            }
        }
        const byRoot = new Map();
        for (let index = 0; index < assemblies.length; index++) {
            const root = find(index);
            const existing = byRoot.get(root);
            if (existing) {
                existing.push(assemblies[index]);
            }
            else {
                byRoot.set(root, [
                    assemblies[index],
                ]);
            }
        }
        return [
            ...byRoot.values(),
        ].map((groupAssemblies, index) => {
            const sourceSystemIds = [
                ...new Set(groupAssemblies.flatMap((assembly) => assembly
                    .sourceSystemIds)),
            ];
            const sourceSystems = sourceSystemIds
                .map((systemId) => systemById.get(systemId))
                .filter((system) => system !==
                undefined);
            return {
                id: `FAN-GROUP-${String(index + 1).padStart(3, "0")}`,
                assemblies: groupAssemblies,
                sourceSystemIds,
                sourceSystems,
            };
        });
    }
    findAssignment(fragment, groups) {
        const distances = groups.map((group) => ({
            group,
            distance: this.distanceToGroup(fragment.system, group),
        }));
        distances.sort((a, b) => a.distance -
            b.distance);
        const nearest = distances[0];
        const second = distances[1];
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
        /*
         * REGULA CONSERVATOARE DE PRODUCTIE
         *
         * Nu absorbim nimic peste 2.5 m.
         */
        if (nearest.distance >
            2500) {
            return undefined;
        }
        /*
         * Trebuie ca grupul #1 sa fie
         * semnificativ mai bun decat #2.
         */
        if (gap <
            1000 &&
            ratio <
                2) {
            return undefined;
        }
        return {
            fragment,
            group: nearest.group,
            distance: nearest.distance,
            secondDistance: second.distance,
            gap,
            ratio,
        };
    }
    distanceToGroup(fragment, group) {
        let best = Number.POSITIVE_INFINITY;
        for (const fragmentNode of fragment.nodes) {
            for (const sourceSystem of group.sourceSystems) {
                for (const anchorNode of sourceSystem.nodes) {
                    const distance = Math.hypot(fragmentNode.position.x -
                        anchorNode.position.x, fragmentNode.position.y -
                        anchorNode.position.y);
                    if (distance <
                        best) {
                        best =
                            distance;
                    }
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
}
//# sourceMappingURL=pressure-system-builder.js.map