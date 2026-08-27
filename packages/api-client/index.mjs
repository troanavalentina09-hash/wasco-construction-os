export function normalizeApiBase(baseUrl) {
  return String(baseUrl ?? "").trim().replace(/\/+$/, "");
}
export async function wascoApiFetch(baseUrl, accessToken, path, init = {}) {
  const base = normalizeApiBase(baseUrl);
  if (!base) throw new Error("WASCO API URL lipsește.");
  if (!accessToken) throw new Error("Sesiunea WASCO lipsește.");
  const headers = new Headers(init.headers || {});
  headers.set("Authorization", `Bearer ${accessToken}`);
  if (init.body && !headers.has("Content-Type") && typeof init.body === "string") headers.set("Content-Type", "application/json");
  return fetch(`${base}${String(path).startsWith("/") ? path : `/${path}`}`, { ...init, headers });
}
export async function wascoApiJson(baseUrl, accessToken, path, init = {}) {
  const response = await wascoApiFetch(baseUrl, accessToken, path, init);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || `WASCO API HTTP ${response.status}`);
  return data;
}
