export class BlockGrouper {
    group(entities) {
        const groups = new Map();
        for (const entity of entities) {
            const parentBlockId = String(entity.metadata
                .componentContainerId ??
                entity.metadata
                    .parentBlockId ??
                "__ROOT__");
            const parentBlockName = String(entity.metadata
                .componentContainerName ??
                entity.metadata
                    .parentBlockName ??
                "ROOT");
            let group = groups.get(parentBlockId);
            if (!group) {
                group = {
                    parentBlockId,
                    parentBlockName,
                    entities: [],
                };
                groups.set(parentBlockId, group);
            }
            group.entities.push(entity);
        }
        return [
            ...groups.values(),
        ];
    }
}
//# sourceMappingURL=block-grouper.js.map