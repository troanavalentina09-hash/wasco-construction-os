export class FanAssemblyBuilder {
    maxNeighborDistance = 350;
    maxZDifference = 250;
    alignmentTolerance = 10;
    minGap = 180;
    maxGap = 340;
    maxGapDifference = 20;
    build(systems) {
        const fanItems = this.extractFanItems(systems);
        const rawClusters = this.cluster(fanItems);
        const assemblies = [];
        const resolvedIds = new Set();
        let index = 1;
        for (const cluster of rawClusters) {
            const validated = this.validateCluster(cluster);
            if (!validated) {
                continue;
            }
            const sourceSystemIds = [
                ...new Set(cluster.map((item) => item.systemId)),
            ];
            const components = cluster.map((item) => item.component);
            for (const component of components) {
                resolvedIds.add(component.id);
            }
            assemblies.push({
                id: `FAN-ASM-${String(index).padStart(3, "0")}`,
                components,
                componentIds: components.map((component) => component.id),
                sourceSystemIds,
                center: this.calculateCenter(cluster),
                axis: validated.axis,
            });
            index++;
        }
        const unresolvedFanComponents = fanItems
            .filter((item) => !resolvedIds.has(item.component.id))
            .map((item) => item.component);
        return {
            assemblies,
            unresolvedFanComponents,
        };
    }
    extractFanItems(systems) {
        const result = [];
        for (const system of systems) {
            for (const component of system.components) {
                if (component.type !==
                    "fan") {
                    continue;
                }
                result.push({
                    component,
                    systemId: system.id,
                    x: component.geometry
                        .center.x,
                    y: component.geometry
                        .center.y,
                    z: component.geometry
                        .center.z ??
                        0,
                });
            }
        }
        return result;
    }
    cluster(items) {
        const parent = items.map((_, index) => index);
        const find = (index) => {
            if (parent[index] !==
                index) {
                parent[index] =
                    find(parent[index]);
            }
            return parent[index];
        };
        const union = (first, second) => {
            const rootA = find(first);
            const rootB = find(second);
            if (rootA ===
                rootB) {
                return;
            }
            parent[rootB] =
                rootA;
        };
        for (let i = 0; i < items.length; i++) {
            for (let j = i + 1; j < items.length; j++) {
                const xy = Math.hypot(items[i].x -
                    items[j].x, items[i].y -
                    items[j].y);
                const dz = Math.abs(items[i].z -
                    items[j].z);
                if (xy <=
                    this
                        .maxNeighborDistance &&
                    dz <=
                        this.maxZDifference) {
                    union(i, j);
                }
            }
        }
        const byRoot = new Map();
        for (let index = 0; index < items.length; index++) {
            const root = find(index);
            const existing = byRoot.get(root);
            if (existing) {
                existing.push(items[index]);
            }
            else {
                byRoot.set(root, [
                    items[index],
                ]);
            }
        }
        return [
            ...byRoot.values(),
        ];
    }
    validateCluster(cluster) {
        /*
         * Din desenul analizat, un
         * ventilator fizic este reprezentat
         * exact prin trei componente CAD.
         */
        if (cluster.length !==
            3) {
            return undefined;
        }
        const xs = cluster.map((item) => item.x);
        const ys = cluster.map((item) => item.y);
        const xSpan = Math.max(...xs) -
            Math.min(...xs);
        const ySpan = Math.max(...ys) -
            Math.min(...ys);
        let axis;
        let orderedValues;
        if (xSpan <=
            this
                .alignmentTolerance &&
            ySpan >
                this
                    .alignmentTolerance) {
            axis =
                "vertical";
            orderedValues =
                [...ys].sort((a, b) => a - b);
        }
        else if (ySpan <=
            this
                .alignmentTolerance &&
            xSpan >
                this
                    .alignmentTolerance) {
            axis =
                "horizontal";
            orderedValues =
                [...xs].sort((a, b) => a - b);
        }
        else {
            return undefined;
        }
        const firstGap = orderedValues[1] -
            orderedValues[0];
        const secondGap = orderedValues[2] -
            orderedValues[1];
        if (firstGap <
            this.minGap ||
            firstGap >
                this.maxGap ||
            secondGap <
                this.minGap ||
            secondGap >
                this.maxGap) {
            return undefined;
        }
        /*
         * Tripletele reale din desen au
         * spacing uniform:
         *
         * 222/222
         * 230/230
         * 305/305
         */
        if (Math.abs(firstGap -
            secondGap) >
            this.maxGapDifference) {
            return undefined;
        }
        return {
            axis,
        };
    }
    calculateCenter(cluster) {
        return {
            x: cluster.reduce((sum, item) => sum +
                item.x, 0) /
                cluster.length,
            y: cluster.reduce((sum, item) => sum +
                item.y, 0) /
                cluster.length,
            z: cluster.reduce((sum, item) => sum +
                item.z, 0) /
                cluster.length,
        };
    }
}
//# sourceMappingURL=fan-assembly-builder.js.map