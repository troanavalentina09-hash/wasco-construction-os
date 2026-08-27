const TEXT_TYPES = new Set(["TEXT","MTEXT","ATTRIB","ATTDEF","DIMENSION","LEADER","MLEADER"]);
const INSERT_TYPES = new Set(["INSERT"]);
const ALWAYS_PREVIEW_TYPES = new Set(["INSERT", ...TEXT_TYPES]);
const NEUTRAL_ACI = new Set([0,7,8,9,256]);
const MEP_HINT = /(?:^|[^A-Z0-9])(HVAC|DUCT|VENT|AHU|CTA|FCU|VRF|VRV|CHILLER|SAN|PLUMB|WATER|CW|HW|DHW|PIPE|PIPING|DRAIN|SEWER|CANAL|MENAJ|PLUV|CM|CB|VM|CD|CT|CP|SPR|FIRE|HYD|HIDR|STING|EL|ELEC|ELECT|POWER|LIGHT|CABLE|TRAY|DATA|CCTV|IDSAI|BMS|THERM|HEAT|RADIAT|IPAT)(?:[^A-Z0-9]|$)/i;
const ROUTE_HINT = /(?:D52[-_ ]?(?:CM|CB|CV|CDS?|CPH?|CP)|CM[_-]?POMP|COLOANE?BUC|CANAL.*VENT|VENT.*CANAL|CONDENS|PLUV|HIDROCARB|\bDN\s*\d{2,4}\b|Ø\s*\d{2,4})/i;
const SANITARY_LAYER_HINT = /^D52(?:[-_ ]|$)/i;
const SANITARY_FIXTURE_BLOCK_HINT = /^(?:MSV\d*|MSR\d*|WC\d*|L\d+|S\d+|CB\d+|REC\d*|CADA\d*|LAV\w*|SPAL\w*)$/i;
const ROUTE_GEOMETRY_TYPES = new Set(["LINE", "POLYLINE", "LWPOLYLINE", "ARC"]);
const SANITARY_ROUTE_CODES = new Set(["CM", "CB", "VM", "CD", "CP", "CT", "CMX", "CTX", "CPH", "CPX"]);
const HVAC_DOCUMENT_HINT = /(?:HVAC|VENTIL|VENTILAT|DUCT|TUBUL|CANAL.*AER|DESFUM|PRESUR|INTROD|EVAC|EXTRAC|SUPPLY|EXHAUST|FRESH.*AIR|AHU|CTA|FCU|VAV|VENTILATOR|GRIL[ĂA]|DIFUZOR|CLAPET[ĂA])/i;
const upper = (value) => String(value ?? "").trim().toUpperCase();
const finite = (value) => Number.isFinite(Number(value));

function rawProperties(entity) {
  return entity?.Properties ?? entity?.properties ?? {};
}

function layerOf(entity) {
  const p = rawProperties(entity);
  const raw = upper(entity?.Layer ?? entity?.layer ?? p.layer ?? "");
  const resolved = upper(p.resolvedLayerName ?? p.effectiveLayerName ?? p.layerName ?? "");
  // GNU LibreDWG may flatten INSERT/XREF geometry on layer 0 while still exposing
  // the resolved layer in metadata. Route takeoff must use the effective layer,
  // not the container layer.
  return (!raw || raw === "0" || raw === "BYLAYER") && resolved ? resolved : raw;
}

function sanitaryRouteFromLayer(value) {
  const layer = upper(value);
  if (!layer) return null;
  if (/D52[-_ ]?CMBUC(?:$|[_ -])|COLOANEBUC/.test(layer)) return "CB";
  if (/D52[-_ ]?CV(?:$|[_ -])|CANAL.*VENT|VENT.*CANAL/.test(layer)) return "VM";
  if (/D52[-_ ]?CM(?:POMP|POMPA)|CMPOMP/.test(layer)) return "CMX";
  if (/D52[-_ ]?CM(?:EXT|$|[_ -])/.test(layer) && !/CMBUC|CMPOMP|CM_POMP|CM-POMP/.test(layer)) return "CM";
  if (/D52[-_ ]?CDS?(?:$|[_ -])|CONDENS/.test(layer)) return "CD";
  if (/CPH.*POMP|HIDROCARB.*POMP/.test(layer)) return "CTX";
  if (/CPH|HIDROCARB/.test(layer)) return "CPH";
  if (/CPPOMP|CPX|PLUV.*POMP/.test(layer)) return "CPX";
  if (/(?:D52[^A-Z0-9]*CP[_ -]?BALC|D52[^A-Z0-9]*PLUVIAL[_ -]?BALC|D52.*BALC.*PLUV)/.test(layer)) return "CT";
  if (/D52[-_ ]?CP(?:EXT|COL|$|[_ -])|D52[-_ ]?PLUV/.test(layer)) return "CP";
  return null;
}

