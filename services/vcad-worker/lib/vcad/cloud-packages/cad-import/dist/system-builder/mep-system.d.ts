import type { MepComponent } from "../component-extraction/mep-component.js";
import type { NetworkNode } from "../graph/network-node.js";
export interface MepSystem {
    id: string;
    components: MepComponent[];
    nodes: NetworkNode[];
}
//# sourceMappingURL=mep-system.d.ts.map