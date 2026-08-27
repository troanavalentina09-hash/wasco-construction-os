import type { MepComponent } from "../component-extraction/mep-component.js";
import type { NetworkGraph } from "../graph/network-graph.js";
import type { ComponentAttachment } from "./component-attachment.js";
import { ComponentAttachmentBuilder } from "./component-attachment-builder.js";
import { NearestNodeFinder } from "./nearest-node-finder.js";
export declare class ComponentAttachmentResolver {
    private readonly builder;
    private readonly finder;
    private readonly maxDistance;
    constructor(builder?: ComponentAttachmentBuilder, finder?: NearestNodeFinder, maxDistance?: number);
    resolve(components: MepComponent[], graph: NetworkGraph): ComponentAttachment[];
}
//# sourceMappingURL=component-attachment-resolver.d.ts.map