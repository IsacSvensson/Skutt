/* Mjuka former som miljöerna byggs av: klumpar, grenar, blad, rundade block och granvåningar.
   Allt räknas fram när spelet startar. Attributet "ao" är mörkare i skrymslen och bakas in av build i world.js. */
import * as THREE from '../vendor/three/three.module.js';
import { clamp, mix } from './util.js';

const P = Math.PI;
const geometry = (pos, idx, { nor, ao } = {}) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
  if (ao) g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1));
  return g;
};

/* Två färger på samma form. dusted: täcket ligger på ytor som vetter uppåt. fade: tonar med höjden. */
export const dusted = (base, cover, from = 0.35, to = 0.6) => ({ a: base, b: cover, up: [from, to] });
export const fade = (low, high, from, to) => ({ a: low, b: high, y: [from, to] });

/* Grov variant av en färdig form, för allt som är långt bort: hörn i samma ruta slås ihop om de vetter åt samma håll och har ungefär samma färg.
   cell = rutans storlek i formens egna mått. */
export function coarse(geo, cell) {
  const read = (a, size) => { const out = new Float32Array(a.count * size), get = [i => a.getX(i), i => a.getY(i), i => a.getZ(i), i => a.getW(i)]; for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = get[k](i); return out; };
  const P0 = geo.attributes.position.array, N = read(geo.attributes.normal, 3), C = read(geo.attributes.color, 4), src = geo.index.array, seen = new Map(), to = new Int32Array(P0.length / 3), sum = [], idx = [], done = new Set();
  const q = v => Math.round(v / cell) + 512, way = v => (v > 0.35 ? 2 : v < -0.35 ? 0 : 1), hue = v => (v > 0.55 ? 2 : v > 0.2 ? 1 : 0);
  for (let i = 0; i < to.length; i++) {
    const a = i * 3, b = i * 4, key = (((q(P0[a]) * 1024 + q(P0[a + 1])) * 1024 + q(P0[a + 2])) * 729 + way(N[a]) + 3 * way(N[a + 1]) + 9 * way(N[a + 2]) + 27 * hue(C[b]) + 81 * hue(C[b + 1]) + 243 * hue(C[b + 2])) * 2 + (C[b + 3] < 0 ? 1 : 0);
    let n = seen.get(key); if (n === undefined) { n = sum.length; seen.set(key, n); sum.push(new Float64Array(11)); }
    const s = sum[n]; to[i] = n; for (let k = 0; k < 3; k++) { s[k] += P0[a + k]; s[3 + k] += N[a + k]; } for (let k = 0; k < 4; k++) s[6 + k] += C[b + k]; s[10]++;
  }
  for (let i = 0; i < src.length; i += 3) {
    let a = to[src[i]], b = to[src[i + 1]], c = to[src[i + 2]]; if (a === b || b === c || a === c) continue;
    while (a > b || a > c) [a, b, c] = [b, c, a]; const key = (a * 65536 + b) * 65536 + c; if (!done.has(key)) { done.add(key); idx.push(a, b, c); }
  }
  const out = new THREE.BufferGeometry(), n = sum.length, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint16Array(n * 4); out.setIndex(idx);
  sum.forEach((s, i) => { const l = Math.hypot(s[3], s[4], s[5]) || 1; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = s[k] / s[10]; nor[i * 4 + k] = Math.round(s[3 + k] / l * 127); } for (let k = 0; k < 4; k++) col[i * 4 + k] = THREE.DataUtils.toHalfFloat(s[6 + k] / s[10]); });
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); out.setAttribute('color', new THREE.Float16BufferAttribute(col, 4)); return out;
}

/* En klot där trianglarna delar hörn, så att ytan blir slät */
const spheres = {};
const sphere = detail => (spheres[detail] ??= (() => {
  const p = new THREE.IcosahedronGeometry(1, detail).attributes.position, seen = new Map(), pts = [], idx = [];
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], key = v.map(n => Math.round(n * 1e4)).join(); if (!seen.has(key)) { seen.set(key, pts.length); pts.push(v); } idx.push(seen.get(key)); }
  return { pts, idx };
})());

/* Flera klot [x, y, z, radie] som smälter ihop till EN yta. Används till trädkronor, stenar, snö och djur.
   k = hur mjukt de går ihop, rough = ojämn yta. Klot som inte rör varandra blir egna klumpar. */
