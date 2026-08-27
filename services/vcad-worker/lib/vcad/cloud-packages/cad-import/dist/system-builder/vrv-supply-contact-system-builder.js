import { ComponentExtractor, } from "../component-extraction/component-extractor.js";
import { ComponentAttachmentResolver, } from "../component-attachment/component-attachment-resolver.js";
import { VrvNetworkContactBuilder, } from "../component-attachment/vrv-network-contact-builder.js";
import { GraphNormalizer, } from "../graph/graph-normalizer.js";
import { EndpointRegistry, } from "../network-audit/endpoint-registry.js";
import { NodeBuilder, } from "../graph/node-builder.js";
import { GraphBuilder, } from "../graph/graph-builder.js";
import { NetworkFragmentBuilder, } from "../graph/network-fragment-builder.js";
export class VrvSupplyContactSystemBuilder {
    build(systems, entities, existingVrvSystems) {
        /*
         * VRV-urile deja rezolvate de
         * SemanticSystemBuilder raman
         * complet nemodificate.
         */
        const alreadyResolvedVrvIds = new Set(existingVrvSystems.flatMap((system) => system.components
            .filter((component) => component.type ===
            "vrv-indoor-unit")
            .map((component) => component.id)));
        /*
         * Refolosim exact aceeasi extractie
         * de componente ca pipeline-ul.
         */
        const components = new ComponentExtractor()
            .extract(entities);
        const missingVrvs = components
            .filter((component) => component.type ===
            "vrv-indoor-unit" &&
            !alreadyResolvedVrvIds.has(component.id))
            .sort((a, b) => a.id.localeCompare(b.id));
        if (missingVrvs.length ===
            0) {
            return [];
        }
        /*
         * =====================================================
         * REBUILD EXACT STABLE NETWORK GRAPH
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
        const endpointGroups = registry.groupByTolerance(5);
        const nodes = new NodeBuilder()
            .build(endpointGroups);
        const graph = new GraphBuilder()
            .build(nodes, segments);
        const fragments = new NetworkFragmentBuilder()
            .build(graph);
        /*
         * =====================================================
         * WHICH FRAGMENTS ALREADY HAVE NORMAL ATTACHMENTS?
         * =====================================================
         */
        const attachments = new ComponentAttachmentResolver()
            .resolve(components, graph);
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
        const attachedFragmentIds = new Set();
        for (const attachment of attachments) {
            const fragmentId = fragmentIdByNodeId.get(attachment.nodeId);
            if (fragmentId) {
                attachedFragmentIds.add(fragmentId);
            }
        }
        /*
         * =====================================================
         * VRV SUPPLY CONTACTS
         * =====================================================
         */
        const contacts = new VrvNetworkContactBuilder()
            .build(components, fragments, entities);
        const contactByComponentId = new Map(contacts.map((contact) => [
            contact.componentId,
            contact,
        ]));
        /*
         * =====================================================
         * BUILD ONLY SAFE MISSING VRV SYSTEMS
         * =====================================================
         *
         * Conservator:
         *
         * 1. VRV-ul trebuie sa aiba contact supply.
         *
         * 2. Toate supply fragments trebuie sa fie
         *    componentless.
         *
         * 3. Componenta trebuie sa apartina unui singur
         *    raw MepSystem.
         *
         * 4. Raw MepSystem-ul respectiv trebuie sa contina
         *    NUMAI acel VRV.
         *
         * Astfel nu putem "fura" accidental alte
         * componente dintr-un sistem unresolved.
         */
        const result = [];
        for (const vrv of missingVrvs) {
            const contact = contactByComponentId.get(vrv.id);
            if (!contact ||
                contact.fragmentIds.length ===
                    0) {
                continue;
            }
            const allSupplyFragmentsComponentless = contact.fragmentIds.every((fragmentId) => !attachedFragmentIds.has(fragmentId));
            if (!allSupplyFragmentsComponentless) {
                continue;
            }
            const ownerSystems = systems.filter((system) => system.components.some((component) => component.id ===
                vrv.id));
            if (ownerSystems.length !==
                1) {
                continue;
            }
            const ownerSystem = ownerSystems[0];
            if (ownerSystem.components.length !==
                1 ||
                ownerSystem.components[0].id !==
                    vrv.id) {
                continue;
            }
            /*
             * Nodes semantic corecte:
             * supply fragments, NU nodurile
             * raw system-ului care a castigat
             * tie-break-ul attachment-ului.
             */
            const nodeById = new Map();
            for (const fragmentId of contact.fragmentIds) {
                const fragment = fragmentById.get(fragmentId);
                if (!fragment) {
                    continue;
                }
                for (const node of fragment.nodes) {
                    nodeById.set(node.id, node);
                }
            }
            if (nodeById.size ===
                0) {
                continue;
            }
            result.push({
                id: `SEM-VRV-CONTACT-${String(result.length +
                    1).padStart(3, "0")}`,
                kind: "vrv-supply",
                sourceSystemIds: [
                    ownerSystem.id,
                ],
                anchorComponentId: vrv.id,
                components: [
                    vrv,
                ],
                nodes: [
                    ...nodeById.values(),
                ],
                assignments: [],
            });
        }
        return result;
    }
}
//# sourceMappingURL=vrv-supply-contact-system-builder.js.map