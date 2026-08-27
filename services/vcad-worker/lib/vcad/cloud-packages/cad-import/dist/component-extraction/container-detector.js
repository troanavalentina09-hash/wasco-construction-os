export class ContainerDetector {
    detect(analysis) {
        const { entityCount, semanticRatios, bounds, } = analysis;
        const componentRatio = semanticRatios.component;
        if (entityCount >= 10000 &&
            componentRatio < 0.2) {
            return {
                kind: "drawing-container",
                reason: `drawing-container;` +
                    `entities:${entityCount};` +
                    `component-ratio:${componentRatio.toFixed(3)};` +
                    `size:${bounds.width.toFixed(0)}x${bounds.height.toFixed(0)}`,
            };
        }
        if (entityCount >= 500 &&
            componentRatio >= 0.5) {
            return {
                kind: "component-container",
                reason: `component-container;` +
                    `entities:${entityCount};` +
                    `component-ratio:${componentRatio.toFixed(3)};` +
                    `size:${bounds.width.toFixed(0)}x${bounds.height.toFixed(0)}`,
            };
        }
        return {
            kind: "atomic",
            reason: `atomic;` +
                `entities:${entityCount};` +
                `component-ratio:${componentRatio.toFixed(3)}`,
        };
    }
}
//# sourceMappingURL=container-detector.js.map