import type { Connection } from "./connection.js";
import type { ConstructionInstance } from "./construction-instance.js";
export interface ConstructionNetwork {
    id: string;
    name: string;
    system: string;
    instances: ConstructionInstance[];
    connections: Connection[];
}
//# sourceMappingURL=network.d.ts.map