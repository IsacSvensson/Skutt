/* Ett tygband som fladdrar i fartvinden, till exempel halsduken. En kedja av punkter i världens mått som drar i varandra. */
import { THREE, V3, Mesh, Color, makeMatte } from './world.js';

const cloth = makeMatte({ gloss: 0.05 }), a = V3(), b = V3(), side = V3(), face = V3(), hold = V3(0.75, 0.66, 0), CORNER = [-1, 1, 1, -1], RISE = [-1, -1, 1, 1];      // bandets fyra kanter, i sidled och i höjdled
export class Strip {
  constructor({ n = 12, step = 0.062, width = 0.062, thick = 0.014 } = {}) {
    Object.assign(this, { n, step, width, thick }); this.at = Array.from({ length: n + 1 }, () => V3()); this.old = this.at.map(p => p.clone()); this.fresh = true; this.t = 0;
    const g = new THREE.BufferGeometry(), count = n * 8, idx = [];
    for (const [name, size] of [['position', 3], ['normal', 3], ['color', 4]]) { const at = new THREE.BufferAttribute(new Float32Array(count * size), size); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, at); }
    for (let i = 0; i < n; i++) { const o = i * 8; for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; idx.push(o + k, o + 4 + k, o + m, o + m, o + 4 + k, o + 4 + m); } if (i === 0) idx.push(o, o + 1, o + 2, o, o + 2, o + 3); if (i === n - 1) idx.push(o + 4, o + 6, o + 5, o + 4, o + 7, o + 6); }
    g.setIndex(idx); this.mesh = new Mesh(g, cloth); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
  }
  /* Varannan rand i varje färg */
  paint(one, two) { const c = this.mesh.geometry.attributes.color, p = new Color(one), q = new Color(two); for (let i = 0; i < c.count; i++) { const k = Math.floor(i / 16) % 2 ? q : p; c.setXYZW(i, k.r, k.g, k.b, 0.05); } c.needsUpdate = true; }
  /* anchor = fästet i världen, wind = luftens fart mot figuren, body = kroppens mitt som bandet inte får gå igenom */
  update(dt, anchor, wind, body) {
    const { at, old, n, step } = this; this.t += dt; if (this.fresh || at[0].distanceToSquared(anchor) > 4) { at.forEach((p, i) => old[i].copy(p.copy(anchor).add(a.set(0, -i * step * 0.4, i * step)))); this.fresh = false; }
    for (let left = Math.min(dt, 0.1); left > 0.0001; left -= 1 / 60) {
      const h = Math.min(left, 1 / 60), drag = Math.exp(-2.6 * h);
      for (let i = 1; i <= n; i++) {
        const p = at[i], o = old[i], w = i / n, flap = Math.min(1.4, wind.z * 0.12);
        a.subVectors(p, o).multiplyScalar(drag); o.copy(p); p.add(a);
        p.y += (-8.5 + wind.z * 0.62 + Math.sin(this.t * 13 - i * 0.95) * 15 * flap * w + Math.sin(this.t * 7.3 - i * 0.6) * 6 * flap) * h * h; p.z += (wind.z * 1.9 + wind.y) * h * h; p.x += (wind.x + Math.sin(this.t * 9.1 - i * 0.8) * 8 * flap * w) * h * h;
      }
      at[0].copy(anchor);
      for (let k = 0; k < 4; k++) for (let i = 1; i <= n; i++) {
        const p = at[i], q = at[i - 1]; a.subVectors(p, q); const d = a.length() || 1e-5, push = (d - step) / d; if (i === 1) p.addScaledVector(a, -push); else { p.addScaledVector(a, -push * 0.5); q.addScaledVector(a, push * 0.5); }
        const dx = p.x - body.x, dz = p.z - body.z, r = Math.hypot(dx, dz); if (r < 0.27 && p.y < body.y + 0.44) { const s = 0.27 / (r || 1e-5); p.x = body.x + dx * s; p.z = body.z + dz * s; }
        if (p.y < 0.03) p.y = 0.03;
      }
    }
    this.write();
  }
  write() {
    const { n } = this, g = this.mesh.geometry, P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < n; i++) { this.ring(P, N, i * 8, i); this.ring(P, N, i * 8 + 4, i + 1); } P.needsUpdate = N.needsUpdate = true;
  }
  /* Fyra hörn runt punkt nummer i, från hörn v */
  ring(P, N, v, i) {
    const { at, n, width, thick } = this; a.subVectors(at[Math.min(n, i + 1)], at[Math.max(0, i - 1)]).normalize(); side.crossVectors(a, hold).normalize(); face.crossVectors(side, a).normalize();
    const w = width * (0.72 + 0.28 * Math.min(1, i / 3));
    for (let k = 0; k < 4; k++, v++) { const x = CORNER[k], y = RISE[k]; b.copy(at[i]).addScaledVector(side, x * w).addScaledVector(face, y * thick); P.setXYZ(v, b.x, b.y, b.z); b.set(0, 0, 0).addScaledVector(side, x * 0.35).addScaledVector(face, y).normalize(); N.setXYZ(v, b.x, b.y, b.z); }
  }
}
