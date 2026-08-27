import { ComponentExtractor, } from "../component-extraction/component-extractor.js";
import { GraphNormalizer, } from "../graph/graph-normalizer.js";
import { GraphBuilder, } from "../graph/graph-builder.js";
import { NetworkFragmentBuilder, } from "../graph/network-fragment-builder.js";
import { EndpointRegistry, } from "../network-audit/endpoint-registry.js";
import { NodeBuilder, } from "../graph/node-builder.js";
const EXHAUST_LAYER = "I-TUBULATURA-EVACUARE AER";
const FRESH_LAYER = "I-TUBULATURA-AER PROASPAT";
const MAX_GAP = 500;
const MAX_ANGLE_DEGREES = 20;
const MAX_DAMPER_AXIS_DISTANCE = 500;
const GAP_BOUNDS_TOLERANCE = 100;
export class AirflowSemanticSystemBuilder {
    build(systems, entities, excludedSourceSystemIds = []) {
        const excluded = new Set(excludedSourceSystemIds);
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        /*
         * =====================================================
         * EXACT STABLE GRAPH
         * =====================================================
         */
        const networkEntities = entities.filter((entity) => entity.kind === "network" &&
            entity.type !== "ellipse" &&
            entity.type !== "circle");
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
        const groups = registry.groupByTolerance(5);
        const nodes = new NodeBuilder()
            .build(groups);
        const graph = new GraphBuilder()
            .build(nodes, segments);
        const fragments = new NetworkFragmentBuilder()
            .build(graph);
        const fragmentIdByNodeId = new Map();
        const fragmentById = new Map(fragments.map((fragment) => [
            fragment.id,
            fragment,
        ]));
        for (const fragment of fragments) {
            for (const node of fragment.nodes) {
                fragmentIdByNodeId.set(node.id, fragment.id);
            }
        }
        /*
         * =====================================================
         * DOMINANT FAMILY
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
            return [
                ...counts.entries(),
            ]
                .sort((a, b) => b[1] -
                a[1])[0]?.[0];
        };
        /*
         * =====================================================
         * RAW SYSTEM → NETWORK FRAGMENT
         * =====================================================
         */
        const sourceFragments = [];
        for (const system of systems) {
            if (excluded.has(system.id)) {
                continue;
            }
            const layer = dominantLayer(system);
            let kind;
            if (layer ===
                EXHAUST_LAYER) {
                kind =
                    "exhaust";
            }
            else if (layer ===
                FRESH_LAYER) {
                kind =
                    "fresh-air";
            }
            if (!kind) {
                continue;
            }
            const fragmentIds = new Set();
            for (const node of system.nodes) {
                const fragmentId = fragmentIdByNodeId.get(node.id);
                if (fragmentId) {
                    fragmentIds.add(fragmentId);
                }
            }
            /*
             * Baseline-ul actual garanteaza
             * 1 raw MepSystem = 1 NetworkFragment.
             */
            if (fragmentIds.size !==
                1) {
                continue;
            }
            const fragmentId = [...fragmentIds][0];
            const fragment = fragmentById.get(fragmentId);
            if (!fragment) {
                continue;
            }
            sourceFragments.push({
                system,
                fragment,
                kind,
            });
        }
        /*
         * =====================================================
         * COMPONENTS
         * =====================================================
         */
        const components = new ComponentExtractor()
            .extract(entities);
        /*
         * =====================================================
         * PORTS
         * =====================================================
         */
        const nodeById = new Map(graph.nodes.map((node) => [
            node.id,
            node,
        ]));
        const buildPorts = (source) => {
            const degree = new Map();
            const neighborByNode = new Map();
            for (const node of source.fragment.nodes) {
                degree.set(node.id, 0);
            }
            for (const edge of source.fragment.edges) {
                degree.set(edge.fromNodeId, (degree.get(edge.fromNodeId) ?? 0) + 1);
                degree.set(edge.toNodeId, (degree.get(edge.toNodeId) ?? 0) + 1);
                neighborByNode.set(edge.fromNodeId, edge.toNodeId);
                neighborByNode.set(edge.toNodeId, edge.fromNodeId);
            }
            const result = [];
            for (const node of source.fragment.nodes) {
                if (degree.get(node.id) !==
                    1) {
                    continue;
                }
                const neighborId = neighborByNode.get(node.id);
                if (!neighborId) {
                    continue;
                }
                const neighbor = nodeById.get(neighborId);
                if (!neighbor) {
                    continue;
                }
                const dx = node.position.x -
                    neighbor.position.x;
                const dy = node.position.y -
                    neighbor.position.y;
                const length = Math.hypot(dx, dy);
                if (length <
                    0.001) {
                    continue;
                }
                result.push({
                    source,
                    node,
                    outwardX: dx /
                        length,
                    outwardY: dy /
                        length,
                });
            }
            return result;
        };
        const ports = sourceFragments.flatMap(buildPorts);
        /*
         * =====================================================
         * GEOMETRY HELPERS
         * =====================================================
         */
        const angleDegrees = (ax, ay, bx, by) => {
            const aLength = Math.hypot(ax, ay);
            const bLength = Math.hypot(bx, by);
            if (aLength <
                0.001 ||
                bLength <
                    0.001) {
                return 180;
            }
            const cosine = Math.max(-1, Math.min(1, (ax *
                bx +
                ay *
                    by) /
                (aLength *
                    bLength)));
            return (Math.acos(cosine) *
                180 /
                Math.PI);
        };
        const pointToSegmentDistance = (px, py, ax, ay, bx, by) => {
            const abX = bx -
                ax;
            const abY = by -
                ay;
            const squared = abX *
                abX +
                abY *
                    abY;
            if (squared <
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
                squared));
            const x = ax +
                t *
                    abX;
            const y = ay +
                t *
                    abY;
            return Math.hypot(px -
                x, py -
                y);
        };
        const componentTouchesGap = (component, first, second) => {
            const bounds = component.geometry.bounds;
            const minX = Math.min(first.position.x, second.position.x) -
                GAP_BOUNDS_TOLERANCE;
            const maxX = Math.max(first.position.x, second.position.x) +
                GAP_BOUNDS_TOLERANCE;
            const minY = Math.min(first.position.y, second.position.y) -
                GAP_BOUNDS_TOLERANCE;
            const maxY = Math.max(first.position.y, second.position.y) +
                GAP_BOUNDS_TOLERANCE;
            return !(bounds.maxX <
                minX ||
                bounds.minX >
                    maxX ||
                bounds.maxY <
                    minY ||
                bounds.minY >
                    maxY);
        };
        /*
         * =====================================================
         * SAFE CONTINUITY LINKS
         * =====================================================
         */
        const linkByPair = new Map();
        for (let i = 0; i <
            ports.length; i++) {
            for (let j = i + 1; j <
                ports.length; j++) {
                const first = ports[i];
                const second = ports[j];
                if (first.source.kind !==
                    second.source.kind) {
                    continue;
                }
                if (first.source.system.id ===
                    second.source.system.id) {
                    continue;
                }
                const gapX = second.node.position.x -
                    first.node.position.x;
                const gapY = second.node.position.y -
                    first.node.position.y;
                const distance = Math.hypot(gapX, gapY);
                if (distance >
                    MAX_GAP ||
                    distance <
                        0.001) {
                    continue;
                }
                const angleFirst = angleDegrees(first.outwardX, first.outwardY, gapX, gapY);
                const angleSecond = angleDegrees(second.outwardX, second.outwardY, -gapX, -gapY);
                if (angleFirst >
                    MAX_ANGLE_DEGREES ||
                    angleSecond >
                        MAX_ANGLE_DEGREES) {
                    continue;
                }
                const dampers = components.filter((component) => {
                    if (component.type !==
                        "damper") {
                        return false;
                    }
                    if (!componentTouchesGap(component, first.node, second.node)) {
                        return false;
                    }
                    const axisDistance = pointToSegmentDistance(component.geometry
                        .center.x, component.geometry
                        .center.y, first.node
                        .position.x, first.node
                        .position.y, second.node
                        .position.x, second.node
                        .position.y);
                    return (axisDistance <=
                        MAX_DAMPER_AXIS_DISTANCE);
                });
                /*
                 * Conservator:
                 * exact o singura clapeta poate
                 * demonstra continuitatea.
                 */
                if (dampers.length !==
                    1) {
                    continue;
                }
                const firstId = first.source.system.id;
                const secondId = second.source.system.id;
                const key = firstId <
                    secondId
                    ? `${firstId}|${secondId}`
                    : `${secondId}|${firstId}`;
                const existing = linkByPair.get(key);
                if (existing &&
                    existing.distance <=
                        distance) {
                    continue;
                }
                linkByPair.set(key, {
                    firstSourceSystemId: firstId,
                    secondSourceSystemId: secondId,
                    distance,
                    damperComponentId: dampers[0].id,
                });
            }
        }
        const continuityLinks = [
            ...linkByPair.values(),
        ];
        /*
         * =====================================================
         * UNION FIND
         * =====================================================
         */
        const parent = new Map();
        for (const source of sourceFragments) {
            parent.set(source.system.id, source.system.id);
        }
        const find = (id) => {
            const current = parent.get(id);
            if (!current ||
                current ===
                    id) {
                return id;
            }
            const root = find(current);
            parent.set(id, root);
            return root;
        };
        const union = (first, second) => {
            const firstRoot = find(first);
            const secondRoot = find(second);
            if (firstRoot ===
                secondRoot) {
                return;
            }
            const low = firstRoot <
                secondRoot
                ? firstRoot
                : secondRoot;
            const high = firstRoot <
                secondRoot
                ? secondRoot
                : firstRoot;
            parent.set(high, low);
        };
        for (const link of continuityLinks) {
            union(link.firstSourceSystemId, link.secondSourceSystemId);
        }
        /*
         * =====================================================
         * GROUP SOURCES
         * =====================================================
         */
        const sourcesByRoot = new Map();
        for (const source of sourceFragments) {
            const root = find(source.system.id);
            let group = sourcesByRoot.get(root);
            if (!group) {
                group =
                    [];
                sourcesByRoot.set(root, group);
            }
            group.push(source);
        }
        const exhaustSystems = [];
        const freshAirSystems = [];
        for (const group of sourcesByRoot.values()) {
            const kind = group[0].kind;
            /*
             * Families cannot mix because
             * union-ul este facut doar in
             * interiorul aceluiasi kind.
             */
            if (group.some((source) => source.kind !==
                kind)) {
                throw new Error("Mixed airflow semantic family detected.");
            }
            const sourceSystemIds = group
                .map((source) => source.system.id)
                .sort();
            const sourceIdSet = new Set(sourceSystemIds);
            const groupLinks = continuityLinks.filter((link) => sourceIdSet.has(link.firstSourceSystemId) &&
                sourceIdSet.has(link.secondSourceSystemId));
            const componentById = new Map(group
                .flatMap((source) => source.system
                .components)
                .map((component) => [
                component.id,
                component,
            ]));
            const semanticNodeById = new Map(group
                .flatMap((source) => source.system.nodes)
                .map((node) => [
                node.id,
                node,
            ]));
            const target = kind ===
                "exhaust"
                ? exhaustSystems
                : freshAirSystems;
            const prefix = kind ===
                "exhaust"
                ? "SEM-EXH"
                : "SEM-FRESH";
            target.push({
                id: `${prefix}-${String(target.length +
                    1).padStart(3, "0")}`,
                kind,
                sourceSystemIds,
                components: [
                    ...componentById.values(),
                ],
                nodes: [
                    ...semanticNodeById.values(),
                ],
                continuityLinks: groupLinks,
            });
        }
        const systemsResult = [
            ...exhaustSystems,
            ...freshAirSystems,
        ];
        return {
            systems: systemsResult,
            exhaustSystems,
            freshAirSystems,
            consumedSourceSystemIds: sourceFragments.map((source) => source.system.id),
            continuityLinks,
        };
    }
}
//# sourceMappingURL=airflow-semantic-system-builder.js.map