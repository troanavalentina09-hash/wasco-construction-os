export class PortDetector {
    detect(component) {
        switch (component.type) {
            case "vrv-indoor-unit":
                return this.detectVrvPorts(component);
            default:
                return [];
        }
    }
    detectVrvPorts(component) {
        return [];
    }
}
//# sourceMappingURL=port-detector.js.map