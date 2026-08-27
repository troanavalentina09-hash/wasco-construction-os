import { ComponentExtractor, } from "../component-extraction/component-extractor.js";
import { GraphNormalizer, } from "../graph/graph-normalizer.js";
import { EndpointRegistry, } from "../network-audit/endpoint-registry.js";
import { NodeBuilder, } from "../graph/node-builder.js";
import { GraphBuilder, } from "../graph/graph-builder.js";
import { ComponentAttachmentResolver, } from "../component-attachment/component-attachment-resolver.js";
import { SystemBuilder, } from "../system-builder/system-builder.js";
export class ImportPipeline {
    extractor;
    normalizer;
    endpointRegistry;
    nodeBuilder;
    graphBuilder;
    attachmentResolver;
    systemBuilder;
    constructor(extractor = new ComponentExtractor(), normalizer = new GraphNormalizer(), endpointRegistry = new EndpointRegistry(), nodeBuilder = new NodeBuilder(), graphBuilder = new GraphBuilder(), attachmentResolver = new ComponentAttachmentResolver(), systemBuilder = new SystemBuilder()) {
        this.extractor = extractor;
        this.normalizer = normalizer;
        this.endpointRegistry = endpointRegistry;
        this.nodeBuilder = nodeBuilder;
        this.graphBuilder = graphBuilder;
        this.attachmentResolver = attachmentResolver;
        this.systemBuilder = systemBuilder;
    }
    run(entities) {
        const components = this.extractor.extract(entities);
        const networkEntities = entities.filter(entity => entity.kind === "network" &&
            entity.type !== "ellipse" &&
            entity.type !== "circle");
        const segments = this.normalizer.normalize(networkEntities);
        this.endpointRegistry.clear();
        for (const segment of segments) {
            this.endpointRegistry.add({
                entityId: segment.entityId,
                position: segment.start,
            });
            this.endpointRegistry.add({
                entityId: segment.entityId,
                position: segment.end,
            });
        }
        const endpointGroups = this.endpointRegistry
            .groupByTolerance(5);
        const nodes = this.nodeBuilder.build(endpointGroups);
        const graph = this.graphBuilder.build(nodes, segments);
        const attachments = this.attachmentResolver.resolve(components, graph);
        return this.systemBuilder.build(graph, components, attachments);
    }
}
//# sourceMappingURL=import-pipeline.js.map