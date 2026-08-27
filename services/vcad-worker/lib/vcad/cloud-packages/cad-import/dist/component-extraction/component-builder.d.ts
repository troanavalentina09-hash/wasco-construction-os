import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepComponent } from "./mep-component.js";
import { GeometryBuilder } from "./geometry-builder.js";
export declare class ComponentBuilder {
    private readonly geometryBuilder;
    constructor(geometryBuilder?: GeometryBuilder);
    build(entities: CadEntity[]): MepComponent;
}
//# sourceMappingURL=component-builder.d.ts.map