import http from "node:http";
import { createClient } from "@supabase/supabase-js";
import { VcadAnalysisService } from "./lib/vcad/cloud-packages/cad-import/dist/application/vcad-analysis-service.js";
import { parseCadSource } from "./lib/vcad/cloud-cad-parser.mjs";
import { splitLibreDwgStreamsInPlace } from "./lib/vcad/cloud-stream-separator.mjs";
import { inferDrawingUnitFromGeometry, applyDrawingUnitOverride } from "./lib/vcad/cloud-vendor/cad-native-importer.js";
import { toAnalysisDrawingInPlace } from "./lib/vcad/cloud-analysis-adapter.mjs";
import { renderPreviewSvg } from "./lib/vcad/cloud-render-preview.mjs";
import { persistAnalysis } from "./lib/vcad/cloud-persist-result.mjs";
import { applyLearningToAnalysis } from "./lib/vcad/cloud-learning-engine.mjs";
import { compressCadViewerDxf } from "./lib/vcad/cloud-viewer-artifact.mjs";

const VCAD_RUNTIME_VERSION = "2.3.8.5+cloud-primary+cad-viewer-gzip+full-plan-fitting-reconciliation-v20+multi-discipline-rescue-v1";
const WORKER_KIND = "railway-vcad-cloud-primary";
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const STORAGE_BUCKET = process.env.VCAD_STORAGE_BUCKET || "project-files";
const WORKER_ID = process.env.VCAD_WORKER_ID || `railway-vcad-${process.pid}`;
const POLL_MS = Math.max(1000, Number(process.env.VCAD_POLL_MS || 2500));
const STALE_MS = Math.max(120000, Number(process.env.VCAD_STALE_MS || 600000));
const MAX_INPUT_MB = Math.max(10, Number(process.env.VCAD_MAX_INPUT_MB || 250));

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("SUPABASE_URL și SUPABASE_SERVICE_ROLE_KEY sunt obligatorii.");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const analysisService = new VcadAnalysisService();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let state = {
  status: "starting",
  currentJobId: null,
  lastJobId: null,
  lastError: null,
  lastSeenAt: new Date().toISOString(),
  completed: 0,
};

async function workerHeartbeat(extra = {}) {
  state = { ...state, ...extra, lastSeenAt: new Date().toISOString() };
  try {
    await supabase.from("cad_workers").upsert({
      id: WORKER_ID,
      worker_kind: WORKER_KIND,
      status: state.status,
      vcad_version: VCAD_RUNTIME_VERSION,
      current_job_id: state.currentJobId,
      last_seen_at: state.lastSeenAt,
      metadata: {
        completed: state.completed,
        lastJobId: state.lastJobId,
        lastError: state.lastError,
        pid: process.pid,
        node: process.version,
        cloudPrimary: true,
        exactJsonCompatible: true,
      },
      updated_at: state.lastSeenAt,
    }, { onConflict: "id" });
  } catch {
    // Heartbeat must never stop the worker loop.
  }
}

async function recoverStaleJobs() {
  const cutoff = new Date(Date.now() - STALE_MS).toISOString();
  const { data, error } = await supabase
    .from("cad_analysis_jobs")
    .select("id,drawing_id,attempt,max_attempts,heartbeat_at,claimed_by")
    .eq("status", "processing")
    .lt("heartbeat_at", cutoff)
    .limit(20);
  if (error) throw error;

  for (const job of data ?? []) {
    const exhausted = Number(job.attempt ?? 0) >= Number(job.max_attempts ?? 3);
    const now = new Date().toISOString();
    await supabase.from("cad_analysis_jobs").update(exhausted ? {
      status: "failed",
      claimed_by: null,
      claimed_at: null,
      completed_at: now,
      error_message: `Worker întrerupt după ${job.attempt} încercări.`,
      updated_at: now,
    } : {
      status: "queued",
      claimed_by: null,
      claimed_at: null,
      heartbeat_at: null,
      updated_at: now,
    }).eq("id", job.id).eq("status", "processing");

    await supabase.from("cad_drawings")
      .update({ status: exhausted ? "failed" : "queued", updated_at: now })
      .eq("id", job.drawing_id);
  }
}

