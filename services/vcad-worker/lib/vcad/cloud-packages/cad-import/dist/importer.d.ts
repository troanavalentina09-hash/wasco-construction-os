import type { CadReader } from "./cad-reader.js";
import type { RawCadEntity } from "./raw-entity.js";
export declare class Importer {
    private readonly readers;
    constructor(readers: CadReader[]);
    import(file: string): Promise<RawCadEntity[]>;
}
//# sourceMappingURL=importer.d.ts.map