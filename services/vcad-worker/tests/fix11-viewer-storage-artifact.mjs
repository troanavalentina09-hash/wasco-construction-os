import assert from "node:assert/strict";
import { compressCadViewerDxf, restoreCadViewerDxf } from "../lib/vcad/cloud-viewer-artifact.mjs";

const body = [
  "0\nSECTION\n2\nENTITIES\n",
  ...Array.from({ length: 160000 }, (_, index) => `0\nLINE\n5\n${index.toString(16).toUpperCase()}\n8\nd52-cm\n10\n${index % 100}.1\n20\n${index % 50}.2\n11\n${(index % 100) + 1}.1\n21\n${(index % 50) + 1}.2\n`),
  "0\nENDSEC\n0\nEOF\n",
].join("");

const artifact = await compressCadViewerDxf(body, { chunkBytes: 256 * 1024 });
assert.ok(artifact, "artifact must exist");
assert.equal(artifact.format, "dxf-gzip-chunks-v1");
assert.ok(artifact.originalBytes > 8 * 1024 * 1024, "fixture must represent a large DXF");
assert.ok(artifact.compressedBytes < artifact.originalBytes, "gzip must reduce DXF size");
assert.ok(artifact.chunks.length > 1, "large compressed artifacts must be chunkable");
assert.ok(artifact.chunks.every((chunk) => chunk.length <= 256 * 1024), "every storage object must stay within the configured chunk size");
assert.equal(await restoreCadViewerDxf(artifact.chunks), body, "chunk concatenation + gunzip must be lossless");
console.log("fix11-viewer-storage-artifact: OK", {
  originalMB: Number((artifact.originalBytes / 1024 / 1024).toFixed(2)),
  compressedMB: Number((artifact.compressedBytes / 1024 / 1024).toFixed(2)),
  parts: artifact.chunks.length,
});
