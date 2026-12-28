/* Elefantparaden: en familj springer i kapp med barnet bredvid vägen. Den första bär en apa och sprutar vatten i en båge.
   Växterna dyker undan där de kommer fram (air.path). */
import { air, ball, build, Group, groundAt, matte, Mesh, THREE, worlds } from '../world.js';
import { limb, spin } from '../former.js';
import { many } from '../grafik/mangd.js';
import { spray } from '../grafik/partiklar.js';
import { sound } from '../sound.js';
import { clamp, smooth } from '../util.js';

const P = Math.PI, O = [0, 0, 0], GOLD = '#ffc53d', HIP = 1.2;
/* back = meter bakom den första, s = storlek, side = meter åt sidan */
const HERD = [{ back: 0, s: 1.3, side: 0 }, { back: 4.9, s: 1.12, side: 0.5 }, { back: 8.6, s: 0.72, side: -0.5 }, { back: 11.2, s: 0.58, side: 0.5 }], N = HERD.length;

export const elefanter = { time: 11, make() {
  const { elephants: E, monkey } = worlds.djungel.extra, root = new Group(), kit = (parts, n, look) => { const m = many(build(parts, 'form'), n, look); m.count = n; root.add(m); return m; };
  const body = kit(E.body, N), leg = kit(E.leg(0, 0, 0), N * 4), trunk = kit(E.trunk(0, 0), N), ears = [-1, 1].map(a => kit(E.ear(-0.12, 0, a * 0.2, a), N));
  // Filten på ryggen: en röd matta med guldkant och tofsar
  const arch = (r, wide, turn = 2.7) => new THREE.CylinderGeometry(r, r, wide, 22, 1, true, -turn / 2 + P / 2, turn).rotateZ(P / 2);
  const cloth = kit([[arch(0.85, 0.95), '#ffffff', [-0.12, 1.36, 0]], ...[-0.46, 0.46].map(x => [arch(0.865, 0.1), GOLD, [-0.12 + x, 1.36, 0], O, [1, 1, 1], 1.15]), ...[-1, 1].flatMap(a => [0, 1, 2, 3, 4].map(i => [ball, GOLD, [-0.52 + i * 0.2, 1.5, a * 0.86], O, [0.05, 0.075, 0.05], 1.15]))], 2, { colour: true, shadow: false });
  const crown = new Mesh(build([[ball, GOLD, O, O, [0.2, 0.26, 0.26], 1.1], [ball, '#e0394f', [0.12, 0, 0], O, [0.11, 0.12, 0.12], 1.15], ...spin(3, (a, i) => [[limb([[-0.05, 0.2, (i - 1) * 0.1], [-0.1, 0.55, (i - 1) * 0.24], [-0.28, 0.8, (i - 1) * 0.34]], [0.05, 0.08, 0.015], 5), ['#2fa79b', '#ff5a48', '#ffc62e'][i]]])], 'ingen'), matte), rider = new Mesh(monkey, matte); root.add(crown, rider); rider.castShadow = true;
  cloth.setColorAt(0, new THREE.Color('#d8303f')); cloth.setColorAt(1, new THREE.Color('#2f7fd0'));
  const M = new THREE.Matrix4(), L = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), tip = new THREE.Vector3(); let drip = 0, stomp = -1, blown = false, X = 7.6;
  /* Sätter en del på elefant M: plats i elefantens egna mått och vridning */
  const part = (m, i, x, y, z, rx, ry, rz) => m.setMatrixAt(i, L.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one).premultiply(M));
  return { root, start(side) { X = 7.6 * side; blown = false; stomp = -1; }, stop() { air.path.value.set(0, 0, 0, 0); }, play(t, dt, { loud, speed }) {
    // In bakifrån, i kapp, bredvid en stund och sedan i väg
    const lead = 13 - 25 * smooth(0, 2.4, t) - 1.1 * t - 9 * Math.max(0, t - 6.6) ** 2, pace = 3.1 + speed * 0.42, spout = smooth(2.5, 2.9, t) * smooth(5.6, 5.2, t);
    HERD.forEach(({ back, s, side }, i) => {
      const z = lead + back, x = X + side + 0.25 * Math.sin(t * 0.9 + i), beat = t * pace * (1 + (1 - s) * 0.35) + i * 1.3, hop = Math.max(0, Math.sin(beat * 2)), nod = 0.07 * Math.cos(beat * 2);
      M.compose(v.set(x, groundAt(x, z) + 0.14 * s + hop * 0.16, z), q.setFromEuler(e.set(0, P / 2 + 0.05 * Math.cos(t * 0.9 + i), nod, 'YXZ')), one.setScalar(s)); one.setScalar(1); e.order = 'XYZ'; body.setMatrixAt(i, M);
      E.hips.forEach(([hx, hz], k) => part(leg, i * 4 + k, hx, HIP, hz, 0, 0, 0.62 * Math.sin(beat + (k === 0 || k === 3 ? 0 : P) + (k > 1 ? 0.5 : 0))));
      const up = i ? 0.25 * Math.sin(beat) + 0.1 : 2.15 * spout + 0.2 * Math.sin(beat) * (1 - spout); part(trunk, i, 1.3, 1.6, 0, 0, 0, up); if (!i) tip.set(1.3 + 0.9 * Math.cos(up) + 1.05 * Math.sin(up), 1.6 + 0.9 * Math.sin(up) - 1.05 * Math.cos(up), 0).applyMatrix4(M);
      ears.forEach((m, k) => { const a = k ? 1 : -1; part(m, i, 0.74, 1.8, a * 0.5, 0, a * (-0.15 + 0.4 * Math.sin(beat * 2 + k * 0.3)), 0); });
      if (i < 2) cloth.setMatrixAt(i, M); if (!i) { for (const [m, y, dx, k, turn] of [[crown, 2.42, 0.98, 1, 0], [rider, 2.72, -0.1, 0.92, P / 2]]) { m.position.set(dx, y, 0).applyMatrix4(M); m.quaternion.setFromRotationMatrix(M); m.rotateY(turn); m.scale.setScalar(s * k); } rider.rotateZ(0.22 * Math.sin(t * 5)); rider.position.y += 0.1 * Math.abs(Math.sin(t * 5)); }
    });
    for (const m of [body, leg, trunk, cloth, ...ears]) m.instanceMatrix.needsUpdate = true;
    air.path.value.set(X - 2.2, X + 2.2, lead - 15, lead + HERD[N - 1].back + 7);
    // Vattnet i en båge över vägkanten, och damm vid varje steg
    drip -= dt; if (dt && spout > 0.6 && drip < 0) { drip = 0.028; spray({ x: tip.x, y: tip.y, z: tip.z, n: 3, shape: ['droppe', 'prick', 'prick'], color: ['#ffffff', '#bfeaff', '#86d3ff'], area: 0.12, speed: [0.2, 1.1], dir: [-Math.sign(X) * 3.6 + Math.sin(t * 3), 6.4, -1.5], size: [0.13, 0.2], life: 1.25, gravity: 10, alpha: 0.85, still: true }); }
    const n = Math.floor(t * pace / P); if (n !== stomp) { stomp = n; for (const { back, s, side } of HERD) if (lead + back < 5 && lead + back > -60) spray({ x: X + side, y: groundAt(X, lead + back) + 0.15, z: lead + back, n: 2, shape: ['moln', 'lov'], color: ['#c9b98d', '#8f8a70', '#6fa545'], area: 0.5 * s, speed: 1.4, up: 1.2, size: [0.2, 0.55], life: 0.7, gravity: 2.5, alpha: 0.75 }); if (loud && lead > -40) sound.stomp(clamp(1 - Math.abs(lead + 6) / 34, 0, 1)); }
    if (loud && !blown && t > 2.3) { blown = true; sound.elephant(); }
  } };
} };
