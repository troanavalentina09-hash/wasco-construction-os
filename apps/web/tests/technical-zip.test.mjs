import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createZip } from "../lib/technical/zip.ts";

const zip = createZip([
  { name: "00_INDEX/README.txt", data: Buffer.from("WASCO handover test", "utf8") },
  { name: "B_EXECUTIE/REQ-001_proba.txt", data: Buffer.from("evidence", "utf8") },
]);

if (zip.length < 100) throw new Error("Generated ZIP is unexpectedly small");
if (zip.readUInt32LE(0) !== 0x04034b50) throw new Error("Generated ZIP local header is invalid");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wasco-zip-"));
const file = path.join(tmp, "handover.zip");
const extracted = path.join(tmp, "extracted");
fs.writeFileSync(file, zip);

try {
  if (process.platform === "win32") {
    fs.mkdirSync(extracted, { recursive: true });
    const psFile = file.replace(/'/g, "''");
    const psExtracted = extracted.replace(/'/g, "''");
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `Expand-Archive -LiteralPath '${psFile}' -DestinationPath '${psExtracted}' -Force`,
      ],
      { stdio: "pipe" },
    );

    const readme = path.join(extracted, "00_INDEX", "README.txt");
    const evidence = path.join(extracted, "B_EXECUTIE", "REQ-001_proba.txt");
    if (!fs.existsSync(readme) || !fs.existsSync(evidence)) {
      throw new Error("PowerShell extracted the ZIP but expected handover files are missing");
    }
    if (fs.readFileSync(readme, "utf8") !== "WASCO handover test") {
      throw new Error("Extracted README content does not match source content");
    }
    if (fs.readFileSync(evidence, "utf8") !== "evidence") {
      throw new Error("Extracted evidence content does not match source content");
    }
  } else {
    execFileSync("unzip", ["-t", file], { stdio: "pipe" });
  }
} catch (error) {
  const detail = error?.stderr?.toString?.() || error?.message || String(error);
  throw new Error(`System ZIP validation rejected generated archive: ${detail}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(
  `technical-zip.test.mjs: OK (generated handover ZIP validated on ${process.platform})`,
);
