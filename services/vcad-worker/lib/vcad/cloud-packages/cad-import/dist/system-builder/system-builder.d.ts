import type { ComponentAttachment } from "../component-attachment/component-attachment.js";
import type { MepComponent } from "../component-extraction/mep-component.js";
import type { NetworkGraph } from "../graph/network-graph.js";
import type { MepSystem } from "./mep-system.js";
import { ConnectedSystemBuilder } from "./connected-system-builder.js";
export declare class SystemBuilder {
    private readonly connectedBuilder;
    constructor(connectedBuilder?: ConnectedSystemBuilder);
    build(graph: NetworkGraph, components: MepComponent[], attachments: ComponentAttachment[]): MepSystem[];
}
//# sourceMappingURL=system-builder.d.ts.map