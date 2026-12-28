/* Bygger 3D-modellerna: slår ihop enkla former till en enda geometri med färg, skuggning och blankhet i varje hörn.
   Då ritas till exempel en hel gran med ett enda anrop. */
import * as THREE from '../../vendor/three/three.module.js';
import { mix, smooth, clamp } from '../util.js';
import { coarse } from '../former.js';
import { makeMatte } from './yta.js';

export const { Vector3, Quaternion, Matrix4, Color, Mesh, Group } = THREE;
export const V3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 20, 14), blob = new THREE.IcosahedronGeometry(1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
const bead = new THREE.SphereGeometry(1, 10, 7);
export const matte = makeMatte(), rooted = makeMatte({ rooted: true });   // rooted = omgivningen, som försvinner där marken öppnar sig
/* Kopior har egna material. När kopior och vanliga modeller delar material letar three.js upp rätt program på nytt varje gång det växlar, flera gånger per bild. Av samma skäl har alla kopior en färg, även de vita. */
const strewn = makeMatte({ rooted: true }), leafy = makeMatte({ sway: true, rooted: true }), merry = makeMatte({ hop: true, rooted: true });         // merry = djur och figurer som hejar

/* Samma färg, men med egen blankhet: 0 = matt, 0.3 = läder och plast, 0.6 = lack och godis, 1 = is, krom och glas */
export const blank = (color, gloss) => (typeof color === 'object' && !color.isColor ? { ...color, gloss } : { a: color, gloss });

/* Varje del: [geometri, färg, position, rotation, skala, glöd, platt]. Färgen kan också vara dusted() eller fade() från former.js, eller blank().
   shade: 'mark' = mörkare nära marken och på undersidor, 'form' = bara undersidor, 'ingen' = för sådant som rullar. Skuggningen bakas in i färgerna.
   gloss: blankheten för delar som inte anger en egen. glöd: upp till 1.3 är bara ljusare färg, därefter lyser delen på riktigt. */
export function build(parts, shade = 'mark', gloss = 0.08) {
  const list = parts.map(([shape, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], glow = 1, flat = false]) => ({ geo: shape === ball && Math.max(...s) < 0.28 ? bead : shape, color, p, r, s, glow, flat }));
  let count = 0, corners = 0; for (const { geo } of list) { count += geo.attributes.position.count; corners += geo.index ? geo.index.count : geo.attributes.position.count; }
  const pos = new Float32Array(count * 3), nor = new Int8Array(count * 4), col = new Uint16Array(count * 4), idx = new (count > 65535 ? Uint32Array : Uint16Array)(corners), half = THREE.DataUtils.toHalfFloat;
  const m = new Matrix4(), q = new Quaternion(), e = new THREE.Euler(), k = new Color(), k2 = new Color(), v = V3(), n = V3(), N3 = new THREE.Matrix3(); let first = 0, at = 0;
  for (const { geo, color, p, r, s, glow, flat } of list) {
    m.compose(v.set(...p), q.setFromEuler(e.set(...r)), n.set(...s)); N3.getNormalMatrix(m);
    const two = typeof color === 'object' && !color.isColor, both = two && color.b !== undefined, P = geo.attributes.position, N = geo.attributes.normal, { ao, rand } = geo.attributes, lamp = glow > 1.32, bright = lamp ? 1 : glow;
    const shine = half(lamp ? -Math.min(1, (glow - 1.1) * 0.75) : two && color.gloss !== undefined ? color.gloss : gloss), plain = shade === 'ingen' || glow > 1.05 || flat;
    k.set(two ? color.a : color); if (both) k2.set(color.b);
    for (let i = 0; i < P.count; i++) {
      const j = first + i; v.fromBufferAttribute(P, i).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); v.toArray(pos, j * 3);
      nor[j * 4] = Math.round(n.x * 127); nor[j * 4 + 1] = Math.round(n.y * 127); nor[j * 4 + 2] = Math.round(n.z * 127);
      const t = both ? (color.rand ? rand.getX(i) : color.up ? smooth(...color.up, n.y) : smooth(...color.y, v.y)) : 0;
      const f = bright * (ao ? ao.getX(i) : 1) * (plain ? 1 : 1 + 0.05 * Math.max(0, n.y) - 0.2 * Math.max(0, -n.y) - (shade === 'mark' ? 0.24 * (1 - smooth(0, 0.9, v.y)) : 0));
      col[j * 4] = half(mix(k.r, k2.r, t) * f); col[j * 4 + 1] = half(mix(k.g, k2.g, t) * f); col[j * 4 + 2] = half(mix(k.b, k2.b, t) * f); col[j * 4 + 3] = shine;
    }
    // En spegelvänd del måste också få sina trianglar vända
    const flip = m.determinant() < 0, len = geo.index ? geo.index.count : P.count; for (let i = 0; i < len; i += 3) for (let c = 0; c < 3; c++) { const o = i + (flip ? 2 - c : c); idx[at++] = first + (geo.index ? geo.index.array[o] : o); }
    first += P.count;
  }
  const out = new THREE.BufferGeometry(); out.setIndex(new THREE.BufferAttribute(idx, 1)); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); out.setAttribute('color', new THREE.Float16BufferAttribute(col, 4)); return out;
}

