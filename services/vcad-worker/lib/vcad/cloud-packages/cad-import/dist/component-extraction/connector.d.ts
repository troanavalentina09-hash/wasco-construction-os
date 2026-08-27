import type { Port } from "./port.js";
export type ConnectorMedium = "air" | "water" | "refrigerant" | "drain" | "electrical" | "unknown";
export interface Connector {
    id: string;
    name: string;
    medium: ConnectorMedium;
    ports: Port[];
}
//# sourceMappingURL=connector.d.ts.map