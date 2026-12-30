/* Figuren på banan: rörelserna, minen och blicken.
   Grundrörelsen byggs i lager. Varje lager är en hållning från rorelser.js, och de blandas efter hur mycket de gäller just nu.
   Ovanpå det läggs spelarens riktiga leder från kameran, så att figuren gör som barnet framför skärmen. */
import { CONFIG } from './config.js';
import { calmMotion, clamp, mix, damp, smooth } from './util.js';
import { THREE, V3, Matrix4, Mesh, scene, camera, env, build, matte, box, cyl } from './world.js';
import { makeCharacter, LEN } from './karaktar.js';
import { POSES, TRAITS } from './rorelser.js';
import { bend, footing, stand } from './bradan/stans.js';
import { kick, DECK } from './bradan/foremal.js';
import { Cape, Strip } from './tyg.js';
import { FLAME_Y, rocketFlames } from './butik/former.js';
import { butterflyWing } from './butik/klader.js';

/* Varje kroppsdel beskrivs av en riktning (enhetsvektor). Riktningarna kommer från spelarens riktiga leder, men längderna är figurens egna.
   Därför ser rörelsen likadan ut för korta och långa spelare. */
const LIMBS = { // namn: [från-punkt, till-punkt] i MediaPipes numrering (L = spelarens vänstra)
  uarmL: [11, 13], farmL: [13, 15], uarmR: [12, 14], farmR: [14, 16],
  thighL: [23, 25], shinL: [25, 27], thighR: [24, 26], shinR: [26, 28] };
const me = makeCharacter(), avatar = me.root, parts = me.parts, real = { limbs: {}, torso: null, shoulders: null, head: null, at: -1e9 }, scarf = new Strip(), cape = new Cape();
let trait = TRAITS.kort;
/* Klär figuren efter spelarens val och miljön */
export let way = 1;                          // 1 = vänster fot fram på en bräda (regular), −1 = höger (goofy)
export let monster = null, trail = null, dance = null;     // från butiken: mönstret på skateboarden, spåret efter fötterna och segerdansen
export function dress(look) { me.dress(look); const { rygg, brada = null, spar = null, dans = null } = look.pa ?? {}; monster = brada; trail = spar; dance = dans; winged = rygg === 'vingar'; cape.mesh.visible = rygg === 'mantel'; parts.pack.visible = !cape.mesh.visible; rockets = rygg === 'raketrygg'; way = look.foot === 'goofy' ? -1 : 1; trait = TRAITS[look.hair] ?? TRAITS.kort; scarf.mesh.visible = env.name === 'vinter'; scarf.paint(look.hat ?? '#2f7fb5', '#ffffff'); parts.scarf.visible = !scarf.mesh.visible; }
let rockets = false, winged = false; scene.add(avatar, scarf.mesh, cape.mesh); dress({});

/* Omvandlar MediaPipes världspunkter (meter, y nedåt, z bort från kameran) till riktningar i spelet.
   Spelaren tittar mot kameran och figuren springer inåt i bilden. x och y byter tecken, vilket
   gör att spelarens vänsterarm blir armen till vänster på skärmen, som i en spegel. */
export function setAvatarPose(w) {
  if (!w) return;
  const V = CONFIG.pose.MIN_VISIBILITY, dir = (a, b, zk = 0.7) => V3(a.x - b.x, a.y - b.y, (b.z - a.z) * zk).normalize();
  const mid = (a, b) => ({ x: (w[a].x + w[b].x) / 2, y: (w[a].y + w[b].y) / 2, z: (w[a].z + w[b].z) / 2 });
  for (const [name, [a, b]] of Object.entries(LIMBS)) real.limbs[name] = Math.min(w[a].visibility, w[b].visibility) > V ? dir(w[a], w[b]) : null;
  real.torso = w[23].visibility > V && w[24].visibility > V ? dir(mid(23, 24), mid(11, 12), 0.5) : null;
  real.shoulders = dir(w[11], w[12], 0.5);                                   // vänster → höger axel
  real.head = w[7].visibility > V && w[8].visibility > V ? dir(w[7], w[8], 0.6) : null; // vänster → höger öra
  real.at = performance.now();
}