export function lump(balls, how = {}) {
  const groups = []; for (const b of balls) { const near = groups.filter(g => g.some(q => Math.hypot(q[0] - b[0], q[1] - b[1], q[2] - b[2]) < (q[3] + b[3]) * 0.95)); for (const g of near) groups.splice(groups.indexOf(g), 1); groups.push([b, ...near.flat()]); }
  if (groups.length === 1) return oneLump(balls, how);
  const fine = { ...how, detail: Math.max(1, Math.ceil((how.detail ?? 3) / Math.sqrt(groups.length))) };   // många små klumpar behöver inte vara lika fina som en stor
  const pos = [], nor = [], ao = [], idx = []; for (const g of groups) { const q = oneLump(g, fine), n = pos.length / 3; for (const [to, name] of [[pos, 'position'], [nor, 'normal'], [ao, 'ao']]) for (const v of q.attributes[name].array) to.push(v); for (const v of q.index.array) idx.push(v + n); }
  return geometry(pos, idx, { nor, ao });
}
function oneLump(balls, { detail = 3, k = 0.25, rough = 0, freq = 3 } = {}) {
  const dist = (x, y, z) => {
    let d = 1e6;
    for (const [bx, by, bz, r] of balls) { const e = Math.hypot(x - bx, y - by, z - bz) - r, h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; }
    return rough ? d + rough * Math.sin(x * freq + 1.3) * Math.sin(y * freq * 1.1 + 2) * Math.sin(z * freq * 0.9 + 4) : d;
  };
  const sum = balls.reduce((s, b) => s + b[3] ** 3, 0), c = [0, 1, 2].map(i => balls.reduce((s, b) => s + b[i] * b[3] ** 3, 0) / sum);
  const far = Math.max(...balls.map(b => Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]) + b[3])) + k, size = balls.reduce((s, b) => s + b[3], 0) / balls.length * 0.6;
  const { pts, idx } = sphere(detail), pos = [], nor = [], ao = [];
  for (const [dx, dy, dz] of pts) {
    let t = far; for (let i = 0; i < 40; i++) { const e = dist(c[0] + dx * t, c[1] + dy * t, c[2] + dz * t); if (e < 0.003) break; t = Math.max(0.02, t - e * 0.9); }
    const x = c[0] + dx * t, y = c[1] + dy * t, z = c[2] + dz * t, h = 0.012;
    const n = [dist(x + h, y, z) - dist(x - h, y, z), dist(x, y + h, z) - dist(x, y - h, z), dist(x, y, z + h) - dist(x, y, z - h)], l = Math.hypot(...n) || 1;
    pos.push(x, y, z); nor.push(n[0] / l, n[1] / l, n[2] / l);
    ao.push(mix(0.55, 1, clamp(dist(x + n[0] / l * size, y + n[1] / l * size, z + n[2] / l * size) / size, 0, 1)));
  }
  return geometry(pos, idx, { nor, ao });
}

/* Rör genom punkterna, med egen tjocklek vid varje punkt: stammar, rötter, lianer, horn */
export function limb(points, radii, sides = 7) {
  const pts = points.map(p => new THREE.Vector3(...p)), way = pts.at(-1).clone().sub(pts[0]).normalize(), pos = [], idx = [], n = pts.length;
  const ref = Math.abs(way.y) < 0.75 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  pts.forEach((p, i) => {
    t.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); u.crossVectors(ref, t).normalize(); v.crossVectors(t, u);
    const r = Array.isArray(radii) ? radii[i] : radii;
    for (let j = 0; j < sides; j++) { const a = j / sides * P * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; pos.push(p.x + u.x * c + v.x * s, p.y + u.y * c + v.y * s, p.z + u.z * c + v.z * s); }
    if (i) for (let j = 0; j < sides; j++) { const a = (i - 1) * sides + j, b = (i - 1) * sides + (j + 1) % sides; idx.push(a, b, a + sides, b, b + sides, a + sides); }
  });
  const end = pos.length / 3; pos.push(...pts[n - 1].toArray()); for (let j = 0; j < sides; j++) idx.push((n - 1) * sides + j, (n - 1) * sides + (j + 1) % sides, end);
  return geometry(pos, idx);
}
/* En hängande linje mellan två punkter */
export const sag = (a, b, down, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [mix(a[0], b[0], t), mix(a[1], b[1], t) - down * 4 * t * (1 - t), mix(a[2], b[2], t)]; });