export const canvasTexture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export const tiled = (size, draw, sharp = 4) => { const t = canvasTexture(size, size, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = sharp; return t; };
/* Ljussken kring lyktor och fönster */
export const glowDot = canvasTexture(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2.4})`); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
export const dot = canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(0.5, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });

/* Strör ut kopior med ett enda ritanrop. sway = svajar i vinden, hop = hoppar när det går bra för spelaren, tint = hur mycket färgen varierar mellan kopiorna. */
const place = new THREE.Object3D();
export const scatter = (geo, n, fn, { sway = false, hop = false, tint = 0 } = {}) => {
  const im = new THREE.InstancedMesh(geo, sway ? leafy : hop ? merry : strewn, n), c = new Color(), r = () => 1 + (Math.random() - 0.6) * tint * 2;
  for (let i = 0; i < n; i++) { fn(place, i); place.updateMatrix(); im.setMatrixAt(i, place.matrix); const all = r(); im.setColorAt(i, c.setRGB(all * r(), all, all * r())); }
  return im;
};

/* Sektionerna längre bort ritas med grövre former: [avstånd i meter, ruta i meter]. Skillnaden syns inte där, men antalet trianglar blir en bråkdel. */
const STEPS = [[8, 0.22], [36, 0.5]], rough = new Map();
function roughOf(m) {
  const g = m.geometry; if (g.userData.keep || !g.index || !g.attributes.color || g.index.count < 360) return null;
  let s = m.scale.x; if (m.isInstancedMesh) for (let i = 0, a = m.instanceMatrix.array; i < m.count; i++) s = Math.max(s, Math.hypot(a[i * 16], a[i * 16 + 1], a[i * 16 + 2]));
  g.computeBoundingSphere(); if (!rough.has(g)) rough.set(g, STEPS.map(([, cell], i) => coarse(g, Math.min(cell / s, g.boundingSphere.radius / (7 - i * 3))))); return rough.get(g);
}
/* Väljer former efter hur långt bort sektionens närmaste kant är */
export function detailOf(section) {
  const list = []; section.traverse(m => { if (m.isMesh && m.material.vertexColors && !m.userData.ground) { const r = roughOf(m); if (r) list.push([m, m.geometry, ...r]); } });
  const ground = section.children.find(m => m.userData.ground); let was = -1;
  return away => { const step = away > STEPS[1][0] ? 2 : away > STEPS[0][0] ? 1 : 0; if (step === was) return; was = step; if (ground) ground.receiveShadow = step < 2; for (const l of list) l[0].geometry = l[1 + step]; };
}
/* Tar bort en grupp och frigör det som bara den använde */
export function drop(group, shared = new Set()) { group.removeFromParent(); group.traverse(m => { if (m.geometry && !shared.has(m.geometry)) m.geometry.dispose(); m.dispose?.(); }); }
export { clamp, mix, smooth, THREE };