/* ---------- Kroppens läge ---------- */
const SIDES = ['L', 'R'], sign = { L: -1, R: 1 };
const body = { dirs: {}, weights: {}, torso: V3(0, 1, 0), shoulders: V3(1, 0, 0), head: V3(1, 0, 0), foot: { L: 0, R: 0 }, look: 0, up: 0, hip: 0, toe: { L: 0, R: 0 }, sole: { L: 0, R: 0 } };
for (const n in LIMBS) { body.dirs[n] = V3(0, -1, 0); body.weights[n] = 0; }
const legs = { L: new Float32Array(4), R: new Float32Array(4) }, arms = { L: new Float32Array(4), R: new Float32Array(4) }, trunk = new Float32Array(7), four = new Float32Array(4), seven = new Float32Array(7);
const c = { s: 0, f: 0, g: 0, t: 0, k: 0, p: null };                                    // se rorelser.js
const blend = (to, from, k) => { for (let i = 0; i < to.length; i++) to[i] += (from[i] - to[i]) * k; };
/* Lägger på en hållning. leg, arm och trunkK = hur mycket den gäller för varje del. */
function wear(name, leg, arm = leg, bodyK = leg) {
  const pose = POSES[name];
  for (const n of SIDES) { c.s = sign[n]; c.f = c.g + (n === 'L' ? 0 : 0.5); if (pose.leg && leg > 0.001) { pose.leg(four, c); blend(legs[n], four, leg); } if (pose.arm && arm > 0.001) { pose.arm(four, c); blend(arms[n], four, arm); } }
  if (pose.body && bodyK > 0.001) { pose.body(seven, c); blend(trunk, seven, bodyK); }
}

/* Hur figuren står på varje färdmedel. deck = höjd över marken, bar = händerna håller i ett styre, side = står i sidled på en bräda */
const RIDES = { rulla: { deck: DECK.y, cadence: 1.6, side: true, pose: 'rulla' }, skateboard: { deck: 0.24, cadence: 1.6, side: true, pose: 'rulla' }, hoverboard: { deck: 0.455, cadence: 1.2, side: true, pose: 'rulla' }, kickbike: { deck: 0.24, cadence: 5, bar: true }, cykel: { deck: 0.38, cadence: 7, bar: true }, bmx: { deck: 0.36, cadence: 7, bar: true, pose: 'cykel' }, guldcykel: { deck: 0.38, cadence: 7, bar: true, pose: 'cykel' }, raketbrada: { deck: 0.465, cadence: 1.2, side: true, pose: 'rulla' }, moln: { deck: 0.475, cadence: 1.2, side: true, pose: 'rulla' }, flygmatta: { deck: 0.43, cadence: 1.2, side: true, pose: 'rulla' }, ufo: { deck: 0.495, cadence: 1.2, side: true, pose: 'rulla' }, inlines: { deck: 0.13, cadence: 4.2 } };
/* Sådant som bara syns ibland: inlines, skidor med stavar, och medaljen man får efter världens egen bana */
const hang = (part, list, shade = 'form') => { const m = new Mesh(build(list, shade), matte); m.visible = false; m.castShadow = true; parts[part].add(m); return m; };
const GEAR = { inlines: [], skidor: [] }, medals = {};
for (const side of SIDES) {
  const s = sign[side], skate = hang('foot' + side, [[box, '#dfe7ee', [0, -0.07, -0.06], [0, 0, 0], [0.06, 0.07, 0.46]], ...[-0.24, -0.12, 0, 0.12].map(z => [cyl, '#ffb627', [0, -0.12, z], [0, 0, Math.PI / 2], [0.055, 0.06, 0.055]])], 'mark'); skate.position.y = -0.05;
  const ski = z => { const k = clamp((-z - 0.62) / 0.34, 0, 1); return -0.118 + 0.17 * k * k; };                           // spetsen böjer sig uppåt
  const plank = (w, h, color, lift) => Array.from({ length: 9 }, (_, i) => { const z0 = 0.62 - i * 0.176, z1 = z0 - 0.176, y0 = ski(z0), y1 = ski(z1); return [box, color, [0, (y0 + y1) / 2 + lift, (z0 + z1) / 2], [Math.atan2(y1 - y0, 0.176), 0, 0], [w * (i === 8 ? 0.72 : 1), h, 0.186]]; });
  GEAR.inlines.push(skate); GEAR.skidor.push(hang('foot' + side, [...plank(0.115, 0.024, '#e8334a', 0), ...plank(0.04, 0.012, '#ffffff', 0.016), [box, '#2b3550', [0, -0.09, -0.02], [0, 0, 0], [0.1, 0.05, 0.24]]]),
    hang('farm' + side, [[cyl, '#2b3550', [s * 0.05, -0.2 + 0.36, 0.33], [0.72, 0, 0], [0.013, 1.02, 0.013]], [cyl, '#ffb627', [s * 0.05, -0.2, 0], [0.72, 0, 0], [0.026, 0.13, 0.026]], [cyl, '#ffb627', [s * 0.05, 0.46, 0.6], [0.72, 0, 0], [0.055, 0.012, 0.055]]]));
}
/* Elden ur raketryggsäcken. Den är liten när figuren springer och växer när hen lämnar marken. */
const fire = hang('pack', rocketFlames(), 'ingen'); fire.position.y = FLAME_Y; fire.castShadow = false; let thrust = 0;
/* Fjärilsvingarna viks runt varsitt fäste */
const wings = [-1, 1].map(s => { const m = hang('pack', butterflyWing(s), 'ingen'); m.position.set(s * 0.03, 0.02, 0.03); return m; }); let flap = 0;
for (const [name, dark, light] of [['guld', '#f0a81c', '#ffe07a'], ['silver', '#9fb2c6', '#eef5fb'], ['brons', '#b8672e', '#f0a670']]) medals[name] = hang('torso', [
  ...[-1, 1].flatMap(s => [0, 1, 2].map(i => { const a = [s * 0.12, 0.4, -0.13], b = [0, 0.19, -0.27], t = (i + 0.5) / 3; return [box, i === 1 ? '#ffffff' : '#e8334a', [mix(a[0], b[0], t) + s * (i - 1) * 0.02, mix(a[1], b[1], t), mix(a[2], b[2], t) - 0.012], [0.55, 0, s * -0.52], [0.022, 0.26, 0.012]]; })),
  [cyl, dark, [0, 0.13, -0.29], [Math.PI / 2 - 0.12, 0, 0], [0.1, 0.03, 0.1], 1.1], [cyl, light, [0, 0.13, -0.3], [Math.PI / 2 - 0.12, 0, 0], [0.078, 0.03, 0.078], 1.2], ...[0, 1, 2, 3, 4].map(i => { const a = i / 5 * Math.PI * 2; return [box, dark, [Math.sin(a) * 0.024, 0.13 + Math.cos(a) * 0.024, -0.317], [0, 0, -a], [0.02, 0.05, 0.006], 1.1]; })], 'ingen');

