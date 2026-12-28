/* En flygväg genom luften: saken följer kurvan med nosen (-z) framåt och lutar i svängarna. */
import { THREE } from '../world.js';

export function flyAlong(points, size = 1) {
  const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), way = new THREE.Vector3(), next = new THREE.Vector3(); c.arcLengthDivisions = 80;
  /* u = 0 till 1 längs kurvan, side = meter åt sidan */
  return (u, o, side = 0) => {
    u = Math.min(0.985, Math.max(0, u)); c.getPointAt(u, o.position); c.getTangentAt(u, way); c.getTangentAt(Math.min(1, u + 0.03), next);
    const yaw = Math.atan2(-way.x, -way.z), turn = Math.atan2(-next.x, -next.z) - yaw; o.rotation.set(Math.asin(way.y), yaw, turn * 2.2, 'YXZ'); o.scale.setScalar(size);
    if (side) { o.position.x += Math.cos(yaw) * side * size; o.position.z -= Math.sin(yaw) * side * size; }
    return o;
  };
}