/* Ett blad längs +x med mittnerv. lift = vinkel vid fästet, bend = hur mycket det böjer sig nedåt, jag = flikig kant */
export function blade(length, width, { segs = 5, lift = 0.7, bend = 1.3, fold = 0.25, jag = 0, wide = 0.75 } = {}) {
  const pos = [], ao = [], idx = []; let x = 0, y = 0;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, a = lift - bend * t, w = width * Math.sin(P * Math.min(1, t ** wide * 0.97 + 0.03)) ** 0.8 * (i % 2 ? 1 : 1 - jag), out = jag * length / segs * 0.5;
    pos.push(x, y, 0, x + (i < segs ? out : 0), y + w * fold, -w, x + (i < segs ? out : 0), y + w * fold, w); ao.push(0.7 + 0.35 * t, 0.62 + 0.5 * t, 0.62 + 0.5 * t);
    x += Math.cos(a) * length / segs; y += Math.sin(a) * length / segs;
  }
  for (let i = 0; i < segs; i++) { const c = i * 3, l = c + 1, r = c + 2; idx.push(c, r, c + 3, r, r + 3, c + 3, c, c + 3, l, l, c + 3, l + 3); }
  const n = pos.length / 3, top = idx.length; for (let i = 0; i < top; i += 3) idx.push(idx[i] + n, idx[i + 2] + n, idx[i + 1] + n);   // undersidan
  return geometry([...pos, ...pos], idx, { ao: [...ao, ...ao] });
}

/* Block med rundade kanter */
export function rbox(w, h, d, r = 0.08) {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2], v = new THREE.Vector3();
  r = Math.min(r, ...half);
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)].map((c, a) => Math.sign(c) * (Math.abs(c) > 0.4 ? half[a] : half[a] - r)), inner = at.map((c, a) => clamp(c, r - half[a], half[a] - r));
    v.set(at[0] - inner[0], at[1] - inner[1], at[2] - inner[2]).normalize(); p.setXYZ(i, inner[0] + v.x * r, inner[1] + v.y * r, inner[2] + v.z * r); n.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv'); return g;
}

/* Rotationskropp: [radie, höjd] nerifrån och upp. lobes gör kanten flikig, där tredje värdet i punkten är styrkan. twist vrider flikarna, som på en mjukglass. */
export function turned(profile, { sides = 14, lobes = 0, droop = 0, twist = 0 } = {}) {
  const pos = [], idx = [];
  profile.forEach(([r, y, k = 0], i) => {
    for (let j = 0; j < sides; j++) { const a = j / sides * P * 2, c = lobes ? Math.cos(a * lobes + i * twist) * k : 0; pos.push(Math.cos(a) * r * (1 + c), y - c * droop, -Math.sin(a) * r * (1 + c)); }
    if (i) for (let j = 0; j < sides; j++) { const a = (i - 1) * sides + j, b = (i - 1) * sides + (j + 1) % sides; idx.push(a, b, a + sides, b, b + sides, a + sides); }
  });
  return geometry(pos, idx);
}
/* En våning på en gran med hängande, flikiga grenar, och snötäcket som ligger på den */
export const tier = (r, h) => turned([[r * 0.3, h * 0.1], [r * 0.93, -h * 0.06, 0.13], [r, h * 0.02, 0.15], [r * 0.62, h * 0.36, 0.07], [r * 0.28, h * 0.74], [0.001, h]], { lobes: 7, droop: h * 0.7 });
export const tierSnow = (r, h) => turned([[r * 0.72, h * 0.2, 0.17], [r * 0.82, h * 0.27, 0.2], [r * 0.62, h * 0.47, 0.1], [r * 0.3, h * 0.82], [0.001, h * 1.08]], { lobes: 7, droop: h * 0.55 });

/* En damm med ojämn strand, vänd uppåt */
export function pond(r, seed = 1, squash = 0.75) {
  const pos = [0, 0, 0], idx = [], n = 28, ao = [0.82];
  for (const k of [0.75, 1]) for (let j = 0; j < n; j++) { const a = j / n * P * 2, q = r * k * (1 + 0.1 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 5 + seed * 2)); pos.push(Math.cos(a) * q, 0, -Math.sin(a) * q * squash); ao.push(k < 1 ? 0.88 : 1.12); }
  for (let j = 0; j < n; j++) { const a = 1 + j, b = 1 + (j + 1) % n; idx.push(0, a, b, a, a + n, b, b, a + n, b + n); }
  return geometry(pos, idx, { ao });
}
export const spin = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n * P * 2, i)).flat();

