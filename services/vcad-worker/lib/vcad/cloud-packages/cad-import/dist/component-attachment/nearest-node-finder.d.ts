import type { NetworkNode } from "../graph/network-node.js";
import type { ComponentBounds } from "../component-extraction/component-geometry.js";
export declare class NearestNodeFinder {
    findForBounds(bounds: ComponentBounds, nodes: NetworkNode[]): {
        node: NetworkNode;
        distance: number;
    } | undefined;
    private distanceToBounds;
}
//# sourceMappingURL=nearest-node-finder.d.ts.map