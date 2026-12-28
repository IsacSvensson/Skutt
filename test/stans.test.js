/* Stancen på brädan: fötterna står på däcket, benen når och knäna böjs åt rätt håll, både för regular och goofy. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { bend, footing, kick, stand } from '../public/js/bradan/stans.js';

const A = 0.265, B = 0.265, SOLE = 0.107, HIP = 0.1, len = v => Math.hypot(v.x, v.y, v.z), turn = (v, a) => ({ x: v.x * Math.cos(a) + v.z * Math.sin(a), y: v.y, z: v.z * Math.cos(a) - v.x * Math.sin(a) });
const WAYS = [1, -1], POSES = { rullar: {}, huk: { duck: 1 }, luft: { air: 1 }, manual: { manual: 1 }, enfot: { manual: 1, lift: 1 }, slide: { slide: 1 }, indy: { grab: 1, air: 1 } };

test('i sidled, med rätt fot fram och skorna över skruvarna', () => {
  for (const way of WAYS) for (const [name, s] of Object.entries(POSES)) {
    const o = stand(footing(), { way, ...s }); assert.ok(Math.abs(Math.abs(o.yaw) - Math.PI / 2) < 0.01, name); assert.equal(Math.sign(o.yaw), -way, 'regular har magen åt höger');
    assert.ok(o.front.z < -0.15 && o.front.z > -0.45 && o.back.z > 0.25 && o.back.z < 0.5, `${name}: ${o.front.z} ${o.back.z}`); assert.equal(o.front.x, 0); assert.equal(o.back.x, 0);
    // Bakre foten tvärs över, främre lite vriden mot nosen
    assert.ok(Math.abs(o.back.yaw) > 1.4 && Math.abs(o.front.yaw) > 0.9 && Math.abs(o.front.yaw) < Math.abs(o.back.yaw), name); assert.ok(o.hip.y > 0.2 && o.hip.y < 0.6, name);
  }
});

test('benen når ned till däcket, och bakre foten når marken när den sparkar', () => {
  const thigh = {}, shin = {}, leg = (o, way, back) => { const f = back ? o.back : o.front, side = back === way > 0 ? 1 : -1, hip = turn(o.hip, -o.yaw), to = turn(f, -o.yaw); to.y = f.y + SOLE * Math.cos(f.pitch) + 0.17 * Math.max(0, Math.sin(-f.pitch)); hip.x += side * HIP; return [bend(thigh, shin, hip, to, { x: side * 0.42, y: 0.1, z: -1 }, A, B), hip, to]; };
  for (const way of WAYS) {
    for (const [name, s] of Object.entries(POSES)) for (const back of [false, true]) {
      const [short, hip, to] = leg(stand(footing(), { way, ...s }), way, back); assert.equal(short, false, `${name}: benet är för kort`); assert.ok(Math.abs(len(thigh) - 1) < 1e-6 && Math.abs(len(shin) - 1) < 1e-6);
      for (const q of ['x', 'y', 'z']) assert.ok(Math.abs(hip[q] + thigh[q] * A + shin[q] * B - to[q]) < 1e-6, name); assert.ok(thigh.z < shin.z + 1e-9, `${name}: knät pekar åt tårna till`);
    }
    for (let f = 0; f <= 1; f += 0.02) { const o = stand(footing(), { way, push: 1, kick: f, ground: 0.215 }); assert.equal(leg(o, way, false)[0], false, 'främre foten står kvar'); assert.equal(leg(o, way, true)[0], false, `sparken når inte vid ${f.toFixed(2)}`); assert.equal(Math.sign(o.back.x), way, 'sparken går på magens sida'); assert.ok(o.back.y >= -0.2151); }
  }
});

test('sparken: ned, bakåt längs marken och tillbaka, utan ryck', () => {
  let last = null, ground = 0; for (let f = 0; f <= 1.0001; f += 0.01) { const v = kick(Math.min(1, f)); if (v[1] < 1e-9) ground++; if (last) v.forEach((x, i) => assert.ok(Math.abs(x - last[i]) < 0.09, `${f.toFixed(2)}: ${last} ${v}`)); last = v; }
  assert.ok(ground > 30, 'foten trycker mot marken'); kick(0).forEach((x, i) => assert.ok(Math.abs(x - kick(1)[i]) < 0.01));
});
