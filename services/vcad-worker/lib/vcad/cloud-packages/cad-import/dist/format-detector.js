export class FormatDetector {
    detect(file) {
        const extension = file.split(".").pop();
        if (!extension) {
            throw new Error("Fișier fără extensie.");
        }
        return extension.toLowerCase();
    }
}
//# sourceMappingURL=format-detector.js.map