const DOWN = V3(0, -1, 0), UP = V3(0, 1, 0), tmp = V3(), tmp2 = V3(), tmp3 = V3(), chest = V3(), spot = V3(), wind = V3(), side = V3(), basis = new Matrix4(), twist = new THREE.Euler(), slant = new THREE.Quaternion(), ankle = V3(), joint = V3(), knee = V3();
// Riktning för en lem som svänger framåt (+) eller bakåt (−), med lite utåtvinkel
const swing = (a, out = 0) => tmp.set(out, -Math.cos(a), -Math.sin(a)).normalize();
// Bygger en vridning av "höger" och "uppåt"
const orient = (mesh, right, up) => { const z = tmp.crossVectors(right, up).normalize(), x = tmp2.crossVectors(up, z).normalize(); mesh.quaternion.setFromRotationMatrix(basis.makeBasis(x, up, z)); };
/* Segersnurren: spin går från 1 till 0 och ger ett helt varv */
export const twirl = spin => (spin > 0 ? smooth(0, 1, 1 - spin) * Math.PI * 2 : 0);

let riding = 0, rideKind = 'skateboard', deck = 0, sway = 0, bob = 0, bobV = 0, lastY = 0, tall = 1, tallV = 0, own = 0, ownName = 'vila', gesture = null, gestureAt = 0, hopping = false, hop = 0, hopSide = -1, watch = 0, watchFor = 1, yaw = 0, onDeck = 0, neck = 0;

