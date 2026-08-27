import type { RawCadDocument } from "./raw-entity.js";
export declare class JsonCadReader {
    read(path: string): Promise<RawCadDocument>;
    parse(json: string): RawCadDocument;
}
//# sourceMappingURL=json-cad-reader.d.ts.map