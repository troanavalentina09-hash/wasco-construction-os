import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepComponent } from "../component-extraction/mep-component.js";
import type { ComponentConnection } from "./component-connection.js";
export declare class ConnectionResolver {
    resolve(components: MepComponent[], networkEntities: CadEntity[]): ComponentConnection[];
    private findNearbyNetworkEntities;
    private getSharedEntityIds;
    private componentDistance;
    private calculateConfidence;
}
//# sourceMappingURL=connection-resolver.d.ts.map