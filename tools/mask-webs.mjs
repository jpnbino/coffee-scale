// Solder-mask webs measured from the released mask Gerbers: the strip of mask
// left between two neighbouring openings. A web narrower than the maker's
// published minimum is usually removed at the factory, so the pads end up in
// one shared opening (a solder bridge risk on fine pitch).
//
// Openings are the flashes KiCad writes for pads (%TO.C names the part).
// Shapes are turned into polygons (arcs sampled every 7.5°, under 0.1 % of the
// radius), and the web is the smallest edge-to-edge distance between two
// openings. Regions (G36) are counted, not measured: KiCad writes pad openings
// as flashes and only custom shapes or zones as regions.

const STEPS = 12; // per quarter circle

function arc(cx, cy, r, from, to) {
  const out = [];
  for (let i = 0; i <= STEPS; i++) { const a = from + (to - from) * i / STEPS; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return out;
}
const circle = (cx, cy, r) => arc(cx, cy, r, 0, 2 * Math.PI).slice(0, -1);
const rotate = ([x, y], degrees) => { const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };

/** Polygons (Gerber axes, centred on the flash) for an aperture definition, or null. */
export function aperturePolygons(type, params, macros = new Map()) {
  const p = params.map(Number);
  if (type === 'C') return [circle(0, 0, p[0] / 2)];
  if (type === 'R') { const w = p[0] / 2, h = p[1] / 2; return [[[-w, -h], [w, -h], [w, h], [-w, h]]]; }
  if (type === 'O') {
    const w = p[0] / 2, h = p[1] / 2, r = Math.min(w, h);
    return [w >= h
      ? [...arc(w - r, 0, r, -Math.PI / 2, Math.PI / 2), ...arc(-w + r, 0, r, Math.PI / 2, 3 * Math.PI / 2)]
      : [...arc(0, h - r, r, 0, Math.PI), ...arc(0, -h + r, r, Math.PI, 2 * Math.PI)]];
  }
  if (type === 'RoundRect') {
    // KiCad: corner radius, then the four corner centres in drawing order.
    const r = p[0], corners = [[p[1], p[2]], [p[3], p[4]], [p[5], p[6]], [p[7], p[8]]];
    if (r <= 0) return [corners];
    // A rounded convex quadrilateral is the hull of the four corner circles.
    return [hull(corners.flatMap(([x, y]) => circle(x, y, r)))];
  }
  const macro = macros.get(type);
  if (macro) {
    const shapes = [];
    for (const primitive of macro) {
      const v = primitive.map(value => value === '$1' ? p[0] ?? 0 : /^\$\d+$/.test(value) ? p[Number(value.slice(1)) - 1] ?? 0 : Number(value));
      if (v[0] === 1 && v[1] === 1) shapes.push(circle(v[3], v[4], v[2] / 2).map(q => rotate(q, v[5] ?? 0)));
      if (v[0] === 4 && v[1] === 1) {
        const n = v[2], points = [];
        for (let i = 0; i < n; i++) points.push(rotate([v[3 + 2 * i], v[4 + 2 * i]], v[5 + 2 * n] ?? 0));
        shapes.push(points);
      }
    }
    return shapes.length ? shapes : null;
  }
  return null;
}

function hull(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const p of pts) { while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), p) <= 0) lower.pop(); lower.push(p); }
  for (const p of pts.reverse()) { while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), p) <= 0) upper.pop(); upper.push(p); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** Mask openings of one Gerber layer: { openings:[{ref, x, y, polygons, box}], regions, unknown }. */
export function readOpenings(source) {
  const format = /%FSLAX(\d)(\d)Y(\d)(\d)\*%/.exec(source), decimals = format ? Number(format[2]) : 6;
  if (!/%MOMM\*%/.test(source)) throw new Error('Only millimetre Gerbers are supported');
  const macros = new Map();
  for (const [, name, body] of source.matchAll(/%AM([A-Za-z_][\w.]*)\*([\s\S]*?)%/g)) {
    macros.set(name, body.split('*').map(s => s.replace(/\s+/g, '')).filter(s => s && !s.startsWith('0 ')).map(s => s.split(',')));
  }
  const apertures = new Map();
  for (const [, id, type, params] of source.matchAll(/%ADD(\d+)([A-Za-z_][\w.]*),?([^*]*)\*%/g)) apertures.set(Number(id), { type, polygons: aperturePolygons(type, params.split('X').filter(Boolean), macros) });
  const openings = [];
  let aperture = null, ref = null, x = 0, y = 0, region = false, regions = 0, unknown = 0;
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('%TO.C,')) { ref = line.slice(6, -2); continue; }
    if (line.startsWith('%TO.P,')) { ref = line.slice(6, -2).split(',')[0]; continue; }
    if (line === '%TD*%') { ref = null; continue; }
    if (line === 'G36*') { region = true; regions++; continue; }
    if (line === 'G37*') { region = false; continue; }
    const select = /^D(\d{2,})\*$/.exec(line);
    if (select) { aperture = apertures.get(Number(select[1])) ?? null; continue; }
    const op = /^(?:X(-?\d+))?(?:Y(-?\d+))?D0?([123])\*$/.exec(line);
    if (!op) continue;
    if (op[1] !== undefined) x = Number(op[1]) / 10 ** decimals;
    if (op[2] !== undefined) y = Number(op[2]) / 10 ** decimals;
    if (op[3] !== '3' || region) continue;
    if (!aperture?.polygons) { unknown++; continue; }
    // Board axes: Y down, as in board.json.
    const polygons = aperture.polygons.map(poly => poly.map(([px, py]) => [x + px, -(y + py)]));
    const all = polygons.flat();
    openings.push({ ref, x, y: -y, polygons, box: [Math.min(...all.map(q => q[0])), Math.min(...all.map(q => q[1])), Math.max(...all.map(q => q[0])), Math.max(...all.map(q => q[1]))] });
  }
  return { openings, regions, unknown };
}

