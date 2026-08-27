import { gzip, gunzip } from "node:zlib";
import { promisify } from "node:util";

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);
export const DEFAULT_VIEWER_CHUNK_BYTES = 4 * 1024 * 1024;

export function splitBuffer(buffer, chunkBytes = DEFAULT_VIEWER_CHUNK_BYTES) {
  const size = Math.max(256 * 1024, Math.floor(Number(chunkBytes) || DEFAULT_VIEWER_CHUNK_BYTES));
  const chunks = [];
  for (let offset = 0; offset < buffer.length; offset += size) {
    chunks.push(Buffer.from(buffer.subarray(offset, Math.min(buffer.length, offset + size))));
  }
  return chunks;
}

export async function compressCadViewerDxf(dxfText, { chunkBytes = DEFAULT_VIEWER_CHUNK_BYTES } = {}) {
  const source = Buffer.from(String(dxfText ?? ""), "utf8");
  if (!source.length) return null;
  const compressed = await gzipAsync(source, { level: 6 });
  return {
    format: "dxf-gzip-chunks-v1",
    originalBytes: source.length,
    compressedBytes: compressed.length,
    chunks: splitBuffer(compressed, chunkBytes),
  };
}

export async function restoreCadViewerDxf(chunks) {
  const compressed = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  return (await gunzipAsync(compressed)).toString("utf8");
}
