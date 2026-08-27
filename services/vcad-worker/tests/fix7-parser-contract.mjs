import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const parser = await fs.readFile(path.resolve(here, "../lib/vcad/cloud-cad-parser.mjs"), "utf8");

assert.match(parser, /export async function parseDwg\(/);
assert.match(parser, /export function parseDxf\(/);
assert.match(parser, /export async function parseCadSource\(/);
assert.match(parser, /dwgread/);
assert.match(parser, /importDxfText/);
assert.match(parser, /viewerDxfText/);
assert.match(parser, /applyDrawingUnitOverride/);
assert.match(parser, /extractCadFromZip/);

console.log("fix7-parser-contract: OK");
