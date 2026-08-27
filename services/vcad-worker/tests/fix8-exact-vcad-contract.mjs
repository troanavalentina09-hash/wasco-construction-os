import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const workerRoot = path.resolve(here, "..");
const worker = await fs.readFile(path.join(workerRoot, "worker.mjs"), "utf8");
const packageJson = JSON.parse(await fs.readFile(path.join(workerRoot, "package.json"), "utf8"));

assert.match(worker, /VCAD_RUNTIME_VERSION\s*=\s*"2\.3\.8\.5/);
assert.match(worker, /vcad-exact-autocad/);
assert.match(worker, /exactJsonStats/);
assert.match(worker, /source_format === "vcad-json"/);
assert.equal(packageJson.name, "@wasco/vcad-worker");
assert.equal(packageJson.version, "2.5.20");

console.log("fix8-exact-vcad-contract: OK");
