import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const worker = await fs.readFile(path.join(root, "services/vcad-worker/worker.mjs"), "utf8");
const parser = await fs.readFile(path.join(root, "services/vcad-worker/lib/vcad/cloud-cad-parser.mjs"), "utf8");
const rootPackage = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8"));
const workerPackage = JSON.parse(await fs.readFile(path.join(root, "services/vcad-worker/package.json"), "utf8"));

assert.equal(rootPackage.version, "3.6.20");
assert.equal(workerPackage.version, "2.5.20");
assert.match(worker, /parseCadSource/);
assert.match(worker, /libredwg-native-0\.14:railway/);
assert.match(worker, /processCloudJob|processCloud/i);
assert.match(parser, /DWGREAD_BIN/);
assert.match(parser, /viewerDxfText/);
assert.match(parser, /extractCadFromZip/);
assert.doesNotMatch(worker, /AutoCAD Core Console a depășit limita de 300 secunde/);

console.log("vcad-cloud-first-contract: OK");
