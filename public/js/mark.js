/* Marken bredvid banan: vallar, kullar och dalsidor. Höjden upprepar sig var 200:e meter,
   så att de fem sektionerna går ihop utan skarv när de flyttas fram. */
import * as THREE from '../vendor/three/three.module.js';
import { clamp, mix, smooth } from './util.js';

const LENGTH = 40, W = Math.PI * 2 / 200, EDGE = 3.72, WIDE = 46, COLS = 22, R = Math.random;

/* Markens höjd. flats = platta ytor där hus och vatten står: { x, z, r, y } */
function height(spec, x, z, i, flats) {
  const Z = z - i * LENGTH, a = Math.abs(x) - EDGE, s = Math.sign(x); if (a <= 0) return 0;
  const bank = spec.bank * (1 + 0.35 * Math.sin(Z * W * 23 + s) + 0.25 * Math.sin(Z * W * 41 + s * 2)) * Math.sin(Math.PI * clamp(a / 2.8, 0, 1)) ** 0.85;
  const wave = 0.5 * Math.sin(Z * W * 9 + x * 0.35) + 0.3 * Math.sin(Z * W * 17 - x * 0.24 + 1.3) + 0.6 * Math.sin(Z * W * 4 + x * 0.11 + 4);
  let h = bank + smooth(2, 5, a) * 0.12 + spec.rise * smooth(5, 44, a) + wave * (0.1 * smooth(1.5, 4, a) + spec.wave * smooth(5, 28, a));
  for (const f of flats) h = mix(f.y, h, smooth(f.r * 0.8, f.r * 1.35, Math.hypot(x - f.x, z - f.z)));
  return h;
}

/* Hjälper en sektion att ställa ut saker på marken och bygger sist marken med skuggor under dem */
export function makeSite({ spec, i, flats, scatter, group, material }) {
  const y = group.userData.y = (x, z) => height(spec, x, z, i, flats), shades = [];
  const free = (x, z, room) => flats.every(f => Math.hypot(x - f.x, z - f.z) > f.r + room);
  return {
    y, shade: (x, z, r, k = 1) => shades.push([x, z, r, k]),
    /* n kopior mellan x[0] och x[1] meter från mitten, tätast närmast banan. shade = skuggans radie. */
    spread(geo, n, { x: [lo, hi], s: [small, big], tall = [1, 1], pow = 1.4, room = 1, sink = 0.05, shade = 0, first = 0, tilt = 0, ...look }) {
      group.add(scatter(geo, n, (o, j) => {
        let X, Z, tries = 0; do { X = ((j + first) % 2 ? 1 : -1) * (lo + R() ** pow * (hi - lo)); Z = (j + R()) / n * LENGTH; } while (!free(X, Z, room) && ++tries < 14);
        const s = tries >= 14 ? 0.001 : small + R() * (big - small);
        o.position.set(X, y(X, Z) - sink * s, Z); o.rotation.set((R() - 0.5) * tilt, R() * 6.3, (R() - 0.5) * tilt); o.scale.set(s, s * mix(tall[0], tall[1], R()), s);
        if (shade && s > 0.01) shades.push([X, Z, shade * s, 1]);
      }, look));
    },
    /* Bestämda platser: [x, z, vridning, skala] */
    put(geo, spots, { sink = 0.05, shade = 0, ...look } = {}) {
      group.add(scatter(geo, spots.length, (o, j) => { const [X, Z, turn = 0, s = 1] = spots[j]; o.position.set(X, y(X, Z) - sink, Z); o.rotation.set(0, turn, 0); o.scale.set(s, s, s); if (shade) shades.push([X, Z, shade * s, 1]); }, look));
    },
    ground() {
      const pos = [], nor = [], col = [], uv = [], idx = [], c = new THREE.Color(), low = new THREE.Color(spec.low), high = new THREE.Color(spec.high), edge = new THREE.Color(spec.edge), dark = new THREE.Color(spec.shade), n = new THREE.Vector3(), rows = LENGTH;
      for (const s of [-1, 1]) {
        const first = pos.length / 3;
        for (let j = 0; j <= rows; j++) for (let k = 0; k <= COLS; k++) {
          const a = WIDE * (k / COLS) ** 1.75, x = s * (EDGE + a - (k ? 0 : 0.1 + 0.09 * Math.sin((j - i * LENGTH) * W * 60 + s))), z = j, h = y(x, z), e = 0.25;
          n.set(y(x - e, z) - y(x + e, z), 2 * e, y(x, z - e) - y(x, z + e)).normalize();
          pos.push(x, h + (k ? 0 : 0.012), z); nor.push(n.x, n.y, n.z); uv.push(x / 9, (z - i * LENGTH) / 10);
          const Z = z - i * LENGTH, patch = 0.5 + 0.28 * Math.sin(x * 0.6 + Z * W * 21) + 0.22 * Math.sin(x * 0.33 - Z * W * 13 + 2);
          c.copy(low).lerp(high, clamp(patch * 0.75 + (n.y - 0.86) * 1.6, 0, 1)).lerp(edge, 1 - smooth(0.1, 1.1, a));
          let k2 = 0; for (const [sx, sz, r, p] of shades) { const d = Math.hypot(x - sx - 0.25 * r, z - sz) / r; if (d < 1) k2 = Math.max(k2, p * (1 - d * d)); }
          c.lerp(dark, Math.min(1, k2 * 1.3) * 0.72 * smooth(-0.5, 1.5, z) * smooth(LENGTH + 0.5, LENGTH - 1.5, z)); col.push(c.r, c.g, c.b);
        }
        for (let j = 0; j < rows; j++) for (let k = 0; k < COLS; k++) { const a = first + j * (COLS + 1) + k, b = a + COLS + 1; if (s > 0) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
      }
      const g = new THREE.BufferGeometry(); g.setIndex(idx);
      for (const [name, list, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
      const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.userData.ground = true; group.add(m); return m;
    },
  };
}
