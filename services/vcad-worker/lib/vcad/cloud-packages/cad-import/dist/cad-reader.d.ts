import type { RawCadEntity } from "./raw-entity.js";
export interface CadReader {
    readonly name: string;
    supports(extension: string): boolean;
    read(file: string): Promise<RawCadEntity[]>;
}
//# sourceMappingURL=cad-reader.d.ts.map