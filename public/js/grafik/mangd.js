/* Många likadana saker i ett enda ritanrop, och hur de ställs på plats. */
import { matte, THREE } from './bygg.js';
import { makeMatte } from './yta.js';

const o = new THREE.Object3D(), tint = new THREE.Color(), crowd = makeMatte(), dark = new THREE.MeshDepthMaterial();      // egna material för kopior, se bygg.js
/* Kopior av en form i ett enda ritanrop. De kan färgas var för sig och är vita från början. */
export function many(geo, max, { material = matte, shadow = true } = {}) {
  const m = new THREE.InstancedMesh(geo, material === matte ? crowd : material, max); m.castShadow = shadow; m.customDepthMaterial = dark; m.frustumCulled = false; m.count = 0; m.setColorAt(0, tint.set('#ffffff')); return m;
}
/* Ställer en kopia på plats. s = skala, ett tal eller [x, y, z]. */
export function put(m, i, x, y, z, { rx = 0, ry = 0, rz = 0, s = 1, color } = {}) {
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz); Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (color) { m.setColorAt(i, tint.set(color)); m.instanceColor.needsUpdate = true; }
}
/* Ställer ut hela listan: [x, y, z, vridning och skala] */
export function lay(m, list) { m.count = Math.min(list.length, m.instanceMatrix.count); for (let i = 0; i < m.count; i++) { const [x, y, z, more] = list[i]; put(m, i, x, y, z, more); } m.instanceMatrix.needsUpdate = true; return m; }

/* Ger en plats på ett rullband: allt som har åkt förbi kommer tillbaka längst bort. long = bandets längd, back = så långt bakom figuren det börjar. */
export const roll = (z, long, back) => (z % long + long) % long - long + back;