async function claimJob() {
  const { data: candidates, error } = await supabase
    .from("cad_analysis_jobs")
    .select("id,drawing_id,company_id,project_id,status,engine,engine_version,vcad_version,attempt,max_attempts,options,created_at,started_at,cad_drawings(*)")
    .eq("status", "queued")
    .order("created_at", { ascending: true })
    .limit(5);
  if (error) throw error;

  for (const candidate of candidates ?? []) {
    const now = new Date().toISOString();
    const nextAttempt = Number(candidate.attempt ?? 0) + 1;
    const exact = candidate.engine === "vcad-exact-autocad" || Boolean(candidate.options?.exactVcad);
    const { data, error: claimError } = await supabase.from("cad_analysis_jobs").update({
      status: "processing",
      claimed_by: WORKER_ID,
      claimed_at: now,
      heartbeat_at: now,
      started_at: candidate.started_at ?? now,
      attempt: nextAttempt,
      engine_version: exact ? "autocad-core-console-local:vcad-2.3.8.5" : "libredwg-native-0.14:railway",
      updated_at: now,
      error_message: null,
    }).eq("id", candidate.id).eq("status", "queued").select("id").maybeSingle();
    if (claimError) throw claimError;
    if (data) return { ...candidate, attempt: nextAttempt };
  }
  return null;
}

async function markStage(job, stage, extra = {}) {
  const now = new Date().toISOString();
  job.options = { ...(job.options ?? {}), runtimeStage: stage, ...extra };
  await supabase.from("cad_analysis_jobs")
    .update({ heartbeat_at: now, updated_at: now, options: job.options })
    .eq("id", job.id)
    .eq("status", "processing");
  await workerHeartbeat({ status: "processing", currentJobId: job.id });
}

function drawingRecord(job) {
  return Array.isArray(job.cad_drawings) ? job.cad_drawings[0] : job.cad_drawings;
}

