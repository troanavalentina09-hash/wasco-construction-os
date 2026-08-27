const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
const finite = (n) => Number.isFinite(Number(n));

function validBounds(bounds) {
  return bounds && [bounds.minX,bounds.minY,bounds.maxX,bounds.maxY].every(finite) && Number(bounds.maxX) > Number(bounds.minX) && Number(bounds.maxY) > Number(bounds.minY);
}

export function renderPreviewSvg(preview, title = "V-CAD") {
  const bounds = validBounds(preview?.planBounds) ? preview.planBounds : validBounds(preview?.bounds) ? preview.bounds : preview?.drawingBounds;
  if (!validBounds(bounds)) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="white"/><text x="40" y="70" font-family="Arial" font-size="28">${esc(title)} · preview indisponibil</text></svg>`;
  const minX=Number(bounds.minX), minY=Number(bounds.minY), maxX=Number(bounds.maxX), maxY=Number(bounds.maxY);
  const width=Math.max(1,maxX-minX), height=Math.max(1,maxY-minY), pad=Math.max(width,height)*0.02;
  const vx=minX-pad, vy=-(maxY+pad), vw=width+2*pad, vh=height+2*pad;
  const y=(value)=>-Number(value);
  const parts=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" preserveAspectRatio="xMidYMid meet">`,`<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="white"/>`];
  for (const poly of (preview?.background ?? []).slice(0,160000)) {
    const pts=(poly.points ?? []).filter((p)=>finite(p.x)&&finite(p.y)).map((p)=>`${Number(p.x)},${y(p.y)}`).join(" ");
    if (pts) parts.push(`<polyline points="${pts}" fill="none" stroke="#94a3b8" stroke-width="${Math.max(vw/9000,0.15)}" vector-effect="non-scaling-stroke" opacity="0.72"/>`);
  }
  for (const line of (preview?.centerlines ?? []).slice(0,100000)) if ([line.x1,line.y1,line.x2,line.y2].every(finite)) {
    parts.push(`<line x1="${line.x1}" y1="${y(line.y1)}" x2="${line.x2}" y2="${y(line.y2)}" stroke="${line.status === "resolved" ? "#1d4ed8" : "#dc2626"}" stroke-width="${Math.max(vw/2600,0.7)}" vector-effect="non-scaling-stroke"/>`);
  }
  for (const point of [...(preview?.equipment ?? []),...(preview?.fittings ?? []),...(preview?.unresolved ?? [])].slice(0,30000)) if (finite(point.x)&&finite(point.y)) {
    parts.push(`<circle cx="${point.x}" cy="${y(point.y)}" r="${Math.max(Math.min(vw,vh)/350,1)}" fill="#0f172a" vector-effect="non-scaling-stroke"/>`);
  }
  const textLimit=6000;
  for (const text of (preview?.texts ?? []).slice(0,textLimit)) if (finite(text.x)&&finite(text.y)&&text.text) {
    const size=Math.max(Number(text.height)||Math.min(vw,vh)/190,Math.min(vw,vh)/700);
    parts.push(`<text x="${text.x}" y="${y(text.y)}" font-family="Arial, sans-serif" font-size="${size}" fill="#334155">${esc(text.text)}</text>`);
  }
  parts.push(`</svg>`);
  return parts.join("");
}
