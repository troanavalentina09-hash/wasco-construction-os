function getBlockPath(entity) {
    const value = entity.metadata.blockPath;
    if (!Array.isArray(value)) {
        return [];
    }
    const result = [];
    for (const item of value) {
        if (typeof item !== "object" ||
            item === null) {
            continue;
        }
        const candidate = item;
        if (typeof candidate.id !==
            "string" ||
            typeof candidate.name !==
                "string") {
            continue;
        }
        result.push({
            id: candidate.id,
            name: candidate.name,
        });
    }
    return result;
}
function isVrvIndoorBlockName(value) {
    const name = value.toUpperCase();
    return (name.startsWith("DVM_ID_") ||
        name.includes("VRV_INDOOR") ||
        name.includes("VRV INDOOR") ||
        name.includes("VRF_INDOOR") ||
        name.includes("VRF INDOOR"));
}
function findVrvIndoorContainer(entity) {
    const path = getBlockPath(entity);
    for (let index = path.length - 1; index >= 0; index--) {
        const item = path[index];
        if (!isVrvIndoorBlockName(item.name)) {
            continue;
        }
        return {
            id: path
                .slice(0, index + 1)
                .map((part) => part.id)
                .join("/"),
            name: item.name,
        };
    }
    const parentBlockName = String(entity.metadata
        .parentBlockName ?? "");
    const parentBlockId = String(entity.metadata
        .parentBlockId ?? "");
    if (parentBlockId &&
        isVrvIndoorBlockName(parentBlockName)) {
        return {
            id: parentBlockId,
            name: parentBlockName,
        };
    }
    return undefined;
}
function classifyEntitySemantic(entity) {
    const layer = entity.layer.toUpperCase();
    const parentBlockName = String(entity.metadata
        .parentBlockName ?? "").toUpperCase();
    const blockName = typeof entity.metadata
        .blockName === "string"
        ? entity.metadata.blockName.toUpperCase()
        : "";
    const searchText = `${layer} ${parentBlockName} ${blockName}`;
    const componentSearchText = `${parentBlockName} ${blockName}`;
    const geometryEntity = entity.type === "line" ||
        entity.type === "polyline" ||
        entity.type === "arc";
    /*
     * Unele proiecte codifică sistemul în numele layerului:
     *   V57-AHU1-F-EXP
     *   V57-presurizari-T-EXP
     *
     * Cuvântul AHU din layer NU înseamnă că fiecare polilinie este un AHU.
     * Pentru geometrie liniară, aceste layere sunt tratate ca rețea de canal.
     */
    const technicalDuctLayer = /(?:AHU|CTA|PRESUR|DESFUM|SMOKE|EXHAUST|SUPPLY|RETURN|FRESH).*(?:EXP|HIDDEN|DUCT|TUB|F-|T-)|(?:EXP|HIDDEN).*(?:AHU|CTA|PRESUR|DESFUM)/i.test(layer);
    if (geometryEntity &&
        technicalDuctLayer) {
        return {
            kind: "network",
            componentType: "duct",
        };
    }
    // -----------------------------
    // ANNOTATIONS
    // -----------------------------
    if (entity.type === "text" ||
        searchText.includes("TEXT") ||
        searchText.includes("TXT")) {
        return {
            kind: "annotation",
        };
    }
    // -----------------------------
    // VRV / VRF INDOOR
    // -----------------------------
    const vrvContainer = findVrvIndoorContainer(entity);
    if (vrvContainer) {
        return {
            kind: "component",
            componentType: "vrv-indoor-unit",
            componentContainerId: vrvContainer.id,
            componentContainerName: vrvContainer.name,
        };
    }
    // -----------------------------
    // AIR TERMINALS
    // -----------------------------
    if (searchText.includes("GRILA") ||
        searchText.includes("GRILLE")) {
        return {
            kind: "component",
            componentType: "grille",
        };
    }
    if (searchText.includes("DIFUZOR") ||
        searchText.includes("DIFFUSER")) {
        return {
            kind: "component",
            componentType: "diffuser",
        };
    }
    // -----------------------------
    // DAMPERS
    // -----------------------------
    if (searchText.includes("CLAPETA") ||
        searchText.includes("DAMPER")) {
        return {
            kind: "component",
            componentType: "damper",
        };
    }
    // -----------------------------
    // PLENUMS
    // -----------------------------
    const explicitlyWithoutPlenum = searchText.includes("FARA PLENUM") ||
        searchText.includes("FĂRĂ PLENUM") ||
        searchText.includes("WITHOUT PLENUM") ||
        searchText.includes("NO PLENUM");
    if (searchText.includes("PLENUM") &&
        !explicitlyWithoutPlenum) {
        return {
            kind: "component",
            componentType: "plenum",
        };
    }
    // -----------------------------
    // FANS
    // -----------------------------
    if (searchText.includes("VENTILATOR") ||
        searchText.includes("FAN")) {
        return {
            kind: "component",
            componentType: "fan",
        };
    }
    // -----------------------------
    // AHU / CTA
    // -----------------------------
    if (componentSearchText.includes("CTA") ||
        componentSearchText.includes("AHU") ||
        componentSearchText.includes("AIR HANDLING")) {
        return {
            kind: "component",
            componentType: "ahu",
        };
    }
    // -----------------------------
    // VRV / VRF OUTDOOR
    // -----------------------------
    if (searchText.includes("VRV OUTDOOR") ||
        searchText.includes("VRF OUTDOOR") ||
        searchText.includes("DVM_OUTDOOR")) {
        return {
            kind: "component",
            componentType: "vrv-outdoor-unit",
        };
    }
    // -----------------------------
    // GENERIC COMPONENTS
    // -----------------------------
    if (searchText.includes("COMPONENT") ||
        searchText.includes("COMPONENTA")) {
        return {
            kind: "component",
            componentType: "unknown",
        };
    }
    // -----------------------------
    // DUCT NETWORK
    // -----------------------------
    const ductNetworkLayer = /(?:^|[^A-Z0-9])(?:I[-_ ]?TUBULATURA|TUBULATURA|TUBULATURI|DUCT|DUCTWORK|HVAC|VENTILATIE|VENTILAȚIE|DESFUMARE|DESFUM|PRESURIZARE|PRESUR|INTRODUCERE[-_ ]?AER|EVACUARE[-_ ]?AER|AER[-_ ]?PROASPAT|AER[-_ ]?PROASPĂT|SUPPLY[-_ ]?AIR|RETURN[-_ ]?AIR|EXHAUST[-_ ]?AIR|FRESH[-_ ]?AIR|SMOKE[-_ ]?EXTRACT)(?:$|[^A-Z0-9])/i;
    if (searchText.includes("I-TUBULATURA") ||
        layer.startsWith("DUCT-") ||
        ductNetworkLayer.test(` ${searchText} `)) {
        return {
            kind: "network",
            componentType: "duct",
        };
    }
    return {
        kind: "unknown",
    };
}
export function classifyEntity(entity) {
    const classification = classifyEntitySemantic(entity);
    const metadata = {
        ...entity.metadata,
    };
    if (classification
        .componentContainerId) {
        metadata.componentContainerId =
            classification
                .componentContainerId;
    }
    if (classification
        .componentContainerName) {
        metadata.componentContainerName =
            classification
                .componentContainerName;
    }
    return {
        ...entity,
        metadata,
        kind: classification.kind,
        componentType: classification.componentType,
    };
}
export function classifyEntities(entities) {
    return entities.map(classifyEntity);
}
//# sourceMappingURL=entity-classifier.js.map