function inheritedOrdinaryBlockRouteGeometry(entity, effectiveLayer) {
  const p = rawProperties(entity);
  if (!p.parentBlockId || p.xrefName) return false;
  if (p.layerInheritedFromInsert === true) return true;
  const rawLayer = upper(p.rawLayerName ?? p.resolvedLayerName ?? "");
  const effectiveRoute = sanitaryRouteFromLayer(effectiveLayer);
  return Boolean(effectiveRoute && (!rawLayer || rawLayer === "0" || rawLayer === "BYLAYER"));
}

function sanitaryRouteFromLineType(entity) {
  const p = rawProperties(entity);
  const values = upper([p.routeCodeHint, p.lineTypePatternText, p.lineTypeName, p.lineType, p.lineTypeDescription].filter(Boolean).join(" "));
  const explicit = upper(p.routeCodeHint);
  if (SANITARY_ROUTE_CODES.has(explicit)) return explicit;
  for (const code of [...SANITARY_ROUTE_CODES].sort((a, b) => b.length - a.length)) {
    const token = new RegExp(`(?:^|[^A-Z0-9])${code}(?:$|[^A-Z0-9])`, "i");
    const embedded = new RegExp(`(?:^|[^A-Z])${code}(?:\\d|[^A-Z]|$)`, "i");
    if (token.test(values) || embedded.test(values)) return code;
  }
  return null;
}

/**
 * Restore the semantic identity that is sometimes lost by DWG -> DXF conversion.
 * The geometry is already present, but LibreDWG may expose it as layer 0 / BYLAYER.
 * We promote resolvedLayerName and add a deterministic routeCodeHint so the exact
 * V-CAD 2.3.8.5 takeoff engine sees the same CM/CB/VM/CT network as AutoCAD.
 */
export function hydrateCloudMepSemanticsInPlace(document) {
  if (!document || typeof document !== "object") return document;
  const collections = [document.entities, document.Entities].filter(Array.isArray);
  const diagnostics = { promotedLayers: 0, routeHints: 0, byRoute: {} };
  const seen = new Set();

  for (const rows of collections) {
    for (const entity of rows) {
      if (!entity || typeof entity !== "object" || seen.has(entity)) continue;
      seen.add(entity);
      const p = rawProperties(entity);
      const effectiveLayer = layerOf(entity);
      const rawLayer = upper(entity?.Layer ?? entity?.layer ?? "");
      if (effectiveLayer && (!rawLayer || rawLayer === "0" || rawLayer === "BYLAYER")) {
        if ("Layer" in entity || !("layer" in entity)) entity.Layer = p.resolvedLayerName ?? p.effectiveLayerName ?? effectiveLayer;
        else entity.layer = p.resolvedLayerName ?? p.effectiveLayerName ?? effectiveLayer;
        diagnostics.promotedLayers += 1;
      }

      const type = upper(entity?.Type ?? entity?.type);
      if (!ROUTE_GEOMETRY_TYPES.has(type)) continue;
      if (inheritedOrdinaryBlockRouteGeometry(entity, effectiveLayer)) {
        p.excludeFromRouteTakeoff = "ordinary-block-inherited-layer";
        p.routeGeometryEligible = false;
        continue;
      }
      const route = sanitaryRouteFromLayer(effectiveLayer) ?? sanitaryRouteFromLineType(entity);
      if (!route) continue;
      p.routeGeometryEligible = true;
      if (!SANITARY_ROUTE_CODES.has(upper(p.routeCodeHint))) p.routeCodeHint = route;
      if (!String(p.lineTypePatternText ?? "").trim()) p.lineTypePatternText = route;
      const currentLtype = upper(p.lineTypeName ?? p.lineType ?? "");
      if (!currentLtype || ["CONTINUOUS", "BYLAYER", "BYBLOCK"].includes(currentLtype)) {
        p.lineTypeName = `VCAD-${route}-CLOUD`;
        p.lineType = `VCAD-${route}-CLOUD`;
      }
      p.cloudRouteRecovery = p.cloudRouteRecovery ?? `effective-layer:${effectiveLayer || "unknown"}`;
      diagnostics.routeHints += 1;
      diagnostics.byRoute[route] = Number(diagnostics.byRoute[route] ?? 0) + 1;
    }
  }

  document.NativeImport = {
    ...(document.NativeImport ?? {}),
    cloudRouteRecovery: diagnostics,
  };
  return document;
}

