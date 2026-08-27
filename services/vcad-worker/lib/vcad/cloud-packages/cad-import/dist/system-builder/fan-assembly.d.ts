import type { CadPoint } from "@v-cad/geometry-engine";
import type { MepComponent } from "../component-extraction/mep-component.js";
export type FanAssemblyAxis = "horizontal" | "vertical";
export interface FanAssembly {
    id: string;
    components: MepComponent[];
    componentIds: string[];
    sourceSystemIds: string[];
    center: CadPoint;
    axis: FanAssemblyAxis;
}
//# sourceMappingURL=fan-assembly.d.ts.map