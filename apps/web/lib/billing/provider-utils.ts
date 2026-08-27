export async function parseJsonResponse(response: Response) {
  const text = await response.text();
  let body: unknown = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!response.ok) {
    const message = typeof body === "object" && body && "message" in body ? String((body as { message?: unknown }).message) :
      typeof body === "object" && body && "Message" in body ? String((body as { Message?: unknown }).Message) :
      typeof body === "object" && body && "statusMessage" in body ? String((body as { statusMessage?: unknown }).statusMessage) :
      String(text || `HTTP ${response.status}`);
    throw new Error(message || `HTTP ${response.status}`);
  }
  return body;
}

export function normalizeVatCode(value: string | null | undefined) {
  return (value ?? "").replace(/\s+/g, "").toUpperCase();
}

export function vatNameForRate(rate: number) {
  if (rate === 21) return "Normala";
  if (rate === 11) return "Redusa";
  if ([19, 9, 5].includes(rate)) return "Veche";
  if (rate === 0) return "Scutit";
  return "Normala";
}