function trueColorColorful(value) { if (!finite(value)) return false; const c = Number(value) >>> 0; const r=(c>>>16)&255,g=(c>>>8)&255,b=c&255; return Math.max(r,g,b)-Math.min(r,g,b)>18; }
function neutralAci(value) { if (!finite(value)) return true; const c=Math.abs(Math.trunc(Number(value))); return NEUTRAL_ACI.has(c)||c>=250; }
function entitySearchText(entity) { const p=rawProperties(entity); return [entity?.Layer,entity?.layer,p.resolvedLayerName,p.effectiveLayerName,p.routeCodeHint,entity?.Type,entity?.type,p.lineType,p.lineTypeName,p.lineTypePatternText,p.lineTypeDescription,p.text,p.contents,p.value,p.attributeValue,p.blockName,p.parentBlockName,p.xrefName].filter(Boolean).join(" "); }
function hasMepEvidence(entity) {
  const search=entitySearchText(entity);
  const layer=layerOf(entity);
  const p=entity?.Properties??entity?.properties??{};
  const block=String(p.blockName??entity?.blockName??"").trim();
  // V-CAD-ul original păstra toate layerele D52 ale instalațiilor sanitare.
  // Aici intră și obiectele sanitare din d52_ost_010 (L1/WC1/CB2/MSV1/MSR1/S1),
  // nu doar liniile CM/CB/VM/CT. Fără această regulă fallback-ul cloud vede țevile
  // dar poate elimina obiectele înainte să ajungă în motorul exact 2.3.8.5.
  if (SANITARY_LAYER_HINT.test(layer)) return true;
  if (SANITARY_FIXTURE_BLOCK_HINT.test(block) && /(?:SAN|D52|PLUMB|CANAL|MENAJ|PLUV)/i.test(search)) return true;
  return ROUTE_HINT.test(search)||MEP_HINT.test(search);
}

function likelyHvacDocument(document, all) {
  const name = String(document?.Name ?? document?.name ?? "");
  if (HVAC_DOCUMENT_HINT.test(name)) return true;

  let hits = 0;
  for (const entity of all) {
    if (!entity || typeof entity !== "object") continue;
    if (!HVAC_DOCUMENT_HINT.test(entitySearchText(entity))) continue;
    hits += 1;
    if (hits >= 2) return true;
  }
  return false;
}

/** Broad candidate logic retained for normal-size drawings. */
export function isAnalyticalCandidate(entity) {
  if (!entity || typeof entity !== "object") return false;
  const type=upper(entity.Type??entity.type);
  const p=entity.Properties??entity.properties??{};
  const ltype=upper(p.lineTypeName??p.lineType??"");
  const pattern=String(p.lineTypePatternText??"").trim();
  if (hasMepEvidence(entity)) return true;
  if (TEXT_TYPES.has(type) || INSERT_TYPES.has(type)) return true;
  if (pattern) return true;
  if (ltype && !["CONTINUOUS","BYLAYER","BYBLOCK"].includes(ltype)) return true;
  if (trueColorColorful(p.trueColor)) return true;
  if (finite(p.colorIndex)&&!neutralAci(p.colorIndex)) return true;
  return false;
}

function strictAnalyticalCandidates(all) {
  // First pass identifies layers that actually contain MEP evidence. Keeping the
  // whole hinted layer preserves topology without admitting every architectural
  // dashed/colored line into the analytical engine.
  const hintedLayers = new Set();
  for (const entity of all) {
    if (!hasMepEvidence(entity)) continue;
    const layer = layerOf(entity);
    if (layer) hintedLayers.add(layer);
  }

  const strict = [];
  for (const entity of all) {
    if (!entity || typeof entity !== "object") continue;
    const layer = layerOf(entity);
    const type = upper(entity.Type??entity.type);
    if (hasMepEvidence(entity) || (layer && hintedLayers.has(layer))) {
      strict.push(entity);
      continue;
    }
    // A text/block without MEP evidence is useful for visual context, not for
    // route analysis. It will still be eligible for the preview stream below.
    if ((TEXT_TYPES.has(type) || INSERT_TYPES.has(type)) && layer && hintedLayers.has(layer)) strict.push(entity);
  }
  return { strict, hintedLayers };
}

function deterministicSubset(rows, limit) {
  if (rows.length <= limit) return rows;
  const result = [];
  const stride = rows.length / limit;
  for (let i = 0; i < limit; i += 1) result.push(rows[Math.min(rows.length - 1, Math.floor(i * stride))]);
  return result;
}

