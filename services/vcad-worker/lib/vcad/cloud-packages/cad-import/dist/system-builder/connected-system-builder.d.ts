import type { ComponentAttachment } from "../component-attachment/component-attachment.js";
import type { MepComponent } from "../component-extraction/mep-component.js";
import type { NetworkGraph } from "../graph/network-graph.js";
import { ConnectedComponents } from "../graph/connected-components.js";
import type { MepSystem } from "./mep-system.js";
export declare class ConnectedSystemBuilder {
    private readonly connectedComponents;
    constructor(connectedComponents?: ConnectedComponents);
    build(graph: NetworkGraph, components: MepComponent[], attachments: ComponentAttachment[]): MepSystem[];
}
//# sourceMappingURL=connected-system-builder.d.ts.map