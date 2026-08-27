export class RectangleAnalyzer {
    analyze(geometry) {
        const { bounds, } = geometry;
        const centerX = (bounds.minX + bounds.maxX) / 2;
        const centerY = (bounds.minY + bounds.maxY) / 2;
        return {
            majorAxis: geometry.width >= geometry.height
                ? "horizontal"
                : "vertical",
            minorAxis: geometry.width >= geometry.height
                ? "vertical"
                : "horizontal",
            faces: [
                {
                    id: "top",
                    center: {
                        x: centerX,
                        y: bounds.maxY,
                    },
                    length: geometry.width,
                },
                {
                    id: "bottom",
                    center: {
                        x: centerX,
                        y: bounds.minY,
                    },
                    length: geometry.width,
                },
                {
                    id: "left",
                    center: {
                        x: bounds.minX,
                        y: centerY,
                    },
                    length: geometry.height,
                },
                {
                    id: "right",
                    center: {
                        x: bounds.maxX,
                        y: centerY,
                    },
                    length: geometry.height,
                },
            ],
        };
    }
}
//# sourceMappingURL=rectangle-analyzer.js.map