function exactJsonStats(rawJson) {
  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch (error) {
    throw new Error(`V-CAD JSON exact invalid: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!parsed || typeof parsed !== "object") throw new Error("V-CAD JSON exact nu conține un document valid.");
  const entities = Array.isArray(parsed.Entities) ? parsed.Entities : (Array.isArray(parsed.entities) ? parsed.entities : null);
  if (!entities) throw new Error("V-CAD JSON exact nu conține Entities/entități.");
  const preview = Array.isArray(parsed.PreviewEntities)
    ? parsed.PreviewEntities
    : (Array.isArray(parsed.previewEntities) ? parsed.previewEntities : entities);
  return { parsed, rawCount: entities.length, previewCount: preview.length };
}

async function applyLearning(job, drawing, analysis) {
  await markStage(job, "vcad-learning");
  const learning = await applyLearningToAnalysis({ supabase, companyId: drawing.company_id, analysis });
  job.options = {
    ...(job.options ?? {}),
    learningPatterns: learning.patterns,
    learningPredictions: learning.predictions,
    learningAutoApplied: learning.autoApplied,
  };
  await markStage(job, "preview", {
    learningPatterns: learning.patterns,
    learningPredictions: learning.predictions,
    learningAutoApplied: learning.autoApplied,
  });
  return learning;
}

async function processExactVcadJson(job, drawing, input) {
  await markStage(job, "vcad-exact-json", {
    nativeDecoder: "AutoCAD-Core-Console",
    cloudProfile: "vcad-exact-autocad-2.3.8.5",
  });
  const rawJson = input.toString("utf8");
  const stats = exactJsonStats(rawJson);

  await markStage(job, "vcad-analysis", {
    rawEntityCount: stats.rawCount,
    entityCount: stats.rawCount,
    previewEntityCount: stats.previewCount,
    cloudProfile: "vcad-exact-autocad-2.3.8.5",
    nativeDecoder: "AutoCAD-Core-Console",
    exactVcad: true,
  });

  // This is the exact V-CAD 2.3.8.5 contract: AutoCAD bridge JSON ->
  // VcadAnalysisService.analyzeJson(). No cloud re-normalization, no entity
  // sampling and no unit re-interpretation are allowed on this path.
  const analysis = analysisService.analyzeJson(rawJson);
  await applyLearning(job, drawing, analysis);
  const previewSvg = renderPreviewSvg(analysis.preview, drawing.file_name);

  await markStage(job, "persist", { cloudProfile: "vcad-exact-autocad-2.3.8.5" });
  const result = await persistAnalysis({
    supabase,
    job,
    drawing,
    analysis,
    normalized: null,
    parserInfo: {
      engine: "AutoCAD Core Console",
      parserVersion: "V-CAD AutoCAD Bridge 2.3.8.5",
      resultEngine: "vcad-exact-autocad",
    },
    previewSvg,
    parserWarnings: [],
    mainEntry: null,
    cadEntries: [drawing.file_name],
  });

  return { result, rawCount: stats.rawCount, entityCount: stats.rawCount, previewCount: stats.previewCount, profile: "exact" };
}

function explicitDrawingUnit(value) {
  const unit = String(value ?? "").trim().toLowerCase();
  return unit && !["auto", "unspecified", "unknown", "0"].includes(unit) ? unit : null;
}

async function uploadCadViewerDxf(job, drawing, dxfText) {
  if (!dxfText) return null;
  const base = `${drawing.company_id}/${drawing.project_id}/cad-results/${drawing.id}/${job.id}`;
  const artifact = await compressCadViewerDxf(dxfText);
  if (!artifact) return null;

  // Supabase Free has a 50 MB global object limit. Keep each standard-upload
  // part below 6 MB as recommended by Storage, independent of total DXF size.
  const paths = [];
  try {
    for (let index = 0; index < artifact.chunks.length; index += 1) {
      const path = `${base}/viewer.dxf.gz.part-${String(index).padStart(3, "0")}`;
      const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, artifact.chunks[index], {
        contentType: "application/gzip",
        cacheControl: "3600",
        upsert: true,
      });
      if (error) throw new Error(`Storage ${path}: ${error.message}`);
      paths.push(path);
    }
  } catch (error) {
    if (paths.length) await supabase.storage.from(STORAGE_BUCKET).remove(paths).catch(() => undefined);
    throw error;
  }

  return {
    format: artifact.format,
    paths,
    originalBytes: artifact.originalBytes,
    compressedBytes: artifact.compressedBytes,
    partCount: paths.length,
  };
}

function enforceCloudQuantitySanity(normalized, analysis) {
  const routeHints = Number(normalized?.NativeImport?.cloudRouteRecovery?.routeHints ?? 0);
  const unitStatus = String(normalized?.NativeImport?.unitStatus ?? "unknown").toLowerCase();
  const sanitaryLinearM = (analysis?.bom ?? [])
    .filter((row) => row?.unit === "m" && String(row?.code ?? "").startsWith("SAN-"))
    .reduce((sum, row) => sum + Number(row?.quantity ?? 0), 0);

  // A building plan with dozens of positively identified CM/CB/VM/CT route
  // entities cannot legitimately total only a few centimetres. If INSUNITS=0
  // stayed unresolved, fail loudly instead of persisting a technically valid but
  // physically impossible BOM (the exact failure seen on win_IC03_P_01.dwg).
  if (routeHints >= 20 && unitStatus === "unknown" && sanitaryLinearM < 1) {
    throw new Error(
      `Unitatea desenului nu a putut fi stabilită sigur: ${routeHints} trasee MEP au doar ${sanitaryLinearM.toFixed(3)} m total. ` +
      "Reîncarcă desenul și alege explicit m/mm/cm; WASCO nu va publica aceste cantități neverosimile.",
    );
  }
}

async function processCloudCad(job, drawing, input) {
  await markStage(job, "libredwg-native", { nativeDecoder: "dwgread-0.14" });
  const nativeHeartbeat = setInterval(() => {
    markStage(job, "libredwg-native", {
      nativeDecoder: "dwgread-0.14",
      nativeAliveAt: new Date().toISOString(),
    }).catch(() => {});
  }, 15000);

  const requestedDrawingUnit = explicitDrawingUnit(job.options?.drawingUnit ?? drawing.metadata?.drawingUnit ?? null);
  let parsed;
  try {
    parsed = await parseCadSource({
      buffer: input,
      fileName: drawing.file_name,
      sourceFormat: drawing.source_format,
      mainEntry: drawing.main_entry,
      drawingUnit: requestedDrawingUnit,
    });
  } finally {
    clearInterval(nativeHeartbeat);
  }

  // Persist the complete DXF produced by LibreDWG before analytical filtering.
  // The browser CAD viewer uses this artifact directly, so what the user sees is
  // the real vector drawing (layers/colors/text/entities), not our sampled SVG.
  let cadViewerArtifact = null;
  try {
    cadViewerArtifact = await uploadCadViewerDxf(job, drawing, parsed.viewerDxfText);
  } catch (viewerError) {
    parsed.warnings = [
      ...(parsed.warnings ?? []),
      `CAD viewer artifact: ${viewerError instanceof Error ? viewerError.message : String(viewerError)}`,
    ];
  }
  parsed.viewerDxfText = null;

  splitLibreDwgStreamsInPlace(parsed.normalized);
  let inferredUnit = null;
  if (!requestedDrawingUnit && parsed.normalized?.NativeImport?.unitStatus === "unknown") {
    inferredUnit = inferDrawingUnitFromGeometry(parsed.normalized);
    if (inferredUnit?.unit && Number(inferredUnit.confidence ?? 0) >= 0.95) {
      applyDrawingUnitOverride(parsed.normalized, inferredUnit.unit);
      parsed.normalized.NativeImport = {
        ...(parsed.normalized.NativeImport ?? {}),
        unitSource: "geometry-inference",
        unitInference: inferredUnit,
      };
    }
  }

  const normalized = toAnalysisDrawingInPlace(parsed.normalized);
  const rawCount = Number(normalized.NativeImport?.rawModelEntityCount ?? normalized.entities?.length ?? 0);
  const entityCount = Array.isArray(normalized.entities) ? normalized.entities.length : 0;
  const previewCount = Array.isArray(normalized.previewEntities) ? normalized.previewEntities.length : 0;

  await markStage(job, "vcad-analysis", {
    rawEntityCount: rawCount,
    entityCount,
    previewEntityCount: previewCount,
    cloudProfile: "railway-separated-streams-v4-fixture-aware",
    analyticalFilter: normalized.NativeImport?.analyticalFilter ?? null,
    hintedLayerCount: normalized.NativeImport?.hintedLayerCount ?? 0,
    dxfLayerTableCount: normalized.NativeImport?.dxfLayerTableCount ?? 0,
    dxfLineTypeTableCount: normalized.NativeImport?.dxfLineTypeTableCount ?? 0,
    cadViewerArtifactParts: cadViewerArtifact?.partCount ?? 0,
    cadViewerOriginalBytes: cadViewerArtifact?.originalBytes ?? null,
    cadViewerCompressedBytes: cadViewerArtifact?.compressedBytes ?? null,
    drawingUnit: normalized.NativeImport?.drawingUnit ?? null,
    unitSource: normalized.NativeImport?.unitSource ?? null,
    unitInferenceConfidence: inferredUnit?.confidence ?? null,
  });

  const analysis = analysisService.analyze(normalized);
  enforceCloudQuantitySanity(normalized, analysis);
  await applyLearning(job, drawing, analysis);
  const previewSvg = renderPreviewSvg(analysis.preview, drawing.file_name);
  const parserInfo = {
    engine: parsed.normalized?.NativeImport?.engine ?? null,
    parserVersion: parsed.normalized?.NativeImport?.parserVersion ?? null,
    resultEngine: "libredwg-cloud",
  };

  await markStage(job, "persist", { cloudProfile: "railway-separated-streams-v4-fixture-aware" });
  const result = await persistAnalysis({
    supabase,
    job,
    drawing,
    analysis,
    normalized: null,
    parserInfo,
    previewSvg,
    parserWarnings: parsed.warnings,
    mainEntry: parsed.mainEntry,
    cadEntries: parsed.cadEntries,
    cadViewerArtifact,
  });

  return { result, rawCount, entityCount, previewCount, profile: "cloud" };
}

async function processJob(job) {
  const drawing = drawingRecord(job);
  if (!drawing?.storage_path) throw new Error("Jobul nu are fișier CAD asociat.");
  if (Number(drawing.file_size ?? 0) > MAX_INPUT_MB * 1024 * 1024) {
    throw new Error(`Fișierul depășește limita de ${MAX_INPUT_MB} MB.`);
  }

  await supabase.from("cad_drawings")
    .update({ status: "processing", updated_at: new Date().toISOString() })
    .eq("id", drawing.id);
  await markStage(job, "download");

  const { data: blob, error: downloadError } = await supabase.storage.from(STORAGE_BUCKET).download(drawing.storage_path);
  if (downloadError || !blob) throw new Error(`Download V-CAD: ${downloadError?.message ?? "fără date"}`);
  let input = Buffer.from(await blob.arrayBuffer());

  const exact = drawing.source_format === "vcad-json" || job.engine === "vcad-exact-autocad" || Boolean(job.options?.exactVcad);
  const processed = exact
    ? await processExactVcadJson(job, drawing, input)
    : await processCloudCad(job, drawing, input);
  input = null;

  const now = new Date().toISOString();
  const { error: finishError } = await supabase.from("cad_analysis_jobs").update({
    status: "completed",
    completed_at: now,
    heartbeat_at: now,
    updated_at: now,
    error_message: null,
  }).eq("id", job.id).eq("status", "processing");
  if (finishError) throw finishError;

  state.completed += 1;
  await workerHeartbeat({ status: "idle", currentJobId: null, lastJobId: job.id, lastError: null });
  console.log(`[${WORKER_ID}] completed ${job.id}: profile=${processed.profile} raw=${processed.rawCount} analytical=${processed.entityCount} preview=${processed.previewCount}`);
  return processed.result;
}

async function failJob(job, error) {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  const retry = Number(job.attempt ?? 0) < Number(job.max_attempts ?? 3);
  const now = new Date().toISOString();
  await supabase.from("cad_analysis_jobs").update({
    status: retry ? "queued" : "failed",
    claimed_by: null,
    claimed_at: null,
    heartbeat_at: now,
    completed_at: retry ? null : now,
    error_message: message.slice(0, 4000),
    updated_at: now,
  }).eq("id", job.id);
  await supabase.from("cad_drawings")
    .update({ status: retry ? "queued" : "failed", updated_at: now })
    .eq("id", job.drawing_id);
  await workerHeartbeat({ status: "idle", currentJobId: null, lastJobId: job.id, lastError: message.slice(0, 1000) });
  console.error(`[${WORKER_ID}] ${job.id} failed:`, error);
}

async function loop() {
  await workerHeartbeat({ status: "idle" });
  let recoverAt = 0;
  for (;;) {
    let job = null;
    try {
      if (Date.now() >= recoverAt) {
        await recoverStaleJobs();
        recoverAt = Date.now() + 60000;
      }
      job = await claimJob();
      if (job) await processJob(job);
      else {
        await workerHeartbeat({ status: "idle", currentJobId: null });
        await sleep(POLL_MS);
      }
    } catch (error) {
      if (job) await failJob(job, error);
      else {
        console.error(`[${WORKER_ID}] loop error`, error);
        await workerHeartbeat({ status: "error", lastError: String(error) });
        await sleep(5000);
      }
    }
  }
}

const port = Number(process.env.PORT || 3000);
http.createServer((req, res) => {
  if (req.url === "/health" || req.url === "/") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, worker: WORKER_ID, vcad: VCAD_RUNTIME_VERSION, ...state }));
    return;
  }
  res.writeHead(404);
  res.end("not found");
}).listen(port, "0.0.0.0", () => console.log(`[${WORKER_ID}] health server on :${port}`));

await loop();
