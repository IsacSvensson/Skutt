/* Figurerna: huvud med målat ansikte, hår i fyra frisyrer, kläder för varje miljö, och porträtten i menyn.
   Allt byggs i kod. Framåt är −z och varje del hänger från sin led. Rörelserna finns i avatar.js. */
import { THREE, V3, Color, Mesh, Group, renderer, env, matte, makeMatte, canvasTexture, build, box, ball, cyl } from './world.js';
import { fade, striped, swirl, swirlBall, turned, onto } from './former.js';
import { guitar } from './musik.js';
import { clamp, smooth } from './util.js';

export const LEN = { uarm: 0.235, farm: 0.215, thigh: 0.265, shin: 0.265, torso: 0.44, shoulder: 0.2, hip: 0.1, foot: 0.12 };
export const LOOK = { jacket: '#d62839', hat: '#2f7fb5', hair: 'kort', hairColor: '#4a2c1a', skin: '#f0b48c' };
const PI = Math.PI, sin = Math.sin, cos = Math.cos, two = [-1, 1];
// Färger blandas som ögat ser dem (sRGB), så att mörkt hår inte blir grått
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), hex = v => '#' + v.map(x => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, '0')).join('');
const mul = (c, f) => hex(rgb(c).map(x => x * f)), blend = (a, b, t) => { const q = rgb(b); return hex(rgb(a).map((x, i) => x + (q[i] - x) * t)); };

