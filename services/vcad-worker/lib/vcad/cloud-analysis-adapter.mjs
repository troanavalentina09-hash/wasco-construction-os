function pointInPlace(point) {
  if (!point || typeof point !== "object") return { x: 0, y: 0, z: 0 };
  if ("x" in point || "y" in point || "z" in point) return point;
  point.x = Number(point.X ?? 0);
  point.y = Number(point.Y ?? 0);
  point.z = Number(point.Z ?? 0);
  delete point.X;
  delete point.Y;
  delete point.Z;
  return point;
}

function entityInPlace(entity) {
  if (!entity || typeof entity !== "object") return null;

  if (!Array.isArray(entity.points)) {
    const sourcePoints = Array.isArray(entity.Points) ? entity.Points : [];
    entity.points = sourcePoints;
    for (let index = 0; index < sourcePoints.length; index += 1) {
      sourcePoints[index] = pointInPlace(sourcePoints[index]);
    }
  }

  entity.id = String(entity.id ?? entity.Id ?? "");
  entity.type = String(entity.type ?? entity.Type ?? "unknown").toLowerCase();
  entity.layer = String(entity.layer ?? entity.Layer ?? "0");
  entity.properties = entity.properties ?? entity.Properties ?? {};

  delete entity.Id;
  delete entity.Type;
  delete entity.Layer;
  delete entity.Points;
  delete entity.Properties;
  return entity;
}

function entityArrayInPlace(value) {
  const items = Array.isArray(value) ? value : [];
  let write = 0;
  for (let read = 0; read < items.length; read += 1) {
    const entity = entityInPlace(items[read]);
    if (entity) items[write++] = entity;
  }
  items.length = write;
  return items;
}

function layoutArray(value) {
  const layouts = Array.isArray(value) ? value : [];
  return layouts.map((layout) => ({
    name: String(layout?.name ?? layout?.Name ?? ""),
    tabOrder: layout?.tabOrder ?? layout?.TabOrder,
    viewports: (Array.isArray(layout?.viewports)
      ? layout.viewports
      : (Array.isArray(layout?.Viewports) ? layout.Viewports : []))
      .map((viewport) => ({
        id: String(viewport?.id ?? viewport?.Id ?? ""),
        name: viewport?.name ?? viewport?.Name,
        number: viewport?.number ?? viewport?.Number,
        layoutName: String(
          viewport?.layoutName ?? viewport?.LayoutName ?? layout?.name ?? layout?.Name ?? "",
        ),
        modelBounds: viewport?.modelBounds ?? (viewport?.ModelBounds ? {
          minX: Number(viewport.ModelBounds.MinX ?? 0),
          minY: Number(viewport.ModelBounds.MinY ?? 0),
          maxX: Number(viewport.ModelBounds.MaxX ?? 0),
          maxY: Number(viewport.ModelBounds.MaxY ?? 0),
        } : undefined),
        paperCenterX: viewport?.paperCenterX ?? viewport?.PaperCenterX,
        paperCenterY: viewport?.paperCenterY ?? viewport?.PaperCenterY,
        paperWidth: viewport?.paperWidth ?? viewport?.PaperWidth,
        paperHeight: viewport?.paperHeight ?? viewport?.PaperHeight,
        viewCenterX: viewport?.viewCenterX ?? viewport?.ViewCenterX,
        viewCenterY: viewport?.viewCenterY ?? viewport?.ViewCenterY,
        viewTargetX: viewport?.viewTargetX ?? viewport?.ViewTargetX,
        viewTargetY: viewport?.viewTargetY ?? viewport?.ViewTargetY,
        viewTargetZ: viewport?.viewTargetZ ?? viewport?.ViewTargetZ,
        viewHeight: viewport?.viewHeight ?? viewport?.ViewHeight,
        viewWidth: viewport?.viewWidth ?? viewport?.ViewWidth,
        twistAngle: viewport?.twistAngle ?? viewport?.TwistAngle,
        customScale: viewport?.customScale ?? viewport?.CustomScale,
        locked: viewport?.locked ?? viewport?.Locked,
      })),
  }));
}

/**
 * Convert the AutoCAD-bridge-shaped object returned by normalizeLibreDwgDatabase
 * into the RawCadDocument contract expected by VcadAnalysisService WITHOUT a
 * JSON stringify/parse round-trip. The conversion mutates large entity/point
 * objects in place to keep the peak memory low on Vercel Fluid Compute.
 */
export function toAnalysisDrawingInPlace(document) {
  if (!document || typeof document !== "object") {
    throw new Error("Documentul CAD normalizat este invalid.");
  }

  const sourceEntities = document.entities ?? document.Entities;
  const entities = entityArrayInPlace(sourceEntities);
  const previewSource = document.previewEntities ?? document.PreviewEntities ?? sourceEntities;
  const previewEntities = previewSource === sourceEntities
    ? entities
    : entityArrayInPlace(previewSource);
  const paperSpaceEntities = entityArrayInPlace(
    document.paperSpaceEntities ?? document.PaperSpaceEntities,
  );
  const layouts = layoutArray(document.layouts ?? document.Layouts);

  document.name = String(document.name ?? document.Name ?? "drawing.dwg");
  document.entities = entities;
  document.previewEntities = previewEntities;
  document.paperSpaceEntities = paperSpaceEntities;
  document.layouts = layouts;

  delete document.Name;
  delete document.Entities;
  delete document.PreviewEntities;
  delete document.PaperSpaceEntities;
  delete document.Layouts;
  return document;
}
