import { FormatDetector } from "./format-detector.js";
export class Importer {
    readers;
    constructor(readers) {
        this.readers = readers;
    }
    async import(file) {
        const extension = new FormatDetector().detect(file);
        const reader = this.readers.find((r) => r.supports(extension));
        if (!reader) {
            throw new Error(`Nu există reader pentru .${extension}`);
        }
        return reader.read(file);
    }
}
//# sourceMappingURL=importer.js.map