import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepSystem } from "../system-builder/mep-system.js";
import { ComponentExtractor } from "../component-extraction/component-extractor.js";
import { GraphNormalizer } from "../graph/graph-normalizer.js";
import { EndpointRegistry } from "../network-audit/endpoint-registry.js";
import { NodeBuilder } from "../graph/node-builder.js";
import { GraphBuilder } from "../graph/graph-builder.js";
import { ComponentAttachmentResolver } from "../component-attachment/component-attachment-resolver.js";
import { SystemBuilder } from "../system-builder/system-builder.js";
export declare class ImportPipeline {
    private readonly extractor;
    private readonly normalizer;
    private readonly endpointRegistry;
    private readonly nodeBuilder;
    private readonly graphBuilder;
    private readonly attachmentResolver;
    private readonly systemBuilder;
    constructor(extractor?: ComponentExtractor, normalizer?: GraphNormalizer, endpointRegistry?: EndpointRegistry, nodeBuilder?: NodeBuilder, graphBuilder?: GraphBuilder, attachmentResolver?: ComponentAttachmentResolver, systemBuilder?: SystemBuilder);
    run(entities: CadEntity[]): MepSystem[];
}
//# sourceMappingURL=import-pipeline.d.ts.map