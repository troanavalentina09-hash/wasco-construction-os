import { ComponentBuilder, } from "./component-builder.js";
const DEFAULT_CONFIG = {
    minimumCoreThicknessMm: 120,
    maximumCoreThicknessMm: 180,
    minimumBodyDistanceMm: 100,
    maximumBodyDistanceMm: 400,
    alignmentToleranceMm: 40,
    symmetryToleranceMm: 50,
};
export class FanComponentAssemblyBuilder {
    componentBuilder;
    config;
    constructor(config = {}, componentBuilder = new ComponentBuilder()) {
        this.componentBuilder = componentBuilder;
        this.config = {
            ...DEFAULT_CONFIG,
            ...config,
        };
    }
    build(components) {
        const fanComponents = components.filter((component) => component.type ===
            "fan");
        const usedComponentIds = new Set();
        const assemblies = [];
        const cores = fanComponents.filter((component) => this.isFanCore(component));
        for (const core of cores) {
            if (usedComponentIds.has(core.id)) {
                continue;
            }
            const assembly = this.buildAssembly(core, fanComponents, usedComponentIds);
            if (!assembly) {
                continue;
            }
            assemblies.push(assembly);
            for (const sourceId of assembly
                .sourceComponentIds) {
                usedComponentIds.add(sourceId);
            }
        }
        if (assemblies.length === 0) {
            return components;
        }
        const assemblyBySourceId = new Map();
        for (const assembly of assemblies) {
            for (const sourceId of assembly
                .sourceComponentIds) {
                assemblyBySourceId.set(sourceId, assembly);
            }
        }
        const emittedAssemblies = new Set();
        const result = [];
        for (const component of components) {
            const assembly = assemblyBySourceId.get(component.id);
            if (!assembly) {
                result.push(component);
                continue;
            }
            if (emittedAssemblies.has(assembly.component.id)) {
                continue;
            }
            emittedAssemblies.add(assembly.component.id);
            result.push(assembly.component);
        }
        return result;
    }
    buildAssembly(core, fanComponents, usedComponentIds) {
        const axis = this.assemblyAxis(core);
        const candidates = fanComponents
            .filter((component) => component.id !==
            core.id &&
            !usedComponentIds.has(component.id) &&
            !this.isFanCore(component) &&
            this.sharesLayer(core, component))
            .map((component) => this.bodyCandidate(core, component, axis))
            .filter((candidate) => candidate !==
            undefined);
        const negative = this.bestCandidate(candidates.filter((candidate) => candidate
            .signedDistanceMm <
            0));
        const positive = this.bestCandidate(candidates.filter((candidate) => candidate
            .signedDistanceMm >
            0));
        if (!negative ||
            !positive) {
            return undefined;
        }
        const negativeDistance = Math.abs(negative
            .signedDistanceMm);
        const positiveDistance = Math.abs(positive
            .signedDistanceMm);
        if (Math.abs(negativeDistance -
            positiveDistance) >
            this.config
                .symmetryToleranceMm) {
            return undefined;
        }
        const sourceComponents = [
            negative.component,
            core,
            positive.component,
        ];
        const entities = this.uniqueEntities(sourceComponents);
        const component = this.componentBuilder.build(entities);
        component.type = "fan";
        component.connectors =
            sourceComponents.flatMap((source) => source.connectors);
        component.metadata = {
            ...component.metadata,
            assemblyKind: "fan-three-part-symbol",
            assemblyAxis: axis,
            sourceComponentIds: sourceComponents.map((source) => source.id),
            coreComponentId: core.id,
        };
        return {
            component,
            sourceComponentIds: sourceComponents.map((source) => source.id),
        };
    }
    isFanCore(component) {
        const minorDimension = Math.min(component.geometry.width, component.geometry.height);
        const containsEllipse = component.entities.some((entity) => entity.type ===
            "ellipse");
        return (containsEllipse &&
            minorDimension >=
                this.config
                    .minimumCoreThicknessMm &&
            minorDimension <=
                this.config
                    .maximumCoreThicknessMm);
    }
    assemblyAxis(core) {
        return (core.geometry.width <=
            core.geometry.height)
            ? "horizontal"
            : "vertical";
    }
    bodyCandidate(core, component, axis) {
        const coreCenter = core.geometry.center;
        const componentCenter = component.geometry.center;
        const signedDistanceMm = axis === "horizontal"
            ? componentCenter.x -
                coreCenter.x
            : componentCenter.y -
                coreCenter.y;
        const distanceMm = Math.abs(signedDistanceMm);
        const alignmentErrorMm = axis === "horizontal"
            ? Math.abs(componentCenter.y -
                coreCenter.y)
            : Math.abs(componentCenter.x -
                coreCenter.x);
        if (distanceMm <
            this.config.minimumBodyDistanceMm ||
            distanceMm >
                this.config.maximumBodyDistanceMm ||
            alignmentErrorMm >
                this.config.alignmentToleranceMm) {
            return undefined;
        }
        return {
            component,
            signedDistanceMm,
            alignmentErrorMm,
        };
    }
    bestCandidate(candidates) {
        return candidates
            .slice()
            .sort((first, second) => {
            const alignmentDifference = first.alignmentErrorMm -
                second.alignmentErrorMm;
            if (alignmentDifference !== 0) {
                return alignmentDifference;
            }
            return (Math.abs(first.signedDistanceMm) -
                Math.abs(second.signedDistanceMm));
        })[0];
    }
    sharesLayer(first, second) {
        const firstLayers = new Set(first.entities.map((entity) => entity.layer));
        return second.entities.some((entity) => firstLayers.has(entity.layer));
    }
    uniqueEntities(components) {
        const byId = new Map();
        for (const component of components) {
            for (const entity of component.entities) {
                byId.set(entity.id, entity);
            }
        }
        return [
            ...byId.values(),
        ];
    }
}
//# sourceMappingURL=fan-component-assembly-builder.js.map