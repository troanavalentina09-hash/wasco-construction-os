export type DxfEntity = { type: string; layer: string; points: { x: number; y: number }[]; radius?: number; text?: string; handle?: string };

function pairs(text: string) {
  const lines = text.replace(/\r/g, "").split("\n");
  const out: { code: string; value: string }[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) out.push({ code: lines[i].trim(), value: lines[i + 1].trim() });
  return out;
}

export function parseDxf(text: string, maxEntities = 20000): DxfEntity[] {
  const p = pairs(text); const entities: DxfEntity[] = []; let inEntities = false; let current: DxfEntity | null = null; let pendingX: number | null = null;
  const flush = () => { if (current && current.points.length && entities.length < maxEntities) entities.push(current); current = null; pendingX = null; };
  for (let i = 0; i < p.length; i++) {
    const { code, value } = p[i];
    if (code === "0" && value === "SECTION" && p[i + 1]?.code === "2" && p[i + 1]?.value === "ENTITIES") { inEntities = true; i += 1; continue; }
    if (inEntities && code === "0" && value === "ENDSEC") { flush(); break; }
    if (!inEntities) continue;
    if (code === "0") {
      flush();
      if (["LINE", "LWPOLYLINE", "POLYLINE", "CIRCLE", "ARC", "TEXT", "MTEXT", "POINT"].includes(value)) current = { type: value, layer: "0", points: [] };
      continue;
    }
    if (!current) continue;
    if (code === "8") current.layer = value;
    else if (code === "5") current.handle = value;
    else if (code === "10") pendingX = Number(value);
    else if (code === "20" && pendingX != null) { current.points.push({ x: pendingX, y: Number(value) }); pendingX = null; }
    else if (code === "11") current.points.push({ x: Number(value), y: current.points.at(-1)?.y ?? 0 });
    else if (code === "21" && current.points.length) current.points[current.points.length - 1].y = Number(value);
    else if (code === "40") current.radius = Number(value);
    else if (code === "1" || code === "3") current.text = `${current.text ?? ""}${current.text ? " " : ""}${value}`;
  }
  flush(); return entities;
}

export function dxfBounds(entities: DxfEntity[]) {
  const pts = entities.flatMap((e) => e.points); if (!pts.length) return { minX: 0, minY: 0, maxX: 100, maxY: 100 };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  const pad = Math.max(maxX - minX, maxY - minY, 1) * 0.02; return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

function esc(v: string) { return v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c)); }
export function dxfToSvg(text: string) {
  const entities = parseDxf(text); const b = dxfBounds(entities); const width = Math.max(1, b.maxX - b.minX); const height = Math.max(1, b.maxY - b.minY);
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b.minX} ${-b.maxY} ${width} ${height}" style="background:white">`,`<g transform="scale(1,-1)" fill="none" stroke="#0f172a" stroke-width="${Math.max(width,height)/2200}">`];
  for (const e of entities) {
    if (e.type === "LINE" && e.points.length >= 2) parts.push(`<line x1="${e.points[0].x}" y1="${e.points[0].y}" x2="${e.points[1].x}" y2="${e.points[1].y}"/>`);
    else if ((e.type === "LWPOLYLINE" || e.type === "POLYLINE") && e.points.length >= 2) parts.push(`<polyline points="${e.points.map((p)=>`${p.x},${p.y}`).join(" ")}"/>`);
    else if ((e.type === "CIRCLE" || e.type === "ARC") && e.points[0] && e.radius) parts.push(`<circle cx="${e.points[0].x}" cy="${e.points[0].y}" r="${e.radius}"/>`);
    else if (e.type === "POINT" && e.points[0]) parts.push(`<circle cx="${e.points[0].x}" cy="${e.points[0].y}" r="${Math.max(width,height)/800}" fill="#0891b2" stroke="none"/>`);
  }
  parts.push(`</g>`);
  for (const e of entities.filter((x)=>x.text && x.points[0]).slice(0,2000)) { const p=e.points[0]; parts.push(`<text x="${p.x}" y="${-p.y}" font-size="${Math.max(width,height)/180}" fill="#334155">${esc(e.text ?? "")}</text>`); }
  parts.push(`</svg>`); return { svg: parts.join(""), entities, bounds: b };
}

function signature(e: DxfEntity) { const p=e.points; const round=(n:number)=>Math.round(n*1000)/1000; return `${e.type}|${e.layer}|${p.map((x)=>`${round(x.x)},${round(x.y)}`).join(";")}|${e.radius?round(e.radius):""}|${e.text??""}`; }
export function diffDxf(beforeText: string, afterText: string) {
  const before=parseDxf(beforeText), after=parseDxf(afterText); const bm=new Map(before.map((e)=>[signature(e),e])), am=new Map(after.map((e)=>[signature(e),e]));
  const removed=[...bm.entries()].filter(([k])=>!am.has(k)).map(([,e])=>e); const added=[...am.entries()].filter(([k])=>!bm.has(k)).map(([,e])=>e);
  const changes=[...added.slice(0,1000).map((e)=>({change_type:"added",element_type:e.type,element_ref:e.handle??e.layer,before_value:null,after_value:signature(e),metadata:{layer:e.layer,points:e.points}})),...removed.slice(0,1000).map((e)=>({change_type:"removed",element_type:e.type,element_ref:e.handle??e.layer,before_value:signature(e),after_value:null,metadata:{layer:e.layer,points:e.points}}))];
  return { beforeCount: before.length, afterCount: after.length, added: added.length, removed: removed.length, changes };
}
