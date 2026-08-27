import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepComponent } from "../component-extraction/mep-component.js";
import type { NetworkFragment } from "../graph/network-fragment.js";
import type { ComponentNetworkContact } from "./component-network-contact.js";
export declare class VrvNetworkContactBuilder {
    build(components: MepComponent[], fragments: NetworkFragment[], entities: CadEntity[]): ComponentNetworkContact[];
    private nodeHasLayer;
    private distanceToBounds;
}
//# sourceMappingURL=vrv-network-contact-builder.d.ts.map