/* ---------- På en bräda ---------- */
const feet = footing(), stancing = { way: 1, manual: 0, slide: 0, grab: 0 };
/* Var höften och fötterna ska vara just nu, se bradan/stans.js */
function rideBoard(dt, p, air, duck) {
  const s = stancing, k = damp(12, dt), go = (key, yes) => { s[key] += ((yes ? 1 : 0) - s[key]) * k; }; Object.assign(s, { way: p.way ?? 1, push: p.push ?? 0, kick: p.kick ?? 0, ground: RIDES[rideKind].deck, air, duck, lift: p.lift ?? 0 });
  go('manual', p.pose === 'manual'); go('slide', p.pose === 'grind'); go('grab', p.pose === 'grabb'); return stand(feet, s);
}
/* Ställer fötterna på däcket och böjer benen så att de når, även när nosen är uppe. Svarar med höftens plats. */
function plant(p, { yaw, hip, front, back }, B, R, hipY) {
  const s = body, way = p.way ?? 1, nose = p.nose ?? 0, pivot = p.pivot ?? 0, dip = p.dip ?? 0, cy = Math.cos(-yaw), sy = Math.sin(-yaw), x = (hip.x * cy + hip.z * sy) * B, z = (hip.z * cy - hip.x * sy) * B, y = mix(hipY, hip.y + dip, B);
  for (const n of SIDES) {
    const q = (n === 'L') === way > 0 ? front : back, on = q === back ? 1 - (p.push ?? 0) : 1, h = R.deck + (rideKind === 'rulla' ? kick(q.z) : 0);              // on = foten står på däcket och följer med när det lutar
    const fz = mix(q.z, h * Math.sin(nose) + q.z * Math.cos(nose) + pivot * (1 - Math.cos(nose)), on), fy = q.y + dip + on * (h * Math.cos(nose) - q.z * Math.sin(nose) + pivot * Math.sin(nose) - R.deck);
    ankle.set(q.x * cy + fz * sy, fy + LEN.foot * Math.cos(q.pitch) + 0.17 * Math.max(0, Math.sin(-q.pitch)), fz * cy - q.x * sy); joint.set(x + sign[n] * LEN.hip, y, z); bend(tmp, tmp2, joint, ankle, knee.set(sign[n] * 0.42, 0.1, -1), LEN.thigh, LEN.shin);
    s.dirs['thigh' + n].lerp(tmp, B).normalize(); s.dirs['shin' + n].lerp(tmp2, B).normalize(); s.toe[n] = (q.yaw - yaw) * B; s.sole[n] = nose * on * B; s.foot[n] = mix(s.foot[n], q.pitch, B);
  }
  return [x, y, z];
}

/* Fötternas nedslag sedan förra bilden: [x, sida], där sidan är −1 eller 1 gånger figurens storlek. Används för spår och damm. */
export const steps = [], grounded = { L: true, R: true };

/* p.stand = en färdig hållning från traning/hallningar.js. Då gäller bara den, från fötterna till fingertopparna.
   p = { x, y, vx, air 0-1, airT, duck, stumble, fly, spin, turn, ride, cadence, auto, idle } och det som scener kan ändra, se freeBody i spel/lage.js */
