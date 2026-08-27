function escapeXml(value) {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}
function entityToSvg(entity, className) {
    if (entity.points.length < 2) {
        return "";
    }
    if (entity.type === "line") {
        const [a, b] = entity.points;
        return `
<line
  class="${className}"
  x1="${a.x}"
  y1="${-a.y}"
  x2="${b.x}"
  y2="${-b.y}"
>
  <title>${escapeXml(`${entity.layer} | ${entity.id}`)}</title>
</line>`;
    }
    if (entity.type === "polyline") {
        const points = entity.points
            .map((point) => `${point.x},${-point.y}`)
            .join(" ");
        return `
<polyline
  class="${className}"
  points="${points}"
>
  <title>${escapeXml(`${entity.layer} | ${entity.id}`)}</title>
</polyline>`;
    }
    return "";
}
function getBounds(entities) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const entity of entities) {
        for (const point of entity.points) {
            minX = Math.min(minX, point.x);
            maxX = Math.max(maxX, point.x);
            const y = -point.y;
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
        }
    }
    return {
        minX,
        minY,
        maxX,
        maxY,
    };
}
export function createCandidateDebugSvg(allEntities, candidates) {
    const bounds = getBounds(allEntities);
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxY - bounds.minY;
    const candidateIds = new Set(candidates.map((entity) => entity.id));
    const background = [];
    const foreground = [];
    for (const entity of allEntities) {
        if (candidateIds.has(entity.id)) {
            foreground.push(entityToSvg(entity, "candidate"));
        }
        else {
            background.push(entityToSvg(entity, "background"));
        }
    }
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8" />

<style>
html,
body {
  margin: 0;
  width: 100%;
  height: 100%;
  background: #111;
}

svg {
  width: 100vw;
  height: 100vh;
}

.background {
  stroke: #666;
  stroke-width: 15;
  fill: none;
  opacity: 0.12;
  vector-effect: non-scaling-stroke;
}

.candidate {
  stroke: #00e5ff;
  stroke-width: 25;
  fill: none;
  opacity: 0.95;
  vector-effect: non-scaling-stroke;
}
</style>
</head>

<body>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="${bounds.minX} ${bounds.minY} ${width} ${height}"
  preserveAspectRatio="xMidYMid meet"
>

<g>
${background.join("\n")}
</g>

<g>
${foreground.join("\n")}
</g>

</svg>

</body>
</html>`;
}
export function createCandidatesOnlySvg(candidates) {
    const bounds = getBounds(candidates);
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxY - bounds.minY;
    const content = candidates
        .map((entity) => entityToSvg(entity, "candidate"))
        .join("\n");
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8" />

<style>
html,
body {
  margin: 0;
  width: 100%;
  height: 100%;
  background: #111;
}

svg {
  width: 100vw;
  height: 100vh;
}

.candidate {
  stroke: #00e5ff;
  stroke-width: 2;
  fill: none;
  opacity: 1;
  vector-effect: non-scaling-stroke;
}
</style>
</head>

<body>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="${bounds.minX} ${bounds.minY} ${width} ${height}"
  preserveAspectRatio="xMidYMid meet"
>
${content}
</svg>

<script>
const svg = document.getElementById("cad");

let viewBox = svg.viewBox.baseVal;

svg.addEventListener("wheel", (event) => {
  event.preventDefault();

  const scale = event.deltaY > 0 ? 1.15 : 0.85;

  const rect = svg.getBoundingClientRect();

  const mouseX =
    viewBox.x +
    (event.clientX - rect.left) /
    rect.width *
    viewBox.width;

  const mouseY =
    viewBox.y +
    (event.clientY - rect.top) /
    rect.height *
    viewBox.height;

  const newWidth = viewBox.width * scale;
  const newHeight = viewBox.height * scale;

  viewBox.x =
    mouseX -
    (mouseX - viewBox.x) * scale;

  viewBox.y =
    mouseY -
    (mouseY - viewBox.y) * scale;

  viewBox.width = newWidth;
  viewBox.height = newHeight;
});

let dragging = false;
let lastX = 0;
let lastY = 0;

svg.addEventListener("mousedown", (event) => {
  dragging = true;
  lastX = event.clientX;
  lastY = event.clientY;
});

window.addEventListener("mouseup", () => {
  dragging = false;
});

svg.addEventListener("mousemove", (event) => {
  if (!dragging) return;

  const rect = svg.getBoundingClientRect();

  const dx =
    (event.clientX - lastX) /
    rect.width *
    viewBox.width;

  const dy =
    (event.clientY - lastY) /
    rect.height *
    viewBox.height;

  viewBox.x -= dx;
  viewBox.y -= dy;

  lastX = event.clientX;
  lastY = event.clientY;
});
</script>

</body>
</html>`;
}
//# sourceMappingURL=debug-svg.js.map