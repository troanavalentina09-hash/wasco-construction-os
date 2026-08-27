import { ComponentAttachmentBuilder, } from "./component-attachment-builder.js";
import { NearestNodeFinder, } from "./nearest-node-finder.js";
export class ComponentAttachmentResolver {
    builder;
    finder;
    maxDistance;
    constructor(builder = new ComponentAttachmentBuilder(), finder = new NearestNodeFinder(), maxDistance = 1500) {
        this.builder = builder;
        this.finder = finder;
        this.maxDistance = maxDistance;
    }
    resolve(components, graph) {
        const attachments = [];
        for (const component of components) {
            const nearest = this.finder.findForBounds(component.geometry.bounds, graph.nodes);
            if (!nearest) {
                continue;
            }
            if (nearest.distance >
                this.maxDistance) {
                continue;
            }
            attachments.push(this.builder.build(component.id, nearest.node.id, nearest.distance));
        }
        return attachments;
    }
}
//# sourceMappingURL=component-attachment-resolver.js.map