function pointSegment([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
function inside([x, y], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
/** Edge-to-edge distance between two polygons; 0 when they touch or overlap. */
export function polygonGap(a, b) {
  if (a.some(p => inside(p, b)) || b.some(p => inside(p, a))) return 0;
  let best = Infinity;
  for (const [p, q] of [[a, b], [b, a]]) for (const point of p) for (let i = 0; i < q.length; i++) {
    best = Math.min(best, pointSegment(point, q[i], q[(i + 1) % q.length]));
  }
  return best;
}

/** Name the pad an opening belongs to, from board.json (closest pad centre of that part). */
function padOf(opening, board) {
  const part = board?.components?.find(c => c.reference === opening.ref || c.ref === opening.ref);
  if (!part) return null;
  let best = null;
  for (const pad of part.pads) { const d = Math.hypot(pad.x - opening.x, pad.y - opening.y); if (d < 0.05 && (!best || d < best.d)) best = { d, number: pad.number }; }
  return best?.number ?? null;
}

/**
 * Webs between neighbouring openings on one side. Openings that touch are one
 * opening (no web). Returns every web under `reach` mm, smallest first.
 */
export function maskWebs(all, { side = 'top', board = null, reach = 0.5 } = {}) {
  // Stacked pads (a USB-C receptacle's paired contacts) flash the same opening twice.
  const seen = new Set(), openings = all.filter(o => { const key = `${o.ref}|${o.box.map(v => v.toFixed(4)).join(',')}`; if (seen.has(key)) return false; seen.add(key); return true; });
  const webs = [];
  for (let i = 0; i < openings.length; i++) for (let j = i + 1; j < openings.length; j++) {
    const a = openings[i], b = openings[j];
    if (a.box[0] - b.box[2] > reach || b.box[0] - a.box[2] > reach || a.box[1] - b.box[3] > reach || b.box[1] - a.box[3] > reach) continue;
    let gap = Infinity;
    for (const pa of a.polygons) for (const pb of b.polygons) gap = Math.min(gap, polygonGap(pa, pb));
    if (gap <= 1e-6 || gap >= reach) continue;
    const name = o => { const pad = padOf(o, board); return `${o.ref ?? 'unnamed'}${pad ? ` pad ${pad}` : ''}`; };
    webs.push({ value: Math.round(gap * 1000) / 1000, side, at: [Math.round((a.x + b.x) / 2 * 100) / 100, Math.round((a.y + b.y) / 2 * 100) / 100], between: [name(a), name(b)] });
  }
  return webs.sort((x, y) => x.value - y.value);
}

/** Summary for board-measures.json: the smallest web, every web value, and where the narrow ones are. */
export function maskSummary(layers, board = null) {
  const webs = [], counts = { openings: 0, regions: 0, unmeasured: 0 };
  for (const { source, side } of layers) {
    const { openings, regions, unknown } = readOpenings(source);
    counts.openings += openings.length; counts.regions += regions; counts.unmeasured += unknown;
    webs.push(...maskWebs(openings, { side, board }));
  }
  webs.sort((x, y) => x.value - y.value);
  const label = web => `${web.between[0]} to ${web.between[1]} (${web.side} mask)`;
  const ref = web => web.between[0].split(' ')[0];
  return {
    ...counts,
    web: webs.length ? { value: webs[0].value, where: { ref: ref(webs[0]), label: label(webs[0]), at: webs[0].at }, values: webs.map(w => w.value) } : null,
    narrowest: webs.slice(0, 20).map(w => ({ ...w, label: label(w) })),
  };
}