export function updateAvatar(dt, p) {
  const s = body, live = performance.now() - real.at < 500 && !p.auto, fly = p.fly ?? 0, { air, duck } = p;
  c.p = p; c.t += dt; steps.length = 0;
  if (p.ride) rideKind = p.ride; riding += ((p.ride ? 1 : 0) - riding) * damp(9, dt); const w = riding < 0.01 ? 0 : riding, R = RIDES[rideKind];
  deck = R.deck * w; for (const k in GEAR) for (const m of GEAR[k]) m.visible = k === (p.gear ?? p.ride); for (const k in medals) medals[k].visible = k === p.medal;
  const was = c.g; c.g += dt * mix(p.cadence, R.cadence, w) / (Math.PI * 2);
  if (air > 0.05 !== hopping) { hopping = air > 0.05; if (hopping) { hop = Math.floor(Math.random() * 3); hopSide = c.g % 1 < 0.5 ? 1 : -1; } } p.hop ??= hop; p.hopSide ??= hopSide;

  onDeck += ((p.ride && R.side ? 1 : 0) - onDeck) * damp(9, dt); const B = onDeck < 0.01 ? 0 : Math.min(onDeck, 1 - fly);   // så mycket figuren står på en bräda

  // 1. Hållningarna läggs på varandra
  wear(p.idle ? 'vila' : 'spring', 1); if (w) wear(R.pose ?? rideKind, w);
  if (p.idle && !p.stand) { gestures(dt); } else { gesture = null; whirl = 0; gestureAt = c.t + 1.2; }
  const late = p.airT > 0 ? smooth(0.55, 0.92, p.airT) : 0, up = Math.min(1, air * 2.2);
  wear('hoppa', up * (1 - 0.8 * w), up * (1 - B)); wear('falla', up * late * (1 - 0.8 * w), up * late * (1 - B)); if (B) wear('ollie', 0, up * B);
  wear('ducka', duck * (1 - B)); if (B) wear('hukad', 0, duck * B); if (fly) wear('flyga', fly);
  if (p.pose) ownName = p.pose; own += ((p.pose ? 1 : 0) - own) * damp(12, dt); if (own > 0.01) wear(ownName, own);
  if (p.stumble > 0.02) { const k = Math.min(1, p.stumble * 1.6), flail = c.t * 23; for (const n of SIDES) { four.set([1.7 + 0.9 * Math.sin(flail + sign[n]), 0.5, 1.4, 0.7]); blend(arms[n], four, k * 0.85); } trunk[0] += 0.3 * k * Math.sin(p.stumble * 9); trunk[3] -= 0.3 * k; }

  // 2. Spelarens riktiga leder. Benen följer först när hen faktiskt lyfter eller flyttar benet, annars springer de.
  const k = damp(p.idle ? 11 : 26, dt), keep = 1 - fly, st = p.stand;
  if (st) { for (const name in s.dirs) { s.dirs[name].copy(st.dirs[name]); s.weights[name] = 0; } for (const n of SIDES) s.foot[n] = st.foot[n]; }
  else for (const n of SIDES) {
    const L = legs[n], A = arms[n], sg = sign[n], thigh = real.limbs['thigh' + n], lift = live && thigh ? smooth(0.3, 0.65, Math.acos(clamp(-thigh.y, -1, 1))) * (1 - 0.8 * duck) : 0;
    for (let i = 0; i < 4; i++) {
      const name = (i === 0 ? 'thigh' : i === 1 ? 'shin' : i === 2 ? 'uarm' : 'farm') + n, target = i === 0 ? swing(L[0], sg * L[2]) : i === 1 ? swing(L[0] - L[1], sg * L[2] * 0.3) : i === 2 ? swing(A[0], sg * A[2]) : swing(A[0] + A[1], sg * A[3]), r = live ? real.limbs[name] : null;
      s.weights[name] += ((r ? (i < 2 ? lift * (1 - w) : R.bar && r.y < 0.1 ? 1 - w : 1 - 0.65 * B * smooth(-0.1, -0.6, r.y)) * keep * (1 - own * (i < 2 ? 0.85 : 1 - (p.arms ?? 0.15))) : 0) - s.weights[name]) * damp(8, dt);
      if (r) target.lerp(r, s.weights[name]); s.dirs[name].lerp(target, k).normalize();
    }
    s.foot[n] += (mix(L[3], -0.5, s.weights['thigh' + n]) - s.foot[n]) * k;
  }
  tmp.set(trunk[1], Math.cos(trunk[0]), -Math.sin(trunk[0])); if (live && real.torso) tmp.lerp(real.torso, (0.75 - 0.35 * duck) * (1 - 0.6 * w) * (1 - B) * keep * (1 - own)); st ? s.torso.copy(st.torso) : s.torso.lerp(tmp, k).normalize();
  tmp.set(1, 0, trunk[2]); if (live && real.shoulders) tmp.lerp(real.shoulders, (1 - w) * (1 - own)); st ? s.shoulders.copy(st.shoulders) : s.shoulders.lerp(tmp, k).normalize();
  // I sidled på brädan vrids kroppen, men huvudet tittar framåt
  const board = B ? rideBoard(dt, p, air, duck) : null, turned = board ? (board.yaw + (p.steer ?? clamp(-p.vx * 0.045, -0.35, 0.35))) * B : 0; neck = board ? -turned * 0.86 : neck * (1 - damp(12, dt));
  tmp.set(1, 0, 0); if (live && real.head) tmp.copy(real.head); s.head.lerp(tmp.applyAxisAngle(UP, neck), damp(12, dt)).normalize(); s.up += (trunk[6] - s.up) * k;

  // 3. Delarna placeras från höften och utåt. Höften läggs så att den lägsta foten når marken.
  let hipY = 0; for (const n of SIDES) { const a = s.foot[n]; hipY = Math.max(hipY, -(s.dirs['thigh' + n].y * LEN.thigh + s.dirs['shin' + n].y * LEN.shin) + LEN.foot * Math.cos(a) + (a < 0 ? 0.17 * Math.sin(Math.min(1.4, -a)) : 0.07 * Math.sin(a))); }
  hipY += s.up * (1 - Math.min(1, air * 3)) * (1 - w); s.hip = hipY;
  let hipX = 0, hipZ = 0; s.toe.L = s.toe.R = s.sole.L = s.sole.R = 0;
  if (board) [hipX, hipY, hipZ] = plant(p, board, B, R, hipY); if (st) { hipX = st.hip.x; hipY = st.hip.y; hipZ = st.hip.z; s.toe.L = st.toe.L; s.toe.R = st.toe.R; } s.hip = hipY;
  parts.torso.position.set(hipX, hipY, hipZ); orient(parts.torso, s.shoulders, s.torso); chest.copy(s.torso).multiplyScalar(LEN.torso - 0.08).add(parts.torso.position);
  for (const n of SIDES) {
    const chain = (upper, lower, len) => { parts[upper].position.copy(spot); parts[upper].quaternion.setFromUnitVectors(DOWN, s.dirs[upper]); parts[lower].position.copy(spot).addScaledVector(s.dirs[upper], len); parts[lower].quaternion.setFromUnitVectors(DOWN, s.dirs[lower]); };
    spot.copy(chest).addScaledVector(s.shoulders, sign[n] * LEN.shoulder); chain('uarm' + n, 'farm' + n, LEN.uarm);
    spot.set(hipX + sign[n] * LEN.hip, hipY, hipZ); chain('thigh' + n, 'shin' + n, LEN.thigh);
    parts['foot' + n].position.copy(parts['shin' + n].position).addScaledVector(s.dirs['shin' + n], LEN.shin); parts['foot' + n].quaternion.setFromEuler(twist.set(s.foot[n], sign[n] * -0.1 * (1 - B) + s.toe[n], 0)); if (s.sole[n]) parts['foot' + n].quaternion.premultiply(slant.setFromAxisAngle(tmp3.set(Math.cos(board.yaw), 0, Math.sin(board.yaw)), s.sole[n]));
    if (st) { if (st.down[n] && !grounded[n]) steps.push([p.x + parts['foot' + n].position.x, sign[n]]); grounded[n] = st.down[n]; }
    else if (!p.idle && !w && air < 0.05 && !fly && own < 0.5) { const f = n === 'L' ? 0 : 0.5; if (Math.floor(was - f) !== Math.floor(c.g - f)) steps.push([p.x + sign[n] * LEN.hip * (p.size ?? 1), sign[n] * (p.size ?? 1)]); }
  }
  tmp3.copy(s.torso).lerp(UP, 0.72).normalize(); parts.head.position.copy(chest).addScaledVector(s.torso, 0.085); orient(parts.head, s.head, tmp3);

  // 4. Hela figuren: fil, hopphöjd, lutning in i filbytet och ett litet snubbel vid krock. Kroppen fjädrar när hen trycker ifrån och landar.
  const vy = clamp((p.y - lastY) / dt, -9, 9); if (p.y > 0 && lastY <= 0) tallV += 2.6; if (p.y <= 0 && lastY > 0) tallV -= p.big ? 7 : 5.2; lastY = p.y;
  for (let left = Math.min(dt, 0.1); left > 0.0001; left -= 0.016) { const h = Math.min(left, 0.016); tallV += ((1 + 0.05 * Math.min(1, Math.abs(vy) * 0.16) * (1 - w) - tall) * 420 - tallV * 19) * h; tall += tallV * h; }
  tall = clamp(tall, 0.62, 1.22); const big = p.size ?? 1, wide = big / Math.sqrt(tall), tilt = p.tilt ?? 0; avatar.scale.set(wide, tall * big, wide);
  yaw += (clamp(-p.vx * 0.055, -0.45, 0.45) * (1 - fly) - yaw) * damp(14, dt);
  avatar.position.set(p.x, p.y + deck + 0.8 * big * (1 - Math.cos(tilt)), 0.8 * big * Math.sin(tilt));                       // en volt snurrar runt magen, inte runt fötterna
  avatar.rotation.order = B ? 'XZY' : 'XYZ';                                                                              // i sidled ska lutningen ändå gå åt sidan på skärmen
  avatar.rotation.set(-tilt - 0.35 * p.stumble * Math.sin(p.stumble * 9), twirl(p.spin) + whirl + (p.turn ?? 0) + yaw * (1 - B) + turned, (p.roll ?? 0) + clamp(-p.vx * 0.04, -0.27, 0.27) + 0.25 * p.stumble * Math.sin(p.stumble * 14));

  // 5. Huvudet och blicken
  const face = attention(dt, p); s.look += (face.yaw - s.look) * damp(7, dt); s.nodding = (s.nodding ?? 0) + (face.pitch - (s.nodding ?? 0)) * damp(7, dt);
  const free = live && real.head ? 0.45 : 1; parts.head.rotateY(-(trunk[4] * (1 - face.k) + s.look) * free + yaw * -0.35); parts.head.rotateX(-trunk[3] * free + s.nodding - (st?.nod ?? 0)); parts.head.rotateZ(-trunk[5] * free);
  me.face.look(face.k ? -(face.toYaw - s.look) / 0.55 : -trunk[4] * 0.9 - p.vx * 0.05, face.k ? -(face.toPitch - s.nodding) / 0.5 : -0.1 + trunk[3] * 0.3);
  me.face.feel(p.mood ?? feeling(p, air, duck, fly)); me.face.update(dt, p.idle ? 0 : 5 * Math.sin(c.g * Math.PI * 4));
  if (!p.idle && me.face.mood === 'bus' && Math.random() < dt * 0.4) me.face.wink();

  // 6. Det som släpar efter: ryggsäcken på en fjäder, håret och halsduken
  bobV += (-bob * 180 - bobV * 11 - vy * 5 + (p.idle ? 0 : Math.sin(c.g * Math.PI * 4) * 6)) * Math.min(dt, 0.03); bob = clamp(bob + bobV * Math.min(dt, 0.03), -0.1, 0.12);
  parts.pack.quaternion.copy(parts.torso.quaternion); parts.pack.position.set(0, 0.22 + bob, 0.285).applyQuaternion(parts.torso.quaternion).add(parts.torso.position); parts.pack.rotateX(bob * 1.6); parts.pack.rotateZ(sway * 0.25);
  sway += ((clamp(-p.vx * 0.06, -0.5, 0.5) + (p.idle ? 0.05 * Math.sin(c.t * 2) : 0.2 * Math.sin(c.g * Math.PI * 2))) - sway) * damp(9, dt);
  fire.visible = rockets; if (rockets) { thrust += ((p.idle ? 0.22 : 0.4 + 0.9 * Math.max(air, fly) + (p.ride ? 0.4 : 0)) - thrust) * damp(9, dt); fire.scale.set(0.8 + 0.25 * thrust, thrust * (1 + 0.18 * Math.sin(c.t * 47) + 0.12 * Math.sin(c.t * 71)), 0.8 + 0.25 * thrust); }
  const high = Math.max(air, fly); if (winged) flap += dt * (p.idle ? 2.4 : 6 + 14 * high); wings.forEach((w, i) => { w.visible = winged; w.rotation.y = (i ? -1 : 1) * (0.55 + (p.idle ? 0.35 : 0.3 + 0.2 * high) * Math.sin(flap)); });
  if (cape.mesh.visible) { avatar.updateMatrixWorld(); cape.update(dt, avatar.localToWorld(spot.copy(parts.torso.position).addScaledVector(s.torso, 0.39).add(tmp.set(0, 0, 0.17))), p.idle ? wind.set(0, 0, 0.8 + 0.5 * Math.sin(c.t * 0.9)).transformDirection(avatar.matrixWorld) : wind.set(-p.vx * 1.8, 0, 6.5 + 5 * fly), avatar.localToWorld(tmp3.copy(parts.torso.position)), side.set(1, 0, 0).transformDirection(avatar.matrixWorld), avatar.scale.x); }
  for (const n of ['tail0', 'tail1']) if (parts[n]) parts[n].rotation.set(clamp(0.1 + bob * 5 + fly * 0.7 + air * 0.5 - trunk[3] * 0.4, -0.5, 1.2), 0, sway);
  if (scarf.mesh.visible) { avatar.updateMatrixWorld(); scarf.update(dt, avatar.localToWorld(spot.copy(chest).addScaledVector(s.torso, 0.07).add(tmp.set(0.12, 0, 0.1))), wind.set(-p.vx * 2.5, 0, p.idle ? 0.7 + 0.5 * Math.sin(c.t * 0.9) : 9 + 5 * fly), avatar.localToWorld(tmp3.copy(parts.torso.position))); }
  else { parts.scarf.position.copy(chest).addScaledVector(s.torso, 0.05); parts.scarf.position.x += 0.13; parts.scarf.position.z += 0.13; parts.scarf.rotation.set(-0.9 - 0.25 * Math.sin(c.g * Math.PI * 4) - air * 0.8, 0, 0.15 + 0.1 * Math.sin(c.g * Math.PI * 2)); }
}