/* ---------- Mjuka grundformer ---------- */
// Nya normaler efter en omformning, även över sömmen där kanterna möts
function weld(g) {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) ?? sum.set(k, V3()).get(k); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); }
  for (let i = 0; i < p.count; i++) { const v = sum.get(key(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
const bend = (g, fn) => { const p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { fn(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); } return weld(g); };
// Rundad låda. n = hur kantig den är (2 = klot)
const soft = (w, h, d, n = 4, a = Math.max(w, h, d) > 0.08 ? 14 : 9, b = a === 9 ? 6 : 10) => {
  const g = new THREE.SphereGeometry(1, a, b), p = g.attributes.position, N = g.attributes.normal, v = V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); v.multiplyScalar((Math.abs(v.x) ** n + Math.abs(v.y) ** n + Math.abs(v.z) ** n) ** (-1 / n)); p.setXYZ(i, v.x * w, v.y * h, v.z * d);
    const f = (q, s) => Math.sign(q) * Math.abs(q) ** (n - 1) / s; v.set(f(v.x, w), f(v.y, h), f(v.z, d)).normalize(); N.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
};
// Svarvad form ur [höjd, radie], uppifrån och ner eller tvärtom, med mjuk kurva mellan punkterna
const turn = (list, seg = 14, steps = 2) => { const s = [...list].sort((a, b) => a[0] - b[0]).map(([y, r]) => new THREE.Vector2(Math.max(r, 0), y)); return new THREE.LatheGeometry(new THREE.SplineCurve(s).getPoints((s.length - 1) * steps).map(p => (p.x = Math.max(p.x, 0), p)), seg); };
// Rör längs en kurva med varierande tjocklek: hårslingor, flätor och remmar. Punkter: [x, y, z, radie]
const strand = (pts, seg = 8, round = 7) => {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V3(p[0], p[1], p[2]))), fr = curve.computeFrenetFrames(seg), pos = [], idx = [], v = V3();
  for (let i = 0; i <= seg; i++) { const t = i / seg, k = t * (pts.length - 1), a = Math.min(Math.floor(k), pts.length - 2), r = pts[a][3] + (pts[a + 1][3] - pts[a][3]) * (k - a), c = curve.getPoint(t);
    for (let j = 0; j < round; j++) { const w = j / round * PI * 2; v.copy(c).addScaledVector(fr.normals[i], cos(w) * r).addScaledVector(fr.binormals[i], sin(w) * r); pos.push(v.x, v.y, v.z); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < round; j++) { const a = i * round + j, b = i * round + (j + 1) % round; idx.push(a, b, a + round, b, b + round, a + round); }
  for (const [at, ring, flip] of [[0, 0, 1], [1, seg * round, 0]]) { const c = curve.getPoint(at), o = pos.length / 3; pos.push(c.x, c.y, c.z); for (let j = 0; j < round; j++) { const a = ring + j, b = ring + (j + 1) % round; flip ? idx.push(o, b, a) : idx.push(o, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return weld(g);
};
// Lurvig ring av päls
const fur = (R, r, seg = 26) => { const g = new THREE.TorusGeometry(R, r, 6, seg); return bend(g, v => { const a = Math.atan2(v.y, v.x), d = Math.hypot(v.x, v.y) - R, k = 1 + 0.2 * sin(a * 9) * cos(a * 4 + v.z * 40); const q = R + d * k; v.set(cos(a) * q, sin(a) * q, v.z * k); }).rotateX(PI / 2); };

/* ---------- Huvudet ---------- */
const MID = 0.31, FACE = 0.72;                 // huvudets mitt över halsen, och hur stor yta ansiktsbilden täcker
// En punkt på huvudet. az = 0 är rakt fram, + mot figurens högra sida (+x). lift = så mycket utanför huden
function skull(d, lift = 0) {
  const t = clamp((0.12 - d.y) / 1.12, 0, 1) ** 1.5, front = smooth(0.1, -0.6, d.z);
  const cheek = 0.085 * Math.exp(-(((d.y + 0.3) / 0.27) ** 2)) * front * Math.exp(-(((Math.abs(d.x) - 0.6) / 0.3) ** 2));
  const chin = 0.05 * Math.exp(-(((d.y + 0.86) / 0.2) ** 2)) * front, k = 1 + lift + cheek;
  return V3(d.x * 0.338 * (1 - 0.21 * t) * k, d.y * 0.345 * (1 + lift), d.z * 0.312 * (1 - 0.15 * t + chin) * k);
}
const on = (az, el, lift = 0) => { const a = az * PI / 180, e = el * PI / 180; return skull(V3(sin(a) * cos(e), sin(e), -cos(a) * cos(e)), lift).add(V3(0, MID, 0)); };
const headGeo = (() => {
  const g = new THREE.SphereGeometry(1, 34, 26), p = g.attributes.position, uv = g.attributes.uv, v = V3();
  for (let i = 0; i < p.count; i++) { v.copy(skull(v.fromBufferAttribute(p, i))); const back = v.z > 0.06; uv.setXY(i, back ? (v.x > 0 ? 0.02 : 0.98) : 0.5 - v.x / FACE, 0.5 + v.y / FACE); p.setXYZ(i, v.x, v.y + MID, v.z); }
  return weld(g);
})();

/* Ansiktet målas i sex uttryck på samma bild, så att det går att byta utan ny textur */
export const MOODS = ['glad', 'oj', 'nojd', 'skratt', 'blink', 'bus'];
const T = 512, faces = {};
const faceFor = (skin, hair) => (faces[skin + hair] ??= canvasTexture(T * 3, T * 2, (c, W, H) => {
  const dark = mul(skin, 0.62), warm = blend(skin, '#d8452f', 0.42), brow = mul(hair, new Color(hair).getHSL({}).l > 0.45 ? 0.62 : 0.85), light = new Color(skin).getHSL({}).l > 0.4;
  c.fillStyle = skin; c.fillRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round';
  const line = (color, w, ...cmd) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(cmd[0], cmd[1]); c.quadraticCurveTo(...cmd.slice(2)); c.stroke(); };
  const glow = (x, y, r, color, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, color + '00'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };
  const dot = (x, y, rx, ry, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
  MOODS.forEach((mood, n) => {
    c.save(); c.translate((n % 3) * T, Math.floor(n / 3) * T); c.beginPath(); c.rect(0, 0, T, T); c.clip();
    glow(256, 330, 150, warm, 0.1);
    for (const s of two) {
      c.save(); c.translate(256, 0); c.scale(s, 1);
      glow(142, 330, 54, warm, light ? 0.75 : 0.5);                                      // rosiga kinder
      const X = 90, Y = 258, shut = mood === 'skratt' || mood === 'blink', wide = mood === 'oj' ? 1.1 : mood === 'bus' ? 0.86 : 1;
      if (shut) {                                                                       // blundande ögon: en glad båge, eller en stilla
        const up = mood === 'skratt' ? -34 : 24; line('#2a1712', 13, X - 46, Y + 10, X, Y + 10 + up * 1.5, X + 48, Y + 8);
        for (const d of [44]) line('#2a1712', 7, X + d, Y + 4 + up * 0.35, X + d + 10, Y - 2 + up * 0.3, X + d + 15, Y - 10 + up * 0.3);
      } else {
        glow(X, Y + 4, 82, dark, 0.28);
        const eye = () => { c.beginPath(); c.moveTo(X - 50, Y + 14); c.bezierCurveTo(X - 44, Y - 58 * wide, X + 32, Y - 74 * wide, X + 53, Y + 2); c.bezierCurveTo(X + 48, Y + 62, X - 34, Y + 70, X - 50, Y + 14); };
        eye(); c.fillStyle = '#fffdf8'; c.fill(); c.save(); eye(); c.clip();
        const ix = X - 3, iy = Y + 1, g = c.createRadialGradient(ix, iy + 16, 4, ix, iy, 41); g.addColorStop(0, '#c98244'); g.addColorStop(0.55, '#7b4320'); g.addColorStop(1, '#3a1c0e');
        dot(ix, iy, 40, 44, '#2b150b'); dot(ix, iy, 37, 41, g); dot(ix, iy, 20, 23, '#140a07');
        for (let i = 0; i < 18; i++) { const a = i * 0.35; line('rgba(255,190,120,.22)', 2, ix + cos(a) * 22, iy + sin(a) * 25, ix + cos(a) * 28, iy + sin(a) * 31, ix + cos(a) * 34, iy + sin(a) * 38); }
        c.fillStyle = 'rgba(60,30,30,.28)'; c.fillRect(X - 60, Y - 80, 130, 46 + 8 * (1 - wide));  // skugga från ögonlocket
        c.restore();
        dot(ix - s * 13, iy - 15, 12, 14, '#ffffff'); dot(ix + s * 14, iy + 17, 6, 7, 'rgba(255,255,255,.8)');
        c.strokeStyle = '#2a1712'; c.lineWidth = 11; c.beginPath(); c.moveTo(X - 51, Y + 12); c.bezierCurveTo(X - 44, Y - 58 * wide, X + 32, Y - 74 * wide, X + 55, Y); c.stroke();
        for (const [d, h] of [[52, -16]]) line('#2a1712', 7, X + d - 4, Y + h * wide, X + d + 7, Y + h * wide - 5, X + d + 13, Y + h * wide - 14);
        line(dark, 4, X - 38, Y - 58 * wide, X + 4, Y - 84 * wide, X + 44, Y - 50 * wide); line(dark, 3, X - 26, Y + 58, X + 4, Y + 66, X + 34, Y + 50);
      }
      // Ögonbrynen bär mycket av uttrycket
      const lift = { oj: -22, bus: 12, skratt: -8, nojd: -2 }[mood] ?? -6, tilt = { oj: 4, bus: 20 }[mood] ?? -3;
      c.strokeStyle = brow; for (const [w, o] of [[19, 0], [12, 1]]) { c.lineWidth = w; c.beginPath(); c.moveTo(X - (o ? 48 : 34), 176 + lift + tilt); c.quadraticCurveTo(X + 6, 146 + lift, X + (o ? 54 : 34), 176 + lift - tilt * 0.4); c.stroke(); }
      c.restore();
    }
    glow(256, 322, 30, warm, 0.35);
    // Munnen
    const M = 372, lip = blend(skin, '#8a2a22', 0.62);
    if (mood === 'oj') { dot(256, M + 12, 27, 34, '#5d1420'); dot(256, M + 30, 18, 14, '#d9606a'); c.strokeStyle = lip; c.lineWidth = 6; c.beginPath(); c.ellipse(256, M + 12, 28, 35, 0, 0, 7); c.stroke(); }
    else if (mood === 'nojd' || mood === 'blink') { line(lip, 9, 200, M - 6, 256, M + 38, 312, M - 6); line(lip, 6, 194, M - 12, 197, M - 4, 205, M - 2); line(lip, 6, 318, M - 12, 315, M - 4, 307, M - 2); }
    else if (mood === 'bus') { line(lip, 9, 208, M + 8, 262, M + 34, 314, M - 12); line(lip, 6, 320, M - 20, 316, M - 12, 308, M - 7); }
    else {
      const w = mood === 'skratt' ? 74 : 64, d = mood === 'skratt' ? 76 : 58, mouth = () => { c.beginPath(); c.moveTo(256 - w, M - 14); c.quadraticCurveTo(256, M + 10, 256 + w, M - 14); c.bezierCurveTo(256 + w * 0.8, M + d, 256 - w * 0.8, M + d, 256 - w, M - 14); };
      mouth(); c.fillStyle = '#5d1420'; c.fill(); c.save(); mouth(); c.clip(); dot(256, M + d * 0.72, w * 0.52, 22, '#e0656f');
      c.fillStyle = '#fffdf8'; c.beginPath(); c.moveTo(256 - w, M - 22); c.lineTo(256 + w, M - 22); c.lineTo(256 + w * 0.8, M + 6); c.quadraticCurveTo(256, M + 27, 256 - w * 0.8, M + 6); c.fill(); c.restore();
      mouth(); c.strokeStyle = lip; c.lineWidth = 6; c.stroke(); for (const s of two) line(lip, 6, 256 + s * (w + 5), M - 23, 256 + s * (w + 3), M - 14, 256 + s * (w - 6), M - 11);
    }
    line(blend(skin, dark, 0.45), 5, 242, 436, 256, 442, 270, 436);
    c.restore();
  });
}));

/* ---------- Håret ---------- */
// Själva hårbotten: en skålad yta från hårfästet till hjässan, med fåror som följer håret
function hairCap(line, thick) {
  const A = 48, E = 9, pos = [], idx = [];
  for (let j = 0; j <= E; j++) for (let i = 0; i < A; i++) { const az = i / A * 360, from = line(az), el = from + (89 - from) * (j / E) ** 1.15, r = j === 0 ? 0 : thick * Math.min(1, 0.7 + j * 0.15) + 0.012 * sin(az * PI / 180 * 16) * (1 - j / E); const p = on(az, el, r); pos.push(p.x, p.y, p.z); }
  for (let j = 0; j < E; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A; idx.push(a, a + A, b, b, a + A, b + A); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return weld(g);
}
const lineFor = (front, side, back) => az => { const a = Math.min(az, 360 - az); return a < 62 ? front : a < 105 ? front + (side - front) * smooth(62, 84, a) : side + (back - side) * smooth(105, 150, a); };
// En slinga som följer huvudet: [azimut, höjd, utanför huden, tjocklek]
const lock = (...p) => strand(p.map(([az, el, l, r]) => { const v = on(az, el, l); return [v.x, v.y, v.z, r]; }), 7, 7);
const caps = {};
function hairParts(style, color, bare) {
  const light = blend(color, '#ffb070', 0.13), dark = mul(color, 0.8), out = [];
  const cap = caps[style] ??= hairCap(style === 'hastsvans' ? lineFor(34, 4, -36) : style === 'flator' ? lineFor(33, -8, -30) : lineFor(33, -2, -34), style === 'lockar' ? 0.08 : 0.07);
  out.push([cap, color]);
  if (style === 'kort') {
    [[-52, -40, 16], [-34, -14, 12], [-16, 6, 14], [4, 24, 15], [24, 40, 18], [42, 50, 20]].forEach(([a, b, e], i) => out.push([lock([a, 44, 0.08, 0.03], [(a + b) / 2, 32, 0.12, 0.05], [b, e, 0.075, 0.008]), i % 2 ? light : color]));
    for (const s of two) out.push([lock([s * 74, 24, 0.07, 0.035], [s * 76, 2, 0.06, 0.035], [s * 72, -16, 0.02, 0.006]), color]);
  }
  if (style === 'flator' || style === 'hastsvans') {
    for (const s of two) { out.push([lock([s * 4, 46, 0.08, 0.02], [s * 24, 34, 0.12, 0.05], [s * 50, 20, 0.1, 0.045], [s * 68, 2, 0.05, 0.01]), s < 0 ? light : color]); out.push([lock([s * 58, 30, 0.08, 0.03], [s * 72, 6, 0.09, 0.034], [s * 70, -20, 0.05, 0.018], [s * 66, -34, 0.05, 0.005]), color]); }
    if (style === 'hastsvans') out.push([lock([8, 44, 0.09, 0.02], [-8, 30, 0.13, 0.036], [-22, 13, 0.07, 0.006]), light]);
  }
  if (style === 'lockar') {
    const curl = new THREE.SphereGeometry(1, 9, 7);
    for (let i = 0; i < 30; i++) { const a = -168 + i * 11.6, q = Math.abs(a), el = (q < 60 ? 17 : q < 95 ? 4 : -22) + (i % 3) * (q < 60 ? 4 : 8) - (q > 60 && i % 2 ? 14 : 0), p = on(a, el, q < 60 ? 0.07 : 0.11), r = (q < 60 ? 0.048 : 0.062) + (i * 7 % 5) * 0.006; out.push([curl, [color, light, dark][i % 3], [p.x, p.y, p.z], [i, i * 2, 0], [r, r * 0.92, r]]); }
    if (bare) for (let i = 0; i < 26; i++) { const p = on(i * 137.5, 38 + (i * 17 % 50), 0.13); out.push([curl, [light, color, dark][i % 3], [p.x, p.y, p.z], [0, 0, 0], [0.075, 0.07, 0.075]]); }
  } else for (const [a, e] of [[108, -34], [124, -42], [141, -47], [160, -50], [180, -52], [200, -50], [219, -47], [236, -42], [252, -34]]) if (style !== 'hastsvans') out.push([lock([a, 22, 0.03, 0.04], [a, -12, 0.07, 0.052], [a + 5, e, 0.05, 0.008]), a % 8 ? color : light]);
  return out;
}
// Det som svänger fritt: flätor och hästsvans. Varje del hänger från sitt fäste.
function tails(style, color, tie, bare) {
  const light = blend(color, '#ffb070', 0.14), dark = mul(color, 0.8);
  if (style === 'flator') return two.map(s => ({ at: [s * 0.27, MID - 0.13, 0.09], parts: [
    ...Array.from({ length: 6 }, (_, i) => two.map(k => [new THREE.SphereGeometry(1, 10, 8), i % 2 ? light : color, [s * 0.012 * i + k * 0.024, -0.04 - i * 0.052, 0.004 * k], [0, 0, k * 0.65], [0.052 - i * 0.003, 0.043, 0.05 - i * 0.003]])).flat(),
    [new THREE.TorusGeometry(0.03, 0.015, 6, 12).rotateX(PI / 2), tie, [s * 0.07, -0.355, 0]], [strand([[s * 0.07, -0.35, 0, 0.026], [s * 0.078, -0.4, 0.005, 0.04], [s * 0.075, -0.47, 0, 0.004]]), dark]] }));
  if (style === 'hastsvans') { const y = bare ? 0.12 : -0.1; return [{ at: [0, MID + y, 0.31], parts: [
    [new THREE.TorusGeometry(0.045, 0.022, 7, 14), tie, [0, 0, 0.02], [0.3, 0, 0]], [strand([[0, 0, -0.03, 0.045], [0, 0.03, 0.09, 0.075], [0, -0.09, 0.19, 0.092], [0.01, -0.25, 0.2, 0.078], [0.03, -0.42, 0.13, 0.008]], 12, 10), color],
    ...two.map(s => [strand([[s * 0.02, 0.02, 0.02, 0.03], [s * 0.055, 0, 0.14, 0.05], [s * 0.07, -0.17, 0.2, 0.042], [s * 0.035, -0.36, 0.2, 0.005]], 10, 7), s < 0 ? light : dark])] }]; }
  return [];
}

/* ---------- Huvudbonader ---------- */
const knits = {};
const knitFor = hat => (knits[hat] ??= canvasTexture(1024, 256, (c, w, h) => {
  const pale = blend(hat, '#ffffff', 0.88), deep = mul(hat, 0.72), lite = blend(hat, '#ffffff', 0.22); c.fillStyle = hat; c.fillRect(0, 0, w, h);
  c.fillStyle = pale; c.fillRect(0, 98, w, 72); c.fillStyle = hat;                      // ljust band med mönster
  for (let x = 0; x < w; x += 64) { for (const [y, d] of [[102, 1], [166, -1]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 32, y + d * 13); c.lineTo(x + 64, y); c.closePath(); c.fill(); }
    c.save(); c.translate(x + 32, 134); c.strokeStyle = hat; c.lineWidth = 5; for (let i = 0; i < 4; i++) { c.rotate(PI / 4); c.beginPath(); c.moveTo(-15, 0); c.lineTo(15, 0); c.stroke(); } c.restore();
    c.fillStyle = hat; c.fillRect(x - 5, 129, 10, 10); c.fillStyle = pale; for (const [dx, y] of [[16, 78], [48, 78], [32, 58], [0, 58]]) c.fillRect(x + dx - 4, y, 8, 8); c.fillStyle = hat; }
  for (let y = 0; y < 184; y += 8) for (let x = 0; x < w; x += 8) { c.strokeStyle = 'rgba(20,30,60,.16)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 4, y + 6); c.lineTo(x + 8, y); c.stroke(); }
  for (let x = 0; x < w; x += 16) { c.fillStyle = deep; c.fillRect(x, 186, 5, 70); c.fillStyle = lite; c.fillRect(x + 7, 186, 5, 70); } c.fillStyle = 'rgba(10,20,50,.35)'; c.fillRect(0, 180, w, 7);
}));
const beanie = (() => { const g = turn([[0, 0.33], [0.012, 0.366], [0.05, 0.384], [0.098, 0.376], [0.116, 0.358], [0.17, 0.37], [0.25, 0.348], [0.33, 0.283], [0.39, 0.18], [0.42, 0.07], [0.425, 0]], 36), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setY(i, p.getY(i) / 0.425); return g; })();
const band = (() => { const g = turn([[0, 0.352], [0.012, 0.366], [0.045, 0.372], [0.078, 0.366], [0.09, 0.352]], 36), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setY(i, 0.32 + p.getY(i) / 0.09 * 0.32); return g; })();
const fedora = bend(turn([[-0.004, 0.3], [0, 0.4], [0.004, 0.49], [0.016, 0.505], [0.028, 0.49], [0.034, 0.4], [0.05, 0.362], [0.14, 0.35], [0.24, 0.318], [0.29, 0.26], [0.3, 0.14], [0.296, 0]], 40), v => {
  const r = Math.hypot(v.x, v.z), side = (v.x / (r || 1)) ** 2, out = clamp((r - 0.37) / 0.135, 0, 1); v.y += out ** 1.4 * (0.1 * side - 0.05 * (1 - side)); v.z *= 1 + 0.04 * out;
  if (v.y > 0.2 && r < 0.3) v.y -= 0.075 * Math.exp(-((v.x / 0.09) ** 2)) * smooth(0.2, 0.28, v.y); if (v.y > 0.12 && r > 0.2 && v.z < 0) { const pinch = smooth(0.12, 0.27, v.y) * Math.exp(-(((Math.abs(v.x) - 0.17) / 0.09) ** 2)); v.z += 0.045 * pinch; } });
const pompom = (() => { const g = new THREE.IcosahedronGeometry(1, 2); return bend(g, v => { v.multiplyScalar(1 + 0.13 * sin(v.x * 17 + 1) * sin(v.y * 19) * sin(v.z * 15 + 2) + 0.05 * sin(v.x * 31) * sin(v.z * 29)); }); })();

/* ---------- Kroppen ---------- */
// Godisvärldens packning: en polkagrisrulle på tvären och en klubba som sticker upp
const candyRoll = pale => [[swirl(Array.from({ length: 9 }, (_, i) => [-0.22 + i * 0.055, 0.262, 0.01]), 0.07, { sides: 12, pairs: 3, twist: 0.35 }), striped('#ee3355', '#fffafc')], ...two.map(s => [ball, '#fffafc', [s * 0.22, 0.262, 0.01], [0, 0, 0], [0.012, 0.068, 0.068]]), [strand([[0.13, 0.1, 0.06, 0.011], [0.17, 0.36, 0.06, 0.011]], 4, 6), '#fffafc'], [swirlBall(0.085, { flat: 0.32, n: 10, twist: 0.3, pairs: 3, sides: 12 }), striped('#6fcdf2', '#fffafc'), [0.182, 0.42, 0.06]], [soft(0.085, 0.022, 0.05, 3), pale, [0, -0.09, 0.115]]];
// Hatten är en virvel av mjukglass med strössel och ett körsbär
const swirlHat = hat => { const lite = blend(hat, '#ffffff', 0.35), y = MID + 0.13; return [[turned([[0.3, -0.02], [0.405, 0.01], [0.415, 0.05], [0.35, 0.085]], { sides: 30, lobes: 10 }), '#f0bf7c', [0, y, 0.012], [0.12, 0, 0]], [turned([[0.3, 0.05], [0.375, 0.09, 0.05], [0.365, 0.15, 0.06], [0.27, 0.19, 0.05], [0.29, 0.24, 0.07], [0.19, 0.29, 0.07], [0.19, 0.335, 0.07], [0.07, 0.4, 0.05], [0.001, 0.43]], { sides: 30, lobes: 6, twist: 0.8 }), fade(hat, lite, y + 0.02, y + 0.42), [0, y, 0.012], [0.12, 0, 0]], [ball, '#ee3355', [0, y + 0.45, 0.066], [0, 0, 0], [0.06, 0.058, 0.06], 1.05], [ball, '#ffc4cf', [-0.02, y + 0.475, 0.02], [0, 0, 0], [0.014, 0.012, 0.012]],
  ...Array.from({ length: 20 }, (_, i) => { const a = i * 2.4, r = i % 2 ? 0.365 : 0.275, h = i % 2 ? 0.125 : 0.25; return [ball, ['#ffffff', '#ffd84f', '#6fcdf2', '#ff7fb0'][i % 4], [cos(a) * r, y + h - sin(a) * r * 0.12, 0.03 + sin(a) * r], [i, i * 2, 0], [0.011, 0.03, 0.011]]; })]; };
const flake = (x, y, z, s, color) => [0, 1, 2].flatMap(i => { const a = i * PI / 3; return [[box, color, [x, y, z], [0, 0, a], [s * 2, s * 0.24, 0.012]], ...two.flatMap(e => two.map(k => [box, color, [x + cos(a) * s * 0.66 * e + cos(a + k * 1.05) * s * 0.17 * e, y + sin(a) * s * 0.66 * e + sin(a + k * 1.05) * s * 0.17 * e, z], [0, 0, a + k * 1.05], [s * 0.42, s * 0.2, 0.012]]))]; });
const leaf = (x, y, z, s, color) => [[ball, color, [x, y, z], [0, 0, -0.6], [s * 0.55, s, 0.012]], [box, mul(color, 0.7), [x, y, z + 0.008], [0, 0, -0.6], [0.008, s * 2.1, 0.012]]];
// TV-spelsvärldens packning: en rullad matta av klossar och en handkontroll på fickan
const gamePack = bag => [...['#f0413c', '#ffcb2e', '#35b558', '#2f7df0'].flatMap((k, i) => [[box, k, [-0.165 + i * 0.11, 0.262, 0.01], [0, 0, 0], [0.106, 0.12, 0.13]], ...two.map(s => [cyl, k, [-0.165 + i * 0.11 + s * 0.026, 0.33, 0.01], [0, 0, 0], [0.018, 0.022, 0.018], 1.05])]), [soft(0.1, 0.034, 0.026, 3), '#fbfcff', [0, -0.08, 0.14]], ...two.map(s => [ball, '#fbfcff', [s * 0.082, -0.1, 0.14], [0, 0, s * 0.4], [0.032, 0.052, 0.024]]), [box, '#2a2d42', [-0.052, -0.074, 0.166], [0, 0, 0], [0.044, 0.014, 0.008]], [box, '#2a2d42', [-0.052, -0.074, 0.166], [0, 0, 0], [0.014, 0.044, 0.008]], ...[['#35b558', 0, -1], ['#f0413c', 1, 0], ['#2f7df0', 0, 1], ['#ffcb2e', -1, 0]].map(([k, x, y]) => [ball, k, [0.052 + x * 0.015, -0.074 + y * 0.015, 0.166], [0, 0, 0], [0.009, 0.009, 0.007], 1.2])];
// En bakvänd keps med knapp, och hörlurar med mikrofon
const gameHat = hat => { const y = MID + 0.13, deep = mul(hat, 0.75); return [[turn([[-0.02, 0.36], [0, 0.378], [0.05, 0.38], [0.14, 0.36], [0.23, 0.3], [0.3, 0.2], [0.335, 0.08], [0.34, 0]], 32), hat, [0, y, 0.012], [0.1, 0, 0]], [turn([[-0.02, 0.374], [0, 0.39], [0.035, 0.39], [0.045, 0.374]], 32), deep, [0, y, 0.012], [0.1, 0, 0]], [soft(0.2, 0.018, 0.14, 2.6), deep, [0, y - 0.015, 0.42], [0.32, 0, 0]], [ball, deep, [0, y + 0.342, 0.045], [0, 0, 0], [0.035, 0.022, 0.035]], ...Array.from({ length: 3 }, (_, i) => [box, '#ffffff', [0, y + 0.13 + i * 0.028, 0.405 - i * 0.012], [-0.25, 0, 0], [[0.03, 0.09, 0.03][i], 0.026, 0.012]]),
  [new THREE.TorusGeometry(0.405, 0.024, 7, 26, PI), '#2a2d42', [0, MID + 0.02, 0.02], [0, 0, 0], [1.04, 1.22, 1]], ...two.flatMap(s => [[cyl, '#2a2d42', [s * 0.4, MID - 0.02, 0.02], [0, 0, PI / 2], [0.1, 0.07, 0.1]], [cyl, '#4fe0ff', [s * 0.44, MID - 0.02, 0.02], [0, 0, PI / 2], [0.066, 0.012, 0.066], 1.5]]), [strand([[-0.42, MID - 0.08, -0.02, 0.012], [-0.38, MID - 0.19, -0.2, 0.012], [-0.24, MID - 0.215, -0.31, 0.012]], 8, 6), '#2a2d42'], [ball, '#f0413c', [-0.235, MID - 0.215, -0.315], [0, 0, 0], [0.026, 0.024, 0.026], 1.1]]; };
// Musikvärldens packning: en elgitarr snett över ryggsäcken
const rockPack = gold => onto(guitar(gold ? '#d4213d' : '#f2b32c'), [0.02, -0.02, 0.165], [0, 0, 0.62], 0.31);
// En fiskarhatt med söm och en rund knapp
const rockHat = hat => { const y = MID + 0.13, deep = mul(hat, 0.78); return [[turn([[-0.02, 0.37], [0.06, 0.382], [0.17, 0.355], [0.25, 0.31], [0.285, 0.22], [0.295, 0.1], [0.297, 0]], 32), hat, [0, y, 0.012], [0.1, 0, 0]], [turn([[-0.02, 0.35], [-0.105, 0.53], [-0.085, 0.54], [0.035, 0.375]], 32), hat, [0, y, 0.012], [0.1, 0, 0]], [turn([[0.02, 0.38], [0.03, 0.394], [0.085, 0.39], [0.095, 0.37]], 32), deep, [0, y, 0.012], [0.1, 0, 0]], ...[[-0.06, 0.462], [-0.085, 0.505]].map(([h, q]) => [new THREE.TorusGeometry(q, 0.006, 4, 40).rotateX(PI / 2), deep, [0, y + h + 0.018, 0.012], [0.1, 0, 0]]),
  [cyl, '#ffffff', [0.2, y + 0.17, 0.3], [PI / 2 - 0.25, 0, -0.6], [0.06, 0.02, 0.06]], [cyl, '#d4213d', [0.205, y + 0.172, 0.31], [PI / 2 - 0.25, 0, -0.6], [0.04, 0.02, 0.04]]]; };
// j = sommarkläder (alla utom vinter), g = godisvärldens färger på dem, v = tv-spelsvärldens, m = musikvärldens
function bodyParts(look, j, g, v, m) {
  const { jacket, hat, skin } = look, deep = mul(jacket, 0.7), lite = blend(jacket, '#ffffff', 0.16), furc = '#f6efe2', gold = '#f0b93e', leather = g ? '#f0659a' : v ? '#eef2fb' : m ? '#33313f' : '#7a4a28', dark = g ? '#a33265' : v ? '#f0413c' : m ? '#f7ecd4' : '#4b2c18', [short, short2, short3] = g ? ['#8fdcf5', '#e8faff', '#5fb9dc'] : v ? ['#3f4a86', '#5f6cb0', '#2f3868'] : m ? ['#3c5c96', '#86a6d8', '#2c4576'] : ['#b59763', '#c9ac78', '#9a7c4c'], out = {};
  const near = (a, b) => { const p = new Color(a), q = new Color(b); return Math.hypot(p.r - q.r, p.g - q.g, p.b - q.b) < 0.25; }, bag = near(jacket, hat) ? (near(jacket, '#2f7fb5') || near(jacket, '#1f3b57') ? '#f2a541' : '#2f7fb5') : hat, glove = bag;
  const strap = s => strand([[s * 0.1, 0.36, 0.15, 0.022], [s * 0.125, 0.405, 0.02, 0.026], [s * 0.135, 0.33, -0.15, 0.026], [s * 0.155, 0.18, -0.205, 0.024], [s * 0.19, 0.05, -0.12, 0.018], [s * 0.2, 0.05, 0.06, 0.014]], 14, 7);
  const buckles = [...two.flatMap(s => [[strap(s), j ? leather : mul(bag, 0.72)], [soft(0.034, 0.024, 0.014), gold, [s * 0.15, 0.24, -0.21], [0.2, s * -0.4, 0]]])];
  if (!j) out.torso = [
    [turn([[-0.09, 0], [-0.085, 0.2], [-0.07, 0.262], [-0.035, 0.278], [0, 0.262], [0.05, 0.272], [0.1, 0.268], [0.13, 0.252], [0.17, 0.25], [0.24, 0.236], [0.28, 0.216], [0.33, 0.206], [0.39, 0.165], [0.43, 0.1], [0.44, 0]], 24, 2), jacket, [0, 0, 0], [0, 0, 0], [1, 1, 0.8]],
    [turn([[-0.095, 0.25], [-0.085, 0.276], [-0.055, 0.284], [-0.03, 0.278], [-0.02, 0.26]], 24, 2), deep, [0, 0, 0], [0, 0, 0], [1, 1, 0.81]],
    [soft(0.03, 0.2, 0.02), deep, [0, 0.14, -0.208], [0.04, 0, 0]], ...[0.03, 0.12, 0.21, 0.29].map(y => [ball, gold, [0, y, -0.232 + y * 0.03], [0, 0, 0], [0.014, 0.014, 0.01]]),
    ...two.flatMap(s => [[soft(0.062, 0.05, 0.02), lite, [s * 0.135, 0.045, -0.188], [0, s * -0.5, 0]], [soft(0.068, 0.02, 0.026), deep, [s * 0.135, 0.09, -0.192], [0, s * -0.5, 0]], [ball, gold, [s * 0.146, 0.086, -0.216], [0, 0, 0], [0.009, 0.009, 0.008]]]),
    [soft(0.036, 0.03, 0.012), bag, [-0.085, 0.27, -0.196], [0.15, 0.35, 0.12]], ...buckles,
    [soft(0.19, 0.1, 0.1, 2.6), jacket, [0, 0.385, 0.13], [-0.35, 0, 0]], [fur(0.165, 0.062, 30), furc, [0, 0.425, 0.012], [-0.16, 0, 0], [1.06, 1, 0.95]], [new THREE.TorusGeometry(0.115, 0.05, 8, 20).rotateX(PI / 2), hat, [0, 0.45, -0.03], [-0.12, 0, 0]], [soft(0.05, 0.035, 0.035, 3), mul(hat, 0.85), [0.055, 0.425, -0.17]]];
  else out.torso = [
    [turn([[-0.02, 0], [-0.01, 0.2], [0, 0.222], [0.06, 0.226], [0.14, 0.215], [0.24, 0.215], [0.32, 0.195], [0.38, 0.155], [0.42, 0.09], [0.43, 0]], 22, 2), jacket, [0, 0, 0], [0, 0, 0], [1, 1, 0.8]],
    [turn([[-0.13, 0], [-0.12, 0.19], [-0.08, 0.228], [-0.01, 0.226], [0.02, 0.2]], 22, 2), g || v || m ? short : '#a98a58', [0, 0, 0], [0, 0, 0], [1, 1, 0.84]],
    [turn([[-0.005, 0.22], [0.005, 0.238], [0.045, 0.238], [0.055, 0.22]], 22, 1), dark, [0, 0, 0], [0, 0, 0], [1, 1, 0.82]], [soft(0.044, 0.036, 0.016), gold, [0, 0.025, -0.196]], [soft(0.026, 0.018, 0.018), dark, [0, 0.025, -0.2]],
    ...two.map(s => [soft(0.036, 0.045, 0.03), leather, [s * 0.19, -0.02, -0.09], [0, s * -0.9, 0]]),
    [soft(0.022, 0.16, 0.014), deep, [0, 0.2, -0.186]], ...[0.1, 0.18, 0.26].map(y => [ball, gold, [0, y, -0.2], [0, 0, 0], [0.011, 0.011, 0.008]]),
    ...two.flatMap(s => [[soft(0.046, 0.04, 0.014), lite, [s * 0.105, 0.24, -0.168], [0.1, s * -0.45, 0]], [soft(0.05, 0.014, 0.018), deep, [s * 0.105, 0.278, -0.168], [0.1, s * -0.45, 0]], [soft(0.075, 0.02, 0.05, 3), lite, [s * 0.075, 0.405, -0.09], [0.5, s * 0.5, s * -0.35]]]),
    [ball, gold, [-0.105, 0.245, -0.188], [0, 0.4, 0], [0.018, 0.02, 0.01]], ...buckles, [turn([[0.36, 0.085], [0.5, 0.08]], 12, 1), skin], [new THREE.TorusGeometry(0.1, 0.034, 7, 18).rotateX(PI / 2), hat, [0, 0.41, -0.005], [-0.25, 0, 0]], [soft(0.05, 0.05, 0.02, 2.5), mul(hat, 0.86), [0, 0.355, -0.165], [0.3, 0, PI / 4]]];
  // Ryggsäcken syns mest i spelet, eftersom kameran är bakom figuren. Origo är dess mitt.
  const lid = mul(bag, 0.78), pale = blend(bag, '#ffffff', 0.14), mark = j ? gold : '#ffffff';
  out.pack = [[soft(0.165, 0.185, 0.095, 4), bag], [soft(0.172, 0.085, 0.108, 3.4), lid, [0, 0.12, 0.004]], [soft(0.12, 0.074, 0.05, 4), pale, [0, -0.085, 0.092]], [soft(0.126, 0.026, 0.054, 4), lid, [0, -0.026, 0.094]],
    ...two.flatMap(s => [[soft(0.036, 0.08, 0.062, 3), lid, [s * 0.178, -0.07, 0.01]], [soft(0.04, 0.018, 0.066, 3), leather, [s * 0.178, 0.006, 0.01]], [box, leather, [s * 0.085, 0.035, 0.105], [0, 0, 0], [0.024, 0.13, 0.012]], [soft(0.02, 0.016, 0.01), gold, [s * 0.085, 0, 0.116]]]),
    [strand([[-0.05, 0.19, 0, 0.012], [-0.045, 0.245, 0.004, 0.014], [0.045, 0.245, 0.004, 0.014], [0.05, 0.19, 0, 0.012]], 10, 6), leather],
    ...(g ? [[ball, '#fffafc', [0, 0.1, 0.112], [0, 0, 0], [0.05, 0.05, 0.014]], [new THREE.TorusGeometry(0.028, 0.009, 5, 12, 4.6), '#ee3355', [0, 0.1, 0.126]]] : v ? [[box, '#ffcb2e', [0, 0.1, 0.116], [0, 0, PI / 4], [0.06, 0.06, 0.012], 1.15]] : m ? [] : j ? leaf(0, 0.1, 0.112, 0.045, mark) : flake(0, 0.095, 0.118, 0.052, mark)), ...(j ? [] : flake(0, -0.09, 0.145, 0.03, gold)),
    ...(g ? candyRoll(pale) : v ? gamePack(bag) : m ? rockPack(near(bag, '#f2b32c')) : j ? [[cyl, '#7f9b52', [0, 0.27, 0.01], [0, 0, PI / 2], [0.078, 0.42, 0.078]], ...two.flatMap(s => [[cyl, '#5f7a3a', [s * 0.212, 0.27, 0.01], [0, 0, PI / 2], [0.066, 0.01, 0.066]], [cyl, '#93b062', [s * 0.216, 0.27, 0.01], [0, 0, PI / 2], [0.036, 0.012, 0.036]], [cyl, leather, [s * 0.12, 0.27, 0.01], [0, 0, PI / 2], [0.084, 0.03, 0.084]]]), [soft(0.085, 0.022, 0.05, 3), pale, [0, -0.09, 0.115]]] : [])];
  const boot = [[turn([[-0.3, 0.07], [-0.26, 0.09], [-0.19, 0.092], [-0.12, 0.096], [-0.1, 0.08]], 14, 2), leather, [0, 0, 0.012]], [soft(0.094, 0.07, 0.15, 2.7), leather, [0, -0.298, -0.052]], [soft(0.09, 0.05, 0.06, 2.5), blend(leather, '#ffffff', 0.16), [0, -0.312, -0.146]], [soft(0.1, 0.026, 0.168, 4), dark, [0, -0.346, -0.054]],
    ...[0, 1, 2].map(i => [box, '#f2d9a0', [0, -0.215 - i * 0.026, -0.083 - i * 0.019], [0.6 + i * 0.15, 0, i % 2 ? 0.12 : -0.12], [0.085, 0.013, 0.014]])];
  for (const [side, s] of [['L', -1], ['R', 1]]) {
    if (!j) {
      out['uarm' + side] = [[turn([[0.085, 0], [0.07, 0.055], [0.02, 0.092], [-0.06, 0.097], [-0.105, 0.087], [-0.15, 0.095], [-0.22, 0.09], [-0.28, 0.06], [-0.3, 0]], 16, 2), jacket]];
      out['farm' + side] = [[turn([[0.075, 0], [0.05, 0.075], [0, 0.092], [-0.06, 0.094], [-0.1, 0.085], [-0.15, 0.09], [-0.185, 0.07], [-0.19, 0]], 16, 2), jacket], [fur(0.078, 0.042, 22), furc, [0, -0.178, 0]],
        [soft(0.078, 0.088, 0.058, 2.6), glove, [0, -0.285, 0]], [strand([[-s * 0.05, -0.23, -0.02, 0.026], [-s * 0.088, -0.262, -0.035, 0.034], [-s * 0.094, -0.31, -0.04, 0.026]], 6, 8), glove], [soft(0.05, 0.03, 0.012), mul(glove, 0.75), [0, -0.265, 0.056]]];
      out['thigh' + side] = [[turn([[0.1, 0], [0.09, 0.08], [0.02, 0.122], [-0.08, 0.116], [-0.17, 0.102], [-0.25, 0.1], [-0.31, 0.07], [-0.33, 0]], 14, 2), '#33475f'], [soft(0.03, 0.06, 0.07), '#263649', [s * 0.1, -0.1, 0]]];
      out['shin' + side] = [[turn([[0.09, 0], [0.06, 0.08], [0, 0.1], [-0.08, 0.094], [-0.15, 0.08], [-0.16, 0]], 14, 2), '#33475f'], [soft(0.055, 0.05, 0.03, 3), '#40566f', [0, 0.005, -0.085]], ...boot, [fur(0.084, 0.044, 22), furc, [0, -0.12, 0.01]]];
    } else {
      out['uarm' + side] = [[turn([[0.075, 0], [0.06, 0.05], [0.01, 0.08], [-0.06, 0.09], [-0.12, 0.099], [-0.128, 0.06]], 16, 2), jacket], [turn([[-0.145, 0.09], [-0.14, 0.11], [-0.105, 0.11], [-0.1, 0.09]], 16, 1), lite], [turn([[-0.08, 0.055], [-0.16, 0.06], [-0.22, 0.054], [-0.27, 0.04], [-0.285, 0]], 12, 2), skin]];
      const fingers = [-1.5, -0.5, 0.5, 1.5].map(k => [strand([[k * 0.027, -0.285, 0, 0.019], [k * 0.03, -0.325, -0.008, 0.02], [k * 0.027, -0.352, -0.024, 0.015]], 5, 7), skin]);
      out['farm' + side] = [[turn([[0.05, 0], [0.03, 0.045], [-0.02, 0.058], [-0.1, 0.055], [-0.18, 0.045], [-0.23, 0.045], [-0.25, 0]], 12, 2), skin], [turn([[-0.185, 0.045], [-0.18, 0.06], [-0.135, 0.062], [-0.13, 0.045]], 14, 1), side === 'L' ? leather : hat], [soft(0.056, 0.05, 0.034, 3), skin, [0, -0.255, 0]], ...fingers, [strand([[-s * 0.04, -0.23, -0.01, 0.02], [-s * 0.07, -0.262, -0.02, 0.022], [-s * 0.076, -0.295, -0.03, 0.016]], 5, 7), skin]];
      out['thigh' + side] = [[turn([[0.1, 0], [0.09, 0.08], [0.02, 0.12], [-0.08, 0.12], [-0.18, 0.122], [-0.19, 0.07]], 14, 2), short], [turn([[-0.21, 0.1], [-0.205, 0.13], [-0.165, 0.13], [-0.16, 0.11]], 14, 1), short2], [soft(0.024, 0.05, 0.055), short3, [s * 0.112, -0.09, 0]], [turn([[-0.12, 0.07], [-0.2, 0.074], [-0.26, 0.068], [-0.31, 0.04], [-0.32, 0]], 12, 2), skin]];
      out['shin' + side] = [[turn([[0.065, 0], [0.045, 0.05], [0, 0.07], [-0.06, 0.066], [-0.11, 0.06]], 12, 2), skin], [turn([[-0.15, 0.07], [-0.1, 0.082], [-0.075, 0.085], [-0.06, 0.066]], 14, 2), hat], ...boot, [turn([[-0.13, 0.09], [-0.12, 0.106], [-0.1, 0.106], [-0.09, 0.085]], 14, 1), dark]];
    }
  }
  // Halsdukens lösa ände fladdrar
  const w = [0, 1, 2, 3].map(i => [soft(0.055, 0.045, 0.02), i % 2 ? '#ffffff' : hat, [0, -0.04 - i * 0.07, 0]]);
  out.scarf = j ? two.map(s => [soft(0.022, 0.06, 0.012, 2.5), hat, [s * 0.02, -0.05, 0], [0, 0, s * 0.35]]) : [...w, ...[-0.036, -0.012, 0.012, 0.036].map(x => [box, hat, [x, -0.32, 0], [0, 0, 0], [0.013, 0.05, 0.013]])];
  return out;
}

/* ---------- En hel figur ---------- */
export function makeCharacter() {
  const root = new Group(), parts = {}, face = makeMatte({ vertexColors: false }), knit = makeMatte({ vertexColors: false }); let blank = null;
  parts.head = new Group(); root.add(parts.head);
  const put = (name, geo, mat = matte, parent = root, own = true) => {
    const m = parts[name] ??= (() => { const m = new Mesh(geo, mat); m.castShadow = true; parent.add(m); return m; })(); if (m.geometry !== geo && m.userData.own) m.geometry.dispose(); m.geometry = geo; m.userData.own = own; m.visible = true; return m;
  };
  function dress(want) {
    const look = { ...LOOK, ...want }, g = env.name === 'godis', v = env.name === 'spel', m = env.name === 'musik', j = g || v || m || env.name === 'djungel', { hat, skin, hair, hairColor } = look, bare = j && hair === 'hastsvans';   // hästsvans ger pannband till sommarkläderna
    for (const [name, list] of Object.entries(bodyParts(look, j, g, v, m))) put(name, build(list, 'form'));
    face.map?.dispose(); face.map = faceFor(skin, hairColor).clone(); face.map.repeat.set(1 / 3, 1 / 2); blank = null; mood('glad');
    put('face', headGeo, face, parts.head, false); knit.map = knitFor(hat);
    const skinDeep = blend(skin, '#c4543a', 0.3), y = MID + 0.13;
    const list = [...hairParts(hair, hairColor, bare), [soft(0.038, 0.032, 0.036, 2.3), blend(skin, '#d8603f', 0.12), [0, MID - 0.078, -0.316]],
      ...two.flatMap(s => [[soft(0.04, 0.066, 0.05, 2.3), skin, [s * 0.338, MID - 0.03, 0.02], [0, s * -0.35, s * -0.12]], [soft(0.018, 0.04, 0.03, 2.2), skinDeep, [s * 0.364, MID - 0.03, 0.006], [0, s * -0.35, s * -0.12]]])];
    if (!j) list.push([pompom, '#fbf7ee', [0, MID + 0.6, 0.085], [0, 0, 0], [0.115, 0.11, 0.115]]);
    else if (!bare && g) list.push(...swirlHat(hat));
    else if (!bare && v) list.push(...gameHat(hat));
    else if (!bare && m) list.push(...rockHat(hat));
    else if (!bare) list.push([fedora, hat, [0, y + 0.01, 0.012], [0.13, 0, 0]], [turn([[0.04, 0.35], [0.045, 0.372], [0.1, 0.366], [0.106, 0.34]], 32, 1), '#6b3f20', [0, y + 0.01, 0.012], [0.13, 0, 0]], ...leaf(0.33, y + 0.1, -0.13, 0.036, '#f0b93e').map(p => [p[0], p[1], p[2], [0, 1.95, -0.4], p[4]]), [soft(0.02, 0.034, 0.03), '#f0b93e', [-0.345, y + 0.075, -0.1]]);
    put('hair', build(list, 'form'), matte, parts.head);
    if (!j) put('hat', beanie, knit, parts.head, false).position.set(0, y, 0.014); else if (bare) put('hat', band, knit, parts.head, false).position.set(0, MID + 0.1, 0.008); else if (parts.hat) parts.hat.visible = false;
    if (parts.hat) parts.hat.rotation.x = 0.16;
    const t = tails(hair, hairColor, hat, bare); ['tail0', 'tail1'].forEach((n, i) => { if (t[i]) put(n, build(t[i].parts, 'form'), matte, parts.head).position.set(...t[i].at); else if (parts[n]) parts[n].visible = false; });
  }
  function mood(name) { if (name === blank) return; blank = name; const n = MOODS.indexOf(name); face.map.offset.set((n % 3) / 3, n < 3 ? 0.5 : 0); }
  return { root, parts, dress, mood };
}

/* ---------- Porträtt till menyer och topplistor: samma figur, fotograferad framifrån ---------- */
const S = 144, shots = {}; let studio = null;
function shoot(look) {
  if (!studio) {
    const scene = new THREE.Scene(), who = makeCharacter(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 10), key = new THREE.DirectionalLight('#fff1dc', 2.5); key.position.set(-2, 3, -4);
    scene.add(who.root, key, new THREE.HemisphereLight('#eaf4ff', '#a08c80', 2.2)); cam.position.set(-0.75, 1.12, -2.55); cam.lookAt(0, 0.79, 0);
    studio = { scene, who, cam, rt: new THREE.WebGLRenderTarget(S, S, { samples: 4 }) };
  }
  const { scene, who, cam, rt } = studio, p = who.parts, px = new Uint8Array(S * S * 4), img = new ImageData(S, S); who.dress(look);
  p.head.position.y = LEN.torso + 0.01; for (const [n, s] of [['L', -1], ['R', 1]]) { p['uarm' + n].position.set(s * LEN.shoulder, LEN.torso - 0.08, 0); p['uarm' + n].rotation.z = s * 0.25; for (const q of ['farm', 'thigh', 'shin']) p[q + n].visible = false; } p.scarf.visible = false; p.pack.position.set(0, 0.24, 0.27);
  const old = renderer.getRenderTarget(), clear = renderer.getClearAlpha(); renderer.setRenderTarget(rt); renderer.setClearAlpha(0); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, S, S, px); renderer.setRenderTarget(old); renderer.setClearAlpha(clear);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = (y * S + x) * 4, b = ((S - 1 - y) * S + x) * 4, al = px[a + 3]; for (let k = 0; k < 3; k++) img.data[b + k] = al ? 255 * Math.min(1, px[a + k] / al) ** (1 / 2.2) : 0; img.data[b + 3] = al; }
  return img;
}
export function portrait(look) {
  const q = { ...LOOK, ...look }, key = [env.name, q.jacket, q.hat, q.hair, q.hairColor, q.skin].join(), c = document.createElement('canvas'); c.width = c.height = S; c.className = 'figur'; c.setAttribute('aria-hidden', 'true');
  c.getContext('2d').putImageData(shots[key] ??= shoot(q), 0, 0); return c;
}
