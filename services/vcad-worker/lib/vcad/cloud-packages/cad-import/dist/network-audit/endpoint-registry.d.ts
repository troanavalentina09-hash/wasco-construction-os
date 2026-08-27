import type { Endpoint } from "./endpoint.js";
import type { EndpointGroup } from "./endpoint-group.js";
export declare class EndpointRegistry {
    private readonly endpoints;
    add(endpoint: Endpoint): void;
    all(): Endpoint[];
    clear(): void;
    groupByTolerance(tolerance: number): EndpointGroup[];
}
//# sourceMappingURL=endpoint-registry.d.ts.map