import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { persistAnalysis } from "../lib/vcad/cloud-persist-result.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const workerRoot = path.resolve(here, "..");

const parserSource = await fs.readFile(path.join(workerRoot, "lib/vcad/cloud-cad-parser.mjs"), "utf8");
assert.match(parserSource, /return \{ normalized, viewerDxfText: dxfText \};/, "DWG parser must return the exact LibreDWG DXF for the full CAD viewer");
assert.match(parserSource, /return \{ normalized: importDxfText\(dxfText, fileName\), viewerDxfText: dxfText \};/, "DXF parser must preserve the exact source DXF for the full CAD viewer");
assert.match(parserSource, /viewerDxfText: parsed\.viewerDxfText/, "parseCadSource must hand viewer DXF to the worker");

const artifact = {
  format: "dxf-gzip-chunks-v1",
  paths: ["company/project/cad-results/drawing/job/viewer.dxf.gz.part-000"],
  originalBytes: 1234,
  compressedBytes: 456,
  partCount: 1,
};

let drawingUpdate = null;
const fakeSupabase = {
  storage: {
    from() {
      return { async upload() { return { error: null }; } };
    },
  },
  from(table) {
    return {
      insert() {
        if (table === "cad_analysis_results") {
          return {
            select() {
              return { async single() { return { data: { id: "result-1" }, error: null }; } };
            },
          };
        }
        return Promise.resolve({ error: null });
      },
      update(payload) {
        if (table === "cad_drawings") drawingUpdate = payload;
        return { async eq() { return { data: null, error: null }; } };
      },
    };
  },
};

await persistAnalysis({
  supabase: fakeSupabase,
  job: { id: "job-1", vcad_version: "2.3.8.5" },
  drawing: {
    id: "drawing-1",
    company_id: "company-1",
    project_id: "project-1",
    metadata: { preserved: true },
    main_entry: null,
  },
  analysis: {
    summary: {}, titleBlock: {}, warnings: [], bom: [], reviewItems: [], unresolved: [],
    generatedAt: new Date(0).toISOString(),
  },
  previewSvg: "<svg xmlns=\"http://www.w3.org/2000/svg\"/>",
  parserInfo: { engine: "libredwg-native-0.14", parserVersion: "dwgread-0.14-dxf" },
  cadEntries: ["viewer-contract.dxf"],
  cadViewerArtifact: artifact,
});

assert.deepEqual(drawingUpdate?.metadata?.cadViewerArtifact, artifact, "uploaded viewer artifact must be persisted on cad_drawings.metadata");
assert.equal(drawingUpdate?.metadata?.preserved, true, "existing drawing metadata must be preserved");

const workerSource = await fs.readFile(path.join(workerRoot, "worker.mjs"), "utf8");
assert.match(workerSource, /cadViewerArtifact\s*=\s*await uploadCadViewerDxf/);
assert.match(workerSource, /cadViewerArtifact,\s*\n\s*\}\);/);

console.log("fix25-cad-viewer-artifact-contract: OK", {
  exactDxfHandoff: true,
  artifactPersisted: true,
  existingMetadataPreserved: true,
  workerUploadPathConnected: true,
});