/* Rör eller klot med spiralränder: polkagrisar, klubbor och karameller. Varannan rand får färg a, varannan b (se striped).
   twist = hur mycket ränderna vrids mellan två punkter */
export function swirl(points, radii, { sides = 12, pairs = 3, twist = 0.4 } = {}) {
  const pts = points.map(p => new THREE.Vector3(...p)), n = pts.length, way = pts[n - 1].clone().sub(pts[0]).normalize(), rings = [], pos = [], nor = [], t = [], idx = [];
  const ref = Math.abs(way.y) < 0.75 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), rad = i => (Array.isArray(radii) ? radii[i] : radii);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], len = a.distanceTo(b) || 1, dir = b.clone().sub(a).normalize(), u = new THREE.Vector3().crossVectors(ref, dir).normalize(), v = new THREE.Vector3().crossVectors(dir, u), slope = (rad(Math.min(n - 1, i + 1)) - rad(Math.max(0, i - 1))) / len;
    rings.push(Array.from({ length: sides + 1 }, (_, j) => { const q = j / sides * P * 2 + i * twist, out = u.clone().multiplyScalar(Math.cos(q)).addScaledVector(v, Math.sin(q)); return { p: pts[i].clone().addScaledVector(out, rad(i)), n: out.addScaledVector(dir, -slope).normalize() }; }));
  }
  for (let i = 1; i < n; i++) for (let j = 0; j < sides; j++) {
    const k = pos.length / 3; for (const q of [rings[i - 1][j], rings[i - 1][j + 1], rings[i][j], rings[i][j + 1]]) { pos.push(q.p.x, q.p.y, q.p.z); nor.push(q.n.x, q.n.y, q.n.z); t.push(Math.floor(j / sides * pairs * 2) % 2); }
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const g = geometry(pos, idx, { nor }); g.setAttribute('rand', new THREE.Float32BufferAttribute(t, 1)); return g;
}
export const striped = (a, b) => ({ a, b, rand: true });
/* Ett klot eller en platt klubba av swirl. flat < 1 gör den platt längs z. */
export const swirlBall = (r, { flat = 1, n = 10, twist = 0.3, pairs = 4, sides = 16 } = {}) => swirl(Array.from({ length: n + 1 }, (_, i) => [0, 0, -Math.cos(i / n * P) * r * flat]), Array.from({ length: n + 1 }, (_, i) => Math.max(0.001, Math.sin(i / n * P) * r)), { sides, pairs, twist });
/* Punkter jämnt fördelade längs en mjuk kurva */
export const curve = (points, n) => new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))).getPoints(n).map(v => v.toArray());

/* Två runda ögon med vita, pupill och glimt. y och z = mitten, d = hur långt från mitten i sidled, r = radien. */
const bead = new THREE.SphereGeometry(1, 10, 7);
export const eyes = (y, z, d, r, iris = '#22212e') => [-1, 1].flatMap(a => [[bead, '#ffffff', [a * d, y, z], O, [r, r * 1.15, r * 0.6], 1.05], [bead, iris, [a * d * 0.94, y, z + r * 0.42], O, [r * 0.55, r * 0.68, r * 0.35]], [bead, '#ffffff', [a * d * 0.94 + r * 0.2, y + r * 0.3, z + r * 0.72], O, [r * 0.18, r * 0.18, r * 0.12], 1.3]]);
/* Svarta, blanka ögon med en glimt */
export const beady = (y, z, d, r, color = '#22212e') => [-1, 1].flatMap(a => [[bead, color, [a * d, y, z], O, [r, r * 1.2, r * 0.6]], [bead, '#ffffff', [a * d + r * 0.3, y + r * 0.45, z + r * 0.47], O, [r * 0.33, r * 0.33, r * 0.2], 1.3]]);
/* Flyttar, vrider och skalar en färdig lista med delar */
const placed = (p, r, s) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)), O = [0, 0, 0], I = [1, 1, 1];
export const onto = (parts, p, r = O, s = 1) => parts.map(([g, c, a = O, b = O, k = I, glow, flat]) => [g.clone().applyMatrix4(placed(a, b, k)).applyMatrix4(placed(p, r, [s, s, s])), c, O, O, I, glow, flat]);
