import { EdgeBuilder, } from "./edge-builder.js";
import { EdgeRegistry, } from "./edge-registry.js";
import { GraphValidator, } from "./graph-validator.js";
import { NodeSpatialIndex, } from "./node-spatial-index.js";
export class GraphBuilder {
    edgeBuilder;
    validator;
    missingLogCount = 0;
    constructor(edgeBuilder = new EdgeBuilder(), validator = new GraphValidator()) {
        this.edgeBuilder = edgeBuilder;
        this.validator = validator;
    }
    build(nodes, segments) {
        this.missingLogCount = 0;
        const nodeIndex = new NodeSpatialIndex();
        nodeIndex.build(nodes);
        const edgeRegistry = new EdgeRegistry();
        for (const segment of segments) {
            const from = nodeIndex.find(segment.start, 5);
            const to = nodeIndex.find(segment.end, 5);
            if (!from ||
                !to) {
                if (this.missingLogCount < 30) {
                    if (!from) {
                        console.log("MISSING FROM:", {
                            segmentId: segment.id,
                            entityId: segment.entityId,
                            point: segment.start,
                        });
                    }
                    if (!to) {
                        console.log("MISSING TO:", {
                            segmentId: segment.id,
                            entityId: segment.entityId,
                            point: segment.end,
                        });
                    }
                    this.missingLogCount++;
                }
                continue;
            }
            edgeRegistry.add(this.edgeBuilder.build(segment, from, to));
        }
        const graph = {
            nodes,
            edges: edgeRegistry.all(),
        };
        this.validator.validate(graph);
        return graph;
    }
}
//# sourceMappingURL=graph-builder.js.map