const chunk = (rows, size = 500) => Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, (i + 1) * size));

async function insertChunks(supabase, table, rows) {
  for (const batch of chunk(rows)) {
    if (!batch.length) continue;
    const { error } = await supabase.from(table).insert(batch);
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

export async function persistAnalysis({ supabase, job, drawing, analysis, normalized = null, parserInfo = {}, previewSvg, parserWarnings = [], mainEntry = null, cadEntries = [], cadViewerArtifact = null }) {
  const base = `${drawing.company_id}/${drawing.project_id}/cad-results/${drawing.id}/${job.id}`;
  const normalizedPath = normalized ? `${base}/normalized.vcad.json` : null;
  const analysisPath = `${base}/analysis.json`;
  const previewPath = `${base}/preview.svg`;

  // Serialize and upload one artifact at a time. Do not construct an array that
  // keeps multiple large JSON strings alive simultaneously.
  if (normalizedPath && normalized) {
    const normalizedBody = JSON.stringify(normalized);
    const { error } = await supabase.storage.from("project-files").upload(normalizedPath, normalizedBody, { contentType: "application/json", upsert: true });
    if (error) throw new Error(`Storage ${normalizedPath}: ${error.message}`);
  }

  {
    const analysisBody = JSON.stringify(analysis);
    const { error } = await supabase.storage.from("project-files").upload(analysisPath, analysisBody, { contentType: "application/json", upsert: true });
    if (error) throw new Error(`Storage ${analysisPath}: ${error.message}`);
  }
  {
    const { error } = await supabase.storage.from("project-files").upload(previewPath, previewSvg, { contentType: "image/svg+xml", upsert: true });
    if (error) throw new Error(`Storage ${previewPath}: ${error.message}`);
  }

  const warnings = [...new Set([...(analysis.warnings ?? []), ...parserWarnings])];
  const parserVersion = parserInfo?.parserVersion ?? parserInfo?.engine ?? null;
  const { data: result, error: resultError } = await supabase.from("cad_analysis_results").insert({
    company_id: drawing.company_id,
    project_id: drawing.project_id,
    drawing_id: drawing.id,
    job_id: job.id,
    engine: "libredwg-cloud",
    parser_version: parserVersion ? String(parserVersion) : null,
    vcad_version: job.vcad_version ?? "2.3.8.5",
    summary: analysis.summary ?? {},
    title_block: analysis.titleBlock ?? {},
    warnings,
    exact_trace_summary: analysis.exactTrace?.summary ?? null,
    normalized_storage_path: normalizedPath,
    analysis_storage_path: analysisPath,
    preview_storage_path: previewPath,
    bom_count: analysis.bom?.length ?? 0,
    review_count: analysis.reviewItems?.length ?? 0,
    unresolved_count: analysis.unresolved?.length ?? 0,
    generated_at: analysis.generatedAt ?? new Date().toISOString(),
  }).select("id").single();
  if (resultError || !result) throw new Error(`cad_analysis_results: ${resultError?.message ?? "insert failed"}`);

  const common = { company_id: drawing.company_id, project_id: drawing.project_id, drawing_id: drawing.id, result_id: result.id };
  await insertChunks(supabase, "cad_bom_items", (analysis.bom ?? []).map((item) => ({
    ...common, external_id: item.id, discipline: item.discipline ?? null, category: item.category ?? "other",
    code: item.code ?? "UNKNOWN", description: item.description ?? item.code ?? "Element V-CAD",
    parameters_text: item.parameters ?? null, quantity: Number(item.quantity ?? 0), unit: item.unit ?? "buc",
    confidence: Number.isFinite(Number(item.confidence)) ? Number(item.confidence) : null,
    resolution_status: item.status ?? null, source_ids: item.sourceIds ?? [], review_item_ids: item.reviewItemIds ?? [],
  })));
  await insertChunks(supabase, "cad_review_items", (analysis.reviewItems ?? []).map((item) => ({
    ...common, external_id: item.id, category: item.category ?? "unresolved", discipline: item.discipline ?? null,
    source_id: item.sourceId ?? null, code: item.code ?? null, label: item.label ?? item.code ?? "Element de verificat",
    system_id: item.systemId ?? null, x: Number.isFinite(Number(item.x)) ? Number(item.x) : null,
    y: Number.isFinite(Number(item.y)) ? Number(item.y) : null,
    confidence: Number.isFinite(Number(item.confidence)) ? Number(item.confidence) : null,
    resolution_status: item.status ?? null, default_decision: item.defaultDecision ?? null,
    parameters: item.parameters ?? {}, evidence: item.evidence ?? [], source_ids: item.sourceIds ?? [],
  })));
  await insertChunks(supabase, "cad_unresolved_items", (analysis.unresolved ?? []).map((item) => ({
    ...common, external_id: item.id, category: item.category ?? "discipline", discipline: item.discipline ?? null,
    system_id: item.systemId ?? null, description: item.description ?? "Element nerezolvat", source_ids: item.sourceIds ?? [],
  })));

  await supabase.from("cad_drawings").update({
    status: "ready", main_entry: mainEntry ?? drawing.main_entry ?? null,
    metadata: {
      ...(drawing.metadata ?? {}),
      cadEntries,
      parserEngine: parserInfo?.engine ?? null,
      parserWarnings,
      ...(cadViewerArtifact ? { cadViewerArtifact } : {}),
    },
    updated_at: new Date().toISOString(),
  }).eq("id", drawing.id);

  return { resultId: result.id, normalizedPath, analysisPath, previewPath };
}
