import type { NetworkNode } from "./network-node.js";
export declare class NodeRegistry {
    private readonly nodes;
    add(node: NetworkNode): void;
    get(id: string): NetworkNode | undefined;
    all(): NetworkNode[];
    size(): number;
}
//# sourceMappingURL=node-registry.d.ts.map