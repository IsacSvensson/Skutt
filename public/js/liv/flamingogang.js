/* Flamingogänget: fem flamingos på skateboard kommer svängande i en lång rad bredvid vägen, hoppar en efter en och rullar vidare.
   Växterna dyker undan där de kommer fram (air.path). */
import { air, build, Group, groundAt, matte, THREE } from '../world.js';
import { many } from '../grafik/mangd.js';
import { spray } from '../grafik/partiklar.js';
import { flamingo } from '../skate.js';
import { sound } from '../sound.js';
import { clamp, smooth } from '../util.js';

/* back = meter bakom den första, s = storlek */
const GANG = [{ back: 0, s: 1.25 }, { back: 3, s: 1.05 }, { back: 5.8, s: 1.1 }, { back: 8.4, s: 0.95 }, { back: 10.6, s: 0.72 }], N = GANG.length, HOP = 0.8;

export const flamingogang = { time: 10.5, make() {
  const root = new Group(), cool = many(build(flamingo({ ride: true, cool: true }), 'form'), 2, { material: matte }), rest = many(build(flamingo({ ride: true }), 'form'), N - 2, { material: matte }); cool.count = 2; rest.count = N - 2; root.add(cool, rest);
  const o = new THREE.Object3D(); o.rotation.order = 'YXZ'; let X = 7.4, seen = 0, dust = 0, called = false;
  return { root, start(side) { X = 7.4 * side; seen = 0; called = false; }, stop() { air.path.value.set(0, 0, 0, 0); }, play(t, dt, { loud, speed }) {
    // In bakifrån, bredvid en stund och sedan i väg
    const lead = 14 - 27 * smooth(0, 2.4, t) - 1.2 * t - 10 * Math.max(0, t - 6.4) ** 2, wave = t * (1.6 + speed * 0.03); let c = 0, r = 0, hops = 0;
    GANG.forEach(({ back, s }, i) => {
      const z = lead + back, a = wave - back * 0.32, x = X + 1.05 * Math.sin(a), k = ((t - 1.6 - i * 0.24) % 2.6) / HOP, up = t > 1.6 + i * 0.24 && k < 1 ? 4 * k * (1 - k) : 0, trick = i % 2 ? 1 : -1; if (up) hops += 1;
      o.position.set(x, groundAt(x, z) + 0.05 + 1.5 * up, z); o.rotation.set(up ? 0.35 * Math.cos(Math.PI * k) : 0, Math.PI - 0.55 * Math.cos(a) + (up && i !== 4 ? trick * Math.PI * 2 * smooth(0, 1, k) : 0), 0.22 * Math.sin(a) * (up ? 0 : 1)); o.scale.setScalar(s); o.updateMatrix();
      if (i % 3 === 0) cool.setMatrixAt(c++, o.matrix); else rest.setMatrixAt(r++, o.matrix);
    });
    cool.instanceMatrix.needsUpdate = rest.instanceMatrix.needsUpdate = true; air.path.value.set(X - 2, X + 2, lead - 12, lead + GANG[N - 1].back + 6);
    if (dt && (dust -= dt) < 0) { dust = 0.07; const i = Math.floor(Math.random() * N), z = lead + GANG[i].back + 0.6; if (z < 5 && z > -50) spray({ x: X + 1.05 * Math.sin(wave - GANG[i].back * 0.32), y: groundAt(X, z) + 0.1, z, n: 1, shape: 'moln', color: ['#ffe9c4', '#ffffff'], area: 0.2, speed: 0.6, up: 0.8, size: [0.12, 0.36], life: 0.6, gravity: 1.5, alpha: 0.7 }); }
    const near = clamp(1 - Math.abs(lead + 5) / 30, 0, 1); if (loud && hops > seen && near > 0.1) sound.ollie(0.45 * near); seen = hops;
    if (loud && !called && t > 1.9) { called = true; [0, 0.17, 0.4].forEach((at, i) => sound.vocal('a', 520 + 40 * i, { to: 400, len: 0.14, vol: 0.09, rough: 0.8, at, room: 0.5 })); }
  } };
} };
