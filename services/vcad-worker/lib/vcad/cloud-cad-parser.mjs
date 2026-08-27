import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import {
  importDxfText,
  applyDrawingUnitOverride,
} from "./cloud-vendor/cad-native-importer.js";
import { extractCadFromZip } from "./cloud-zip.mjs";

const DWGREAD_BIN = process.env.LIBREDWG_DWGREAD || "/opt/libredwg/bin/dwgread";
const NATIVE_TIMEOUT_MS = Math.max(60_000, Number(process.env.VCAD_NATIVE_TIMEOUT_MS || 1_200_000));
const STDERR_LIMIT = 64 * 1024;

function appendTail(current, chunk, limit = STDERR_LIMIT) {
  const next = current + String(chunk ?? "");
  return next.length <= limit ? next : next.slice(next.length - limit);
}

async function runDwgRead(inputPath, outputPath) {
  return await new Promise((resolve, reject) => {
    const args = ["-v2", "-O", "DXF", "-o", outputPath, inputPath];
    const child = spawn(DWGREAD_BIN, args, {
      stdio: ["ignore", "ignore", "pipe"],
      env: { ...process.env, LIBREDWG_TRACE: process.env.LIBREDWG_TRACE || "1" },
    });

    let stderr = "";
    let settled = false;
    let killTimer = null;

    child.stderr.on("data", (chunk) => {
      stderr = appendTail(stderr, chunk);
    });

    const timeout = setTimeout(() => {
      if (settled) return;
      child.kill("SIGTERM");
      killTimer = setTimeout(() => child.kill("SIGKILL"), 5_000);
    }, NATIVE_TIMEOUT_MS);

    child.once("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (killTimer) clearTimeout(killTimer);
      reject(new Error(`LibreDWG nativ nu a pornit: ${error.message}`));
    });

    child.once("close", (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (killTimer) clearTimeout(killTimer);
      if (code === 0) {
        resolve({ stderr, code, signal });
        return;
      }
      const suffix = stderr.trim() ? `\n${stderr.trim().slice(-8000)}` : "";
      reject(new Error(`dwgread a eșuat (code=${code ?? "null"}, signal=${signal ?? "none"}).${suffix}`));
    });
  });
}

export async function parseDwg(buffer, fileName) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "vcad-native-"));
  const safeBase = path.basename(fileName || "drawing.dwg").replace(/[^a-zA-Z0-9._-]+/g, "_");
  const inputPath = path.join(tempDir, safeBase.toLowerCase().endsWith(".dwg") ? safeBase : `${safeBase}.dwg`);
  const outputPath = path.join(tempDir, `${path.parse(safeBase).name || "drawing"}.dxf`);

  try {
    await fs.writeFile(inputPath, buffer);
    const native = await runDwgRead(inputPath, outputPath);
    const stat = await fs.stat(outputPath).catch(() => null);
    if (!stat?.size) throw new Error("LibreDWG nativ nu a produs un DXF valid.");

    // Important: native LibreDWG exits before Node parses DXF, so the DWG decoder's
    // memory is fully released and does not coexist with the V-CAD model.
    const dxfText = await fs.readFile(outputPath, "utf8");
    const normalized = importDxfText(dxfText, fileName.replace(/\.dwg$/i, ".dxf"));
    normalized.NativeImport = {
      ...(normalized.NativeImport ?? {}),
      engine: "libredwg-native-0.14",
      parserVersion: "dwgread-0.14-dxf",
      nativeDxfBytes: stat.size,
      nativeStderrTail: native.stderr.trim().slice(-4000),
      sourceFileName: fileName,
    };
    // Keep the exact DXF emitted by LibreDWG for the browser CAD viewer.
    // The analytical model may be filtered later, but the viewer must receive
    // the complete drawing so it can render the same plan and expose raw entities.
    return { normalized, viewerDxfText: dxfText };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

export function parseDxf(buffer, fileName) {
  const dxfText = buffer.toString("utf8");
  return { normalized: importDxfText(dxfText, fileName), viewerDxfText: dxfText };
}

export async function parseCadSource({ buffer, fileName, sourceFormat, mainEntry, drawingUnit }) {
  let actual = { buffer, fileName, warnings: [], mainEntry: null, cadEntries: [fileName] };
  if (sourceFormat === "zip") actual = await extractCadFromZip(buffer, mainEntry);
  const lower = actual.fileName.toLowerCase();
  let parsed;
  if (lower.endsWith(".dwg")) parsed = await parseDwg(actual.buffer, actual.fileName);
  else if (lower.endsWith(".dxf")) parsed = parseDxf(actual.buffer, actual.fileName);
  else throw new Error(`Format CAD nesuportat pentru ${actual.fileName}.`);
  if (drawingUnit) applyDrawingUnitOverride(parsed.normalized, drawingUnit);
  return {
    normalized: parsed.normalized,
    viewerDxfText: parsed.viewerDxfText,
    warnings: actual.warnings,
    mainEntry: actual.mainEntry,
    cadEntries: actual.cadEntries,
  };
}
