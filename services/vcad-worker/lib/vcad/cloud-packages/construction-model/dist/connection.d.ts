export type ConnectionType = "physical" | "logical" | "flow" | "support";
export interface Connection {
    id: string;
    fromInstanceId: string;
    toInstanceId: string;
    type: ConnectionType;
    metadata?: Record<string, unknown>;
}
//# sourceMappingURL=connection.d.ts.map