/* Var en hand är just nu, i världen. Används av det som figuren håller i, till exempel lianerna. */
export function handAt(n, out) { out.copy(body.dirs['uarm' + n]).multiplyScalar(LEN.uarm).add(parts['uarm' + n].position).addScaledVector(body.dirs['farm' + n], LEN.farm + 0.05); avatar.updateMatrixWorld(); return avatar.localToWorld(out); }

/* Gester när figuren står still: en i taget, med en paus emellan. Vilka det blir beror på personligheten. */
const LONG = { vinka: 1.9, stracka: 2.6, jubel: 1.9, dansa: 3.4, peka: 1.6, tuta: 2.8, pusta: 3, jogga: 2.4, snurra: 5.6, robot: 4.4, disko: 4.4 }, SPIN = 1.4; let whirl = 0;
function gestures(dt) {
  if (c.p.gesture !== undefined) { if (c.p.gesture && gesture?.name !== c.p.gesture) gesture = { name: c.p.gesture, t: 0, for: 1e9, k: 0 }; if (!c.p.gesture) gesture = null; }
  else if (!gesture && c.t > gestureAt) { const list = dance ? [...trait.gestures, dance] : trait.gestures, name = list[Math.floor(Math.random() * list.length)]; gesture = { name, t: 0, for: LONG[name] * mix(0.85, 1.2, Math.random()) }; }
  // Piruetten: ett varv i taget, med en kort paus där blicken möter spelaren. Avbryts den snurrar figuren klart varvet.
  if (gesture?.name === 'snurra') { const n = gesture.t / SPIN; whirl = calmMotion.matches ? 0 : (Math.floor(n) + smooth(0.12, 0.88, n % 1)) * Math.PI * 2; } else if (whirl) { whirl %= Math.PI * 2; whirl = whirl > Math.PI * 2 - 0.02 || whirl < 0.02 ? 0 : whirl + (Math.PI * 2 - whirl) * damp(9, dt); }
  if (!gesture) return;
  gesture.t += dt; c.k = clamp(gesture.t / gesture.for, 0, 1); const on = smooth(0, 0.28, gesture.t) * smooth(0, 0.3, gesture.for - gesture.t); wear(gesture.name, on);
  if (gesture.t >= gesture.for) { gesture = null; gestureAt = c.t + mix(0.9, 3, Math.random()); }
}
/* Startar en viss gest direkt, till exempel när barnet har valt nya kläder */
export function act(name) { gesture = { name, t: 0, for: LONG[name] ?? 2 }; }

