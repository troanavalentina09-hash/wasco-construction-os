import { GraphNormalizer, } from "../graph/graph-normalizer.js";
import { EndpointRegistry, } from "../network-audit/endpoint-registry.js";
import { NodeBuilder, } from "../graph/node-builder.js";
import { GraphBuilder, } from "../graph/graph-builder.js";
const INTRO_LAYER = "I-TUBULATURA-INTRODUCERE AER";
const TARGET_GAP = 70;
const GAP_TOLERANCE = 1;
const MAX_ANGLE_DEGREES = 1;
const MAX_DAMPER_AXIS_DISTANCE = 200;
export class VrvIntroGapRecoveryBuilder {
    build(systems, entities, vrvSystems) {
        if (vrvSystems.length ===
            0) {
            return vrvSystems;
        }
        /*
         * =====================================================
         * ENTITY INDEX
         * =====================================================
         */
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        /*
         * =====================================================
         * CURRENT VRV OWNERSHIP
         * =====================================================
         */
        const vrvOwnerBySourceId = new Map();
        const vrvOwnerByComponentId = new Map();
        for (const semanticSystem of vrvSystems) {
            for (const sourceSystemId of semanticSystem
                .sourceSystemIds) {
                vrvOwnerBySourceId.set(sourceSystemId, semanticSystem.id);
            }
            for (const component of semanticSystem.components) {
                vrvOwnerByComponentId.set(component.id, semanticSystem.id);
            }
        }
        /*
         * =====================================================
         * DOMINANT LAYER
         * =====================================================
         */
        const dominantLayer = (system) => {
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
            return ([
                ...counts.entries(),
            ]
                .sort((a, b) => b[1] -
                a[1])[0]?.[0] ??
                "<NO LAYER>");
        };
        /*
         * =====================================================
         * SOURCE + TARGET SYSTEMS
         * =====================================================
         *
         * Source:
         * - nu este deja VRV
         * - INTRODUCERE AER
         * - contine numai grile
         *
         * Regula "grille only" este intentionata.
         * Toate cele 5 cazuri demonstrate au exact
         * aceasta structura.
         */
        const sourceSystems = systems.filter((system) => !vrvOwnerBySourceId.has(system.id) &&
            dominantLayer(system) ===
                INTRO_LAYER &&
            system.components.length >
                0 &&
            system.components.every((component) => component.type ===
                "grille"));
        const targetSystems = systems.filter((system) => vrvOwnerBySourceId.has(system.id) &&
            dominantLayer(system) ===
                INTRO_LAYER);
        if (sourceSystems.length ===
            0 ||
            targetSystems.length ===
                0) {
            return vrvSystems;
        }
        /*
         * =====================================================
         * REBUILD EXACT CURRENT GRAPH
         * =====================================================
         */
        const networkEntities = entities.filter((entity) => entity.kind ===
            "network" &&
            entity.type !==
                "ellipse" &&
            entity.type !==
                "circle");
        const segments = new GraphNormalizer()
            .normalize(networkEntities);
        const registry = new EndpointRegistry();
        registry.clear();
        for (const segment of segments) {
            registry.add({
                entityId: segment.entityId,
                position: segment.start,
            });
            registry.add({
                entityId: segment.entityId,
                position: segment.end,
            });
        }
        const endpointGroups = registry.groupByTolerance(5);
        const nodes = new NodeBuilder()
            .build(endpointGroups);
        const graph = new GraphBuilder()
            .build(nodes, segments);
        const graphNodeById = new Map(graph.nodes.map((node) => [
            node.id,
            node,
        ]));
        /*
         * =====================================================
         * ENDPOINT PORTS
         * =====================================================
         */
        const endpointPorts = (system) => {
            const nodeIds = new Set(system.nodes.map((node) => node.id));
            const adjacency = new Map();
            for (const nodeId of nodeIds) {
                adjacency.set(nodeId, []);
            }
            for (const edge of graph.edges) {
                if (!nodeIds.has(edge.fromNodeId) ||
                    !nodeIds.has(edge.toNodeId)) {
                    continue;
                }
                adjacency
                    .get(edge.fromNodeId)
                    ?.push(edge.toNodeId);
                adjacency
                    .get(edge.toNodeId)
                    ?.push(edge.fromNodeId);
            }
            const ports = [];
            for (const node of system.nodes) {
                const neighbours = [
                    ...new Set(adjacency.get(node.id) ?? []),
                ];
                /*
                 * Folosim exclusiv capete degree-1.
                 * Nodurile izolate nu participa.
                 */
                if (neighbours.length !==
                    1) {
                    continue;
                }
                const neighbour = graphNodeById.get(neighbours[0]);
                if (!neighbour) {
                    continue;
                }
                let dx = node.position.x -
                    neighbour.position.x;
                let dy = node.position.y -
                    neighbour.position.y;
                const length = Math.hypot(dx, dy);
                if (length <=
                    0.001) {
                    continue;
                }
                dx /=
                    length;
                dy /=
                    length;
                ports.push({
                    nodeId: node.id,
                    x: node.position.x,
                    y: node.position.y,
                    /*
                     * Tangenta orientata spre exteriorul
                     * fragmentului.
                     */
                    outX: dx,
                    outY: dy,
                });
            }
            return ports;
        };
        const sourcePorts = new Map(sourceSystems.map((system) => [
            system.id,
            endpointPorts(system),
        ]));
        const targetPorts = new Map(targetSystems.map((system) => [
            system.id,
            endpointPorts(system),
        ]));
        /*
         * =====================================================
         * GEOMETRY HELPERS
         * =====================================================
         */
        const angleDegrees = (ax, ay, bx, by) => {
            const firstLength = Math.hypot(ax, ay);
            const secondLength = Math.hypot(bx, by);
            if (firstLength <=
                0.001 ||
                secondLength <=
                    0.001) {
                return 180;
            }
            const dot = (ax *
                bx +
                ay *
                    by) /
                (firstLength *
                    secondLength);
            const clamped = Math.max(-1, Math.min(1, dot));
            return (Math.acos(clamped) *
                180 /
                Math.PI);
        };
        const distancePointToSegment = (px, py, ax, ay, bx, by) => {
            const abX = bx -
                ax;
            const abY = by -
                ay;
            const abSquared = abX *
                abX +
                abY *
                    abY;
            if (abSquared <=
                0.001) {
                return Math.hypot(px -
                    ax, py -
                    ay);
            }
            const t = Math.max(0, Math.min(1, ((px -
                ax) *
                abX +
                (py -
                    ay) *
                    abY) /
                abSquared));
            const qx = ax +
                t *
                    abX;
            const qy = ay +
                t *
                    abY;
            return Math.hypot(px -
                qx, py -
                qy);
        };
        /*
         * =====================================================
         * DAMPERS
         * =====================================================
         */
        const componentById = new Map(systems
            .flatMap((system) => system.components)
            .map((component) => [
            component.id,
            component,
        ]));
        const dampers = [
            ...componentById.values(),
        ].filter((component) => component.type ===
            "damper");
        /*
         * =====================================================
         * STRICT CANDIDATES
         * =====================================================
         */
        const candidates = [];
        for (const sourceSystem of sourceSystems) {
            const firstPorts = sourcePorts.get(sourceSystem.id) ?? [];
            for (const targetSystem of targetSystems) {
                const targetSemanticSystemId = vrvOwnerBySourceId.get(targetSystem.id);
                if (!targetSemanticSystemId) {
                    continue;
                }
                const secondPorts = targetPorts.get(targetSystem.id) ?? [];
                for (const first of firstPorts) {
                    for (const second of secondPorts) {
                        const dx = second.x -
                            first.x;
                        const dy = second.y -
                            first.y;
                        const distance = Math.hypot(dx, dy);
                        /*
                         * Exact pattern demonstrat:
                         *
                         * gap = 70 mm
                         *
                         * Folosim numai ±1 mm toleranta.
                         */
                        if (Math.abs(distance -
                            TARGET_GAP) >
                            GAP_TOLERANCE) {
                            continue;
                        }
                        const firstAngle = angleDegrees(first.outX, first.outY, dx, dy);
                        const secondAngle = angleDegrees(second.outX, second.outY, -dx, -dy);
                        /*
                         * Cele 5 cazuri validate au fost
                         * exact 0° / 0°.
                         *
                         * Toleranta de productie ramane
                         * intentionat foarte mica.
                         */
                        if (firstAngle >
                            MAX_ANGLE_DEGREES ||
                            secondAngle >
                                MAX_ANGLE_DEGREES) {
                            continue;
                        }
                        /*
                         * Cautam clapetele aflate foarte
                         * aproape de axa gap-ului.
                         *
                         * In cele 5 cazuri demonstrate
                         * distanta a fost ~134 mm.
                         */
                        const nearbyDampers = dampers
                            .map((damper) => ({
                            damper,
                            distance: distancePointToSegment(damper
                                .geometry
                                .center
                                .x, damper
                                .geometry
                                .center
                                .y, first.x, first.y, second.x, second.y),
                        }))
                            .filter((item) => item.distance <=
                            MAX_DAMPER_AXIS_DISTANCE)
                            .sort((a, b) => a.distance -
                            b.distance);
                        /*
                         * Criteriu conservator:
                         *
                         * trebuie sa existe EXACT o clapeta
                         * in aceasta zona.
                         */
                        if (nearbyDampers.length !==
                            1) {
                            continue;
                        }
                        const supportingDamper = nearbyDampers[0]
                            .damper;
                        const damperSemanticOwner = vrvOwnerByComponentId.get(supportingDamper.id);
                        /*
                         * Criteriul semantic decisiv:
                         *
                         * clapeta trebuie sa apartina exact
                         * aceluiasi SEM-VRV catre care indica
                         * continuitatea geometrica.
                         */
                        if (damperSemanticOwner !==
                            targetSemanticSystemId) {
                            continue;
                        }
                        candidates.push({
                            sourceSystemId: sourceSystem.id,
                            targetSourceSystemId: targetSystem.id,
                            targetSemanticSystemId,
                            distance,
                            damperId: supportingDamper.id,
                        });
                    }
                }
            }
        }
        /*
         * =====================================================
         * CONSERVATIVE SOURCE RESOLUTION
         * =====================================================
         *
         * Un source poate fi absorbit numai daca toate
         * candidatele stricte indica acelasi SEM-VRV.
         *
         * Nu facem chaining prin fragmente recuperate.
         */
        const candidatesBySource = new Map();
        for (const candidate of candidates) {
            const list = candidatesBySource.get(candidate
                .sourceSystemId) ?? [];
            list.push(candidate);
            candidatesBySource.set(candidate
                .sourceSystemId, list);
        }
        const accepted = [];
        for (const [sourceSystemId, sourceCandidates,] of candidatesBySource) {
            const semanticTargets = new Set(sourceCandidates.map((candidate) => candidate
                .targetSemanticSystemId));
            /*
             * Ambiguitate intre doua VRV-uri:
             * nu recuperam.
             */
            if (semanticTargets.size !==
                1) {
                continue;
            }
            const best = sourceCandidates
                .slice()
                .sort((a, b) => a.distance -
                b.distance)[0];
            if (!best) {
                continue;
            }
            accepted.push({
                ...best,
                sourceSystemId,
            });
        }
        if (accepted.length ===
            0) {
            return vrvSystems;
        }
        /*
         * =====================================================
         * MERGE INTO EXISTING SEMANTIC VRV SYSTEMS
         * =====================================================
         */
        const updatedById = new Map(vrvSystems.map((system) => [
            system.id,
            system,
        ]));
        const sourceSystemById = new Map(systems.map((system) => [
            system.id,
            system,
        ]));
        for (const recovery of accepted) {
            const sourceSystem = sourceSystemById.get(recovery
                .sourceSystemId);
            const targetSystem = updatedById.get(recovery
                .targetSemanticSystemId);
            if (!sourceSystem ||
                !targetSystem) {
                continue;
            }
            const componentById = new Map(targetSystem
                .components
                .map((component) => [
                component.id,
                component,
            ]));
            for (const component of sourceSystem.components) {
                componentById.set(component.id, component);
            }
            const nodeById = new Map(targetSystem
                .nodes
                .map((node) => [
                node.id,
                node,
            ]));
            for (const node of sourceSystem.nodes) {
                nodeById.set(node.id, node);
            }
            const sourceSystemIds = [
                ...new Set([
                    ...targetSystem
                        .sourceSystemIds,
                    sourceSystem.id,
                ]),
            ];
            updatedById.set(targetSystem.id, {
                ...targetSystem,
                sourceSystemIds,
                components: [
                    ...componentById.values(),
                ],
                nodes: [
                    ...nodeById.values(),
                ],
            });
        }
        /*
         * Pastram ordinea initiala a sistemelor VRV.
         */
        return vrvSystems.map((system) => updatedById.get(system.id) ??
            system);
    }
}
//# sourceMappingURL=vrv-intro-gap-recovery-builder.js.map