function deterministicPreviewSample(all, analytical, limit) {
  if (all.length<=limit) return all;
  const analyticalSet=new Set(analytical), keep=[], seen=new Set();
  const push=(entity)=>{ if(!entity||seen.has(entity)||keep.length>=limit)return; seen.add(entity); keep.push(entity); };
  for(const entity of deterministicSubset(analytical, Math.min(analytical.length, Math.floor(limit*0.68)))) push(entity);
  for(const entity of all){ const type=upper(entity?.Type??entity?.type); if(ALWAYS_PREVIEW_TYPES.has(type) && hasMepEvidence(entity)) push(entity); }
  const remaining=Math.max(0,limit-keep.length);
  if (!remaining) return keep;
  const background=[];
  for(const entity of all){ if(analyticalSet.has(entity)||seen.has(entity))continue; background.push(entity); }
  for(const entity of deterministicSubset(background, remaining)) push(entity);
  return keep;
}

export function splitLibreDwgStreamsInPlace(document, options={}) {
  if(!document||typeof document!=="object") return document;
  hydrateCloudMepSemanticsInPlace(document);
  const sourceKey = Array.isArray(document.entities) ? "entities" : (Array.isArray(document.Entities) ? "Entities" : null);
  const all = sourceKey ? document[sourceKey] : [];
  const broad=[];
  for(const entity of all) if(isAnalyticalCandidate(entity)) broad.push(entity);

  const configuredAnalytical = Number(options.analyticalLimit ?? process.env.VCAD_ANALYTICAL_ENTITY_LIMIT ?? 120000);
  const analyticalLimit = Math.max(20000, Math.min(140000, Number.isFinite(configuredAnalytical) ? configuredAnalytical : 120000));
  const configuredHvacFullModel = Number(options.hvacFullModelLimit ?? process.env.VCAD_HVAC_FULL_MODEL_ENTITY_LIMIT ?? 60000);
  const hvacFullModelLimit = Math.max(10000, Math.min(80000, Number.isFinite(configuredHvacFullModel) ? configuredHvacFullModel : 60000));
  const hvacEvidence = likelyHvacDocument(document, all);
  const keepFullHvacModel = hvacEvidence && all.length <= Math.min(analyticalLimit, hvacFullModelLimit);

  // HVAC duct pieces are geometry-first. A neutral CONTINUOUS layer can carry
  // the two physical duct boundaries while only the nearby A×B text contains
  // explicit MEP semantics. Filtering those boundary lines out makes centerlines,
  // straight duct pieces and elbows/tees disappear. For normal-size HVAC plans,
  // keep the complete model geometry and let the existing HVAC discovery guards
  // (annotation proximity, architectural-layer rejection, generic-layer budget)
  // decide what is actually ductwork.
  let analytical = keepFullHvacModel ? all : broad;
  let filterMode = keepFullHvacModel ? "hvac-full-model-under-budget-v3" : "broad-v2";
  let hintedLayerCount=0;

  // Adaptive safety guard for very large/model-heavy drawings. The previous
  // cloud filter could classify nearly the entire ModelSpace as analytical when
  // a file used many custom linetypes/colors; 300k+ entities then blocked the
  // Node event loop and could restart the Railway process.
  if (!keepFullHvacModel && broad.length > analyticalLimit) {
    const { strict, hintedLayers } = strictAnalyticalCandidates(all);
    hintedLayerCount=hintedLayers.size;
    if (strict.length > 0) {
      analytical = strict.length > analyticalLimit ? deterministicSubset(strict, analyticalLimit) : strict;
      filterMode = strict.length > analyticalLimit ? "mep-layer-strict-capped-v2" : "mep-layer-strict-v2";
    } else {
      analytical = deterministicSubset(broad, analyticalLimit);
      filterMode = "broad-safety-cap-v2";
    }
  }

  const configuredPreview=Number(options.previewLimit??process.env.VCAD_PREVIEW_ENTITY_LIMIT??60000);
  const previewLimit=Math.max(15000,Math.min(80000,Number.isFinite(configuredPreview)?configuredPreview:60000));
  const preview=deterministicPreviewSample(all,analytical,previewLimit);

  if (sourceKey === "entities") {
    document.entities = analytical;
    document.previewEntities = preview;
    delete document.Entities;
    delete document.PreviewEntities;
  } else {
    document.Entities = analytical;
    document.PreviewEntities = preview;
    delete document.entities;
    delete document.previewEntities;
  }
  document.NativeImport={
    ...(document.NativeImport??{}),
    rawModelEntityCount:all.length,
    broadAnalyticalEntityCount:broad.length,
    modelEntityCount:analytical.length,
    previewEntityCount:preview.length,
    filteredBackgroundCount:Math.max(0,all.length-analytical.length),
    analyticalFilter:filterMode,
    analyticalBudget:analyticalLimit,
    previewBudget:previewLimit,
    hintedLayerCount,
    hvacEvidence,
    hvacFullModelRetained: keepFullHvacModel,
    hvacFullModelLimit,
  };
  return document;
}