/* Vad figuren tittar på: en punkt som läget pekar ut, eller spelaren framför skärmen då och då */
const gaze = { k: 0, yaw: 0, pitch: 0, toYaw: 0, toPitch: 0 };
function attention(dt, p) {
  if ((watchFor -= dt) < 0) { watch = watch ? 0 : 1; watchFor = watch ? mix(1.6, 3.4, Math.random()) : mix(1.2, 3, Math.random()); }
  const to = p.look ?? (p.idle || (p.auto && watch) ? camera.position : null); gaze.k = 0; gaze.yaw = gaze.pitch = 0; if (!to) return gaze;
  tmp.copy(parts.head.position); tmp.y += 0.3; avatar.updateMatrixWorld(); avatar.localToWorld(tmp); tmp2.subVectors(to, tmp).applyAxisAngle(UP, -avatar.rotation.y - neck);
  const y = Math.atan2(tmp2.x, -tmp2.z), up = Math.atan2(tmp2.y, Math.hypot(tmp2.x, tmp2.z)); if (Math.abs(y) > 1.75) return gaze;      // bakom ryggen
  gaze.k = 1; gaze.toYaw = y; gaze.toPitch = up; gaze.yaw = clamp(y * 0.72, -0.95, 0.95); gaze.pitch = clamp(up * 0.6, -0.4, 0.4); return gaze;
}
/* Minen följer det som händer */
function feeling(p, air, duck, fly) {
  if (p.stumble > 0.1) return 'oj'; if (p.spin > 0 || fly > 0.3) return 'skratt'; if (air > 0.3) return hop === 1 ? 'kampar' : hop === 2 ? 'wow' : 'skratt'; if (duck > 0.4) return 'fokus'; if (p.ride) return 'bus';
  if (p.idle) return gesture ? trait.moods[gesture.name] ?? { jubel: 'skratt', dansa: 'sjunger', pusta: 'trott', snurra: 'stolt', robot: 'fokus', disko: 'sjunger' }[gesture.name] ?? 'glad' : Math.sin(c.t * 0.37) > 0.55 ? trait.mood : 'glad';
  return 'glad';
}
/* Var något som sätts på huvudet hamnar: ovanpå hattens brätte. turn blir huvudets lutning. Används av kronan som spelaren vinner av Gorillakungen. */
export function headAt(out, turn = null) { out.set(0, 0.49, 0.012).applyQuaternion(parts.head.quaternion).add(parts.head.position); avatar.updateMatrixWorld(); if (turn) parts.head.getWorldQuaternion(turn); return avatar.localToWorld(out); }
