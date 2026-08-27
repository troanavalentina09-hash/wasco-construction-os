import { ConnectedSystemBuilder, } from "./connected-system-builder.js";
export class SystemBuilder {
    connectedBuilder;
    constructor(connectedBuilder = new ConnectedSystemBuilder()) {
        this.connectedBuilder = connectedBuilder;
    }
    build(graph, components, attachments) {
        return this.connectedBuilder.build(graph, components, attachments);
    }
}
//# sourceMappingURL=system-builder.js.map