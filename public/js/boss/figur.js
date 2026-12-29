/* Bossens kropp på skärmen: leder på fjädrar, ett ansikte som lever, och det som flyger mellan den och spelaren.
   Reglerna finns i regler.js, anfallen i anfall.js och varje boss sätt att vara i typer.js. */
import { CONFIG } from '../config.js';
import { clamp, damp, mix, smooth, calmMotion } from '../util.js';
import { env, Mesh, Group, THREE, scene, build, makeMatte, matte, burst, dot, V3 } from '../world.js';
import { starShape, pickGeo } from '../krafter.js';
import { ballGeo } from '../jattebollar.js';
import { spray } from '../grafik/partiklar.js';
import { ring } from '../effekter.js';
import { sound } from '../sound.js';
import { player, shake } from '../spel/lage.js';
import { BOSSES, FACE, FRIENDS, JOINTS } from './former.js';
import { LATE } from './anfall.js';
import { TYPES } from './typer.js';

const TELL = 0.75, REST = 0.45;                                    // bossen tar sats TELL sekunder före anfallet och står kvar REST sekunder efter
/* [styvhet, dämpning] för varje led. Lederna går lite förbi målet och svänger in, så att kroppen känns tung och mjuk. */
const SPRING = { waist: [80, 9.5], head: [120, 11], L: [150, 14], R: [150, 14], legL: [190, 21], legR: [190, 21], loose: [210, 8] };
/* Hållningen som bossen är på väg till. Vinklar i radianer:
     waist och head = [framåt, vridning, lutning], L och R = [arm framåt, arm utåt, armbågens böjning, underarmen inåt], legL och legR = [framåt, utåt],
     loose = [upp, framåt, lutning, storlek] för det som sitter löst (kronan eller högtalaren).
   x, y, z = flytt i meter, turn, roll och flip = hela kroppen runt sina axlar, squash = ihoptryckt, puff = uppblåst mage, stretch = storlek,
   gap = munnen, brow = −1 arg till 1 förvånad, lid = 0 blundar till 1 öppna ögon, dizzy = snurrögon, snap = hur snabbt lederna rör sig */
const p = { waist: [0, 0, 0, 0], head: [0, 0, 0, 0], L: [0, 0, 0, 0], R: [0, 0, 0, 0], legL: [0, 0, 0, 0], legR: [0, 0, 0, 0], loose: [0, 0, 0, 0] };
function rest() { for (const n in SPRING) p[n].fill(0); Object.assign(p, { x: 0, y: 0, z: 0, turn: 0, roll: 0, flip: 0, squash: 0, puff: 0, stretch: 1, gap: 0, brow: 0, lid: 1, dizzy: false, show: true, snap: 1, still: false }); p.L[1] = p.R[1] = 0.3; p.L[2] = p.R[2] = 0.35; }

/* ---------- Bygget ---------- */
const made = {}, minus = (a, b) => a.map((v, i) => v - b[i]);
const shadow = new Mesh(new THREE.PlaneGeometry(1, 1, 1, 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dot, color: '#0c2338', transparent: true, opacity: 0.5, depthWrite: false })); shadow.visible = false; shadow.position.y = 0.024; scene.add(shadow);
/* En boss byggs första gången miljöns boss behövs */
function make(name) {
  const parts = BOSSES[name](), skin = makeMatte(), root = new Group(), mesh = (list, shade = 'form') => { const m = new Mesh(build(list, shade), skin); m.castShadow = true; return m; };
  const joint = (at, parent, ...inside) => { const g = new Group(); g.position.set(...at); if (inside.length) g.add(...inside); parent.add(g); return g; }, face = (list, at = [0, 0, 0]) => { const m = mesh(list, 'ingen'); m.castShadow = false; m.position.set(...at); return m; };
  const waist = joint(JOINTS.waist, root, mesh(parts.body, 'mark')), body = waist.children[0], head = joint(minus(JOINTS.head, JOINTS.waist), waist, mesh(parts.head)); body.position.y = -JOINTS.waist[1];
  const b = { name, root, skin, waist, body, head, type: TYPES[name], now: {}, vel: {}, squash: 0, sv: 0, lid: 1, look: [0, 0], gap: 0, brow: 0, blink: 2, lit: 0, big: 1 };
  b.iris = face(parts.iris ?? FACE.iris(parts.eyes)); b.eyes = joint([0, parts.eyes[0], 0], head, face(parts.white ?? FACE.white(parts.eyes)), b.iris); b.spin = face(parts.dizzy); head.add(b.spin);
  b.brows = [-1, 1].map(s => { const m = face(FACE.brow(parts.brows), [s * parts.brows[2], parts.brows[0], parts.brows[1]]); head.add(m); return m; }); b.browY = parts.brows[0];
  if (parts.jaw) b.jaw = joint(parts.jaw.at, head, mesh(parts.jaw.parts)); else { b.shut = face(parts.mouth); b.open = face(parts.open ?? FACE.gap(parts.gap), [0, parts.gap[0], parts.gap[1]]); head.add(b.shut, b.open); }
  b.mouthY = parts.jaw ? 0.3 : parts.gap[0]; b.mouthZ = parts.jaw ? 1.7 : parts.gap[1] + 0.2;
  if (parts.loose) { const on = parts.loose.on === 'head'; b.looseAt = on ? parts.loose.at : minus(parts.loose.at, JOINTS.waist); b.loose = joint(b.looseAt, on ? head : waist, mesh(parts.loose.parts)); b.trophy = new Mesh(b.loose.children[0].geometry, matte); b.trophy.castShadow = true; b.trophy.visible = false; scene.add(b.trophy); }
  const arm = mesh(parts.arm), fore = mesh(parts.fore), leg = mesh(parts.leg), side = (m, s) => { if (s > 0) return m; const c = m.clone(); c.scale.x = -1; return c; }, [ax, ay, az] = minus(JOINTS.arm, JOINTS.waist), [fx, fy, fz] = JOINTS.fore, [lx, ly, lz] = JOINTS.leg;
  for (const [n, s] of [['L', -1], ['R', 1]]) { const shoulder = joint([s * ax, ay, az], waist, side(arm, s)); b[n] = [shoulder, joint([s * fx, fy, fz], shoulder, side(fore, s))]; b['leg' + n] = joint([s * lx, ly, lz], root, side(leg, s)); }
  b.stars = Array.from({ length: 4 }, () => { const s = new Mesh(pickGeo(name), starShape[1]); s.scale.setScalar(0.36); root.add(s); return s; });
  if (FRIENDS[name]) { b.friend = new Mesh(build(FRIENDS[name](), 'mark'), matte); b.friend.castShadow = true; b.friend.visible = false; scene.add(b.friend); }
  for (const n in SPRING) { b.now[n] = [0, 0, 0, 0]; b.vel[n] = [0, 0, 0, 0]; } root.visible = false; scene.add(root); return b;
}
const bossFor = name => (made[name] ??= make(name));
/* Bygger bossen i förväg, så att det inte hackar när den kommer */
export const warm = name => { bossFor(name); ballGeo(name); };

/* Avståndet där bossen springer framför spelaren */
export const bossDistance = speed => clamp(speed * CONFIG.boss.ahead, 15, 28);

/* ---------- Bollarna ---------- */
const at = V3(0, 0, -30), spot = V3(), big = new Mesh(new THREE.BufferGeometry(), matte); big.castShadow = true; big.visible = false; scene.add(big);
export const bossAt = () => spot.set(at.x, at.y + 4.4, at.z);
const shots = Array.from({ length: 10 }, () => ({ mesh: null, t: 9 })); let next = 0;
/* Det som spelaren kastar tillbaka */
export function throwAtBoss(x, y) {
  const s = shots[next = (next + 1) % shots.length]; if (!s.mesh) { s.mesh = new Mesh(ballGeo(env.name), matte); s.mesh.castShadow = true; scene.add(s.mesh); }
  s.mesh.geometry = ballGeo(env.name); s.t = 0; s.side = next % 2 ? 1 : -1; s.from = [x + s.side * 0.5, y + 1.5, -0.3]; s.goal = (Math.random() - 0.5) * 2; s.high = 3 + Math.random() * 3.4;
}
function moveShots(dt, b) {
  for (const s of shots) {
    if (!s.mesh) continue; s.mesh.visible = s.t < 1; if (s.t >= 1) continue;
    s.t += dt / 0.42; const t = Math.min(1, s.t), y = at.y + s.high * (b?.big ?? 1) * 1.3;
    s.mesh.position.set(mix(s.from[0], at.x + s.goal, t), mix(s.from[1], y, t) + 5 * t * (1 - t), mix(s.from[2], at.z + 1.8, t)); s.mesh.rotation.x -= dt * 14; s.mesh.scale.setScalar(0.32 + 0.12 * t);
    if (s.t >= 1 && b) { hurt(b, s.side, 1); burst(at.x + s.goal, y, at.z + 2.2, 12, [...env.dust, '#ffd166'], 7); sound.hurt(); if (Math.random() < 0.5) b.type.voice.aj(); }
  }
}
/* En träff knuffar till kroppen: lederna får fart och svänger sedan in igen */
function hurt(b, side, k) {
  const v = b.vel; v.waist[0] -= 3.4 * k; v.waist[1] -= side * 3 * k; v.head[0] -= 6 * k; v.head[2] += side * 4 * k; for (const n of ['L', 'R']) { v[n][1] += 6 * k; v[n][0] += 4 * k * (Math.random() - 0.3); } v.loose[0] += 5 * k; b.sv += 5 * k; b.lit = Math.max(b.lit, 0.7);
}

/* ---------- En bild ---------- */
/* Det som typerna får veta: f = reglerna, t och was = sekunder i läget nu och förra bilden, time = sekunder sedan bossen kom, s = sekunder till anfallet släpps (minus) eller sedan det släpptes (plus),
   a = anfallet, aim = dess sida, gaze = åt vilket håll spelaren står, at = platsen. hit(x) och bang(x) = nu passerades tiden x. */
const c = { f: null, b: null, at, t: 0, was: 0, dt: 0, time: 0, s: -9, ws: -9, a: null, aim: 0, gaze: 0, phase: 0, mouth: V3(), hit: x => c.was < x && c.t >= x, bang: x => c.ws < x && c.s >= x,
  /* Visar den stora bollen, till exempel när Frostjätten kommer som en snöboll */
  ball(x, y, z, r, rx = 0) { big.visible = r > 0.02; big.geometry = ballGeo(env.name); big.position.set(x, y, z); big.scale.setScalar(r); big.rotation.set(rx, 0, 0); },
  /* Partiklar ur munnen, i riktning mot spelaren */
  breathe(o) { spray({ x: c.mouth.x, y: c.mouth.y, z: c.mouth.z, area: 0.3, ...o }); } };
let shown = null, z = -30, state = '';

export function drawBoss(dt, g) {
  const f = g.boss; big.visible = false; moveShots(dt, shown);
  if (!f) { if (shown) { for (const m of [shown.root, shown.trophy, shown.friend, shadow]) if (m) m.visible = false; shown = null; } return; }
  const b = bossFor(env.name), T = b.type, D = bossDistance(g.speed);
  if (shown !== b) { if (shown) shown.root.visible = false; shown = b; z = -D; state = ''; at.set(0, 0, z); b.lit = b.squash = b.sv = 0; b.done = b.gone = false; for (const n in SPRING) { b.now[n].fill(0); b.vel[n].fill(0); } if (b.loose) { b.loose.visible = true; b.trophy.visible = false; } }
  if (state !== f.state + f.step) { state = f.state + f.step; c.was = -1; c.ws = -9; } else c.was = c.t;
  Object.assign(c, { f, b, dt, t: f.state === 'final' ? f.s : f.t, time: f.time, phase: f.phase });

  // Vilket anfall är det som gäller? Det som är på väg ut, eller det som nyss släpptes.
  const since = g.time - f.threw - LATE, until = f.state === 'kast' && f.left && f.plan[0].blocked ? (-g.nextZ - f.reach) / g.speed + LATE : 9, a = since < REST && f.last ? f.last : until < TELL ? f.plan[0] : null;
  if (a !== c.a) c.ws = -9; else c.ws = c.s; c.a = a; c.s = a ? (a === f.last ? since : -until) : -9;
  const lanes = a?.blocked ?? [], aim = lanes.length ? lanes.reduce((n, l) => n + CONFIG.laneX[l], 0) / lanes.length : 0; c.aim = aim; c.gaze = clamp((player.x - at.x) / 5, -1, 1);

  // Hållningen läggs ihop av typen
  rest(); p.head[1] = c.gaze * 0.4;
  if (f.state === 'in') T.intro(p, c);
  else if (f.state === 'kast') { const home = f.home - g.time; T.run(p, c); if (f.round > 1 && f.t < 1.15) T.rage(p, c); else if (f.last?.roll && home > 0 && since >= 0) { T.back(p, c, home); b.gone = true; } else if (b.gone) { b.gone = false; b.squash = 0.4; shake(0.8); ring(at.x, env.dust, 26, 9, at.z + 1.6); sound.thud(); } else if (a) T.tell[a.kind](p, c); else if (f.mood && f.time - f.mood.at < 1.1) T[f.mood.what === 'skratt' ? 'laugh' : 'grumble'](p, c); }
  else if (f.state === 'trott') daze(p, c, T);
  else if (f.state === 'final') fear(p, c, T);
  else f.won ? T.beaten(p, c) : leave(p, c, T);

  // Var den står: långt fram när den anfaller, nära när den är yr
  const near = -CONFIG.boss.near, want = f.state === 'trott' ? near : f.state === 'final' ? near - 2.4 : f.state === 'ut' ? (f.won ? near - 2.4 : -D - f.t * f.t * 20) : -D, side = f.state === 'kast' ? (a && a.type === 'block' ? aim * 0.62 : Math.sin(f.time * 0.9) * 1.3) : f.state === 'in' || (f.state === 'ut' && !f.won) ? 0 : player.x * 0.9;   // yr och i finalen ställer den sig framför spelaren
  z += (want - z) * damp(f.state === 'ut' && !f.won ? 9 : 2.8, dt); b.side = (b.side ?? 0) + (side - (b.side ?? 0)) * damp(a ? 7 : 2.6, dt);
  at.set(b.side + p.x, p.y, z + p.z); b.big = T.size * p.stretch;

  springs(b, dt); wearPose(b, dt); drawStars(b); mouth(b);
  shadow.visible = p.show && at.y < 9; shadow.position.set(at.x, 0.024, at.z); const high = clamp(at.y / 9, 0, 1); shadow.scale.set(7.4 * b.big * (1 - 0.5 * high), 1, 5.6 * b.big * (1 - 0.5 * high)); shadow.material.opacity = 0.55 * (1 - high);
}
const mouth = b => { b.root.updateMatrixWorld(true); return b.head.localToWorld(c.mouth.set(0, b.mouthY, b.mouthZ)); };

function springs(b, dt) {
  const stiff = b.type.stiff ?? 1;
  for (let left = Math.min(dt, 0.1); left > 0.0001; left -= 0.012) {
    const h = Math.min(left, 0.012), q = p.snap * stiff, r = Math.sqrt(q);
    for (const n in SPRING) { const [k, d] = SPRING[n], want = p[n], now = b.now[n], v = b.vel[n]; for (let i = 0; i < 4; i++) { v[i] += ((want[i] - now[i]) * k * q - v[i] * d * r) * h; now[i] += v[i] * h; } }
    b.sv += ((p.squash - b.squash) * 260 * stiff - b.sv * 13 * Math.sqrt(stiff)) * h; b.squash += b.sv * h;
  }
  b.squash = clamp(b.squash, -0.45, 0.62);
}
/* Skriver hållningen till modellen */
function wearPose(b, dt) {
  const n = b.now, calm = calmMotion.matches, fast = damp(18, dt), sq = b.squash, s = b.big; b.root.visible = p.show; if (!p.show) return;
  b.root.rotation.set(p.flip, p.turn, p.roll); const mid = 3.2 * s; b.root.position.set(0, mid, 0).applyQuaternion(b.root.quaternion).negate().add(at); b.root.position.y += mid;   // slår runt kring magen, inte kring fötterna
  b.root.scale.set(s * (1 + sq * 0.5), s * (1 - sq), s * (1 + sq * 0.5));
  b.waist.rotation.set(n.waist[0], n.waist[1], n.waist[2]); b.head.rotation.set(n.head[0], n.head[1], n.head[2]); b.body.scale.set(1 + p.puff * 0.13, 1 + p.puff * 0.03, 1 + p.puff * 0.24);
  for (const [k, side] of [['L', -1], ['R', 1]]) { const [f, out, bend, inn] = n[k], l = n['leg' + k]; b[k][0].rotation.set(-f, 0, side * out); b[k][1].rotation.set(-Math.max(0, bend), 0, -side * inn); b['leg' + k].rotation.set(-l[0], 0, side * l[1]); }
  if (b.loose) { const l = n.loose; b.loose.position.set(b.looseAt[0], b.looseAt[1] + l[0], b.looseAt[2] + l[1]); b.loose.rotation.z = l[2]; b.loose.scale.setScalar(1 + l[3]); }
  // Ansiktet: blicken följer spelaren, och bossen blinkar ibland
  if ((b.blink -= dt) < -0.13) b.blink = 1.6 + Math.random() * 3.4; const lid = p.lid * (b.blink < 0 ? 0.1 : 1); b.lid += (lid - b.lid) * damp(32, dt); b.eyes.scale.y = Math.max(0.06, b.lid); b.eyes.visible = !p.dizzy; b.spin.visible = p.dizzy;
  b.look[0] += (clamp(c.gaze - n.head[1] * 0.8, -1, 1) - b.look[0]) * damp(9, dt); b.look[1] += (clamp(-0.45 + n.head[0] + n.waist[0], -1, 0.7) - b.look[1]) * damp(9, dt); b.iris.position.set(b.look[0] * 0.09, b.look[1] * 0.08, 0);
  b.brow += (p.brow - b.brow) * fast; b.brows.forEach((m, i) => { const e = i ? 1 : -1; m.visible = !p.dizzy || !!b.jaw; m.rotation.z = -e * 0.42 * Math.min(0.4, b.brow); m.position.y = b.browY + 0.1 * b.brow; });
  b.gap += (p.gap - b.gap) * damp(24, dt); if (b.jaw) b.jaw.rotation.x = 0.08 + 0.62 * b.gap; else { const show = !p.dizzy; b.open.visible = show && b.gap > 0.1; b.shut.visible = show && b.gap <= 0.1; b.open.scale.set(0.75 + 0.3 * b.gap, Math.max(0.1, b.gap), 1); }
  b.lit = Math.max(0, b.lit - dt * 4.2); const w = calm ? 0 : b.lit * b.lit; b.skin.emissive.setRGB(0.42 * w, 0.14 * w, 0.1 * w);
}
function drawStars(b) { b.stars.forEach((s, i) => { const a = c.time * 3.4 + i * Math.PI / 2; s.visible = p.dizzy; s.position.set(Math.cos(a) * 1.8, 7.3 + 0.18 * Math.sin(a * 2), Math.sin(a) * 1.8 + 0.3); s.rotation.y = -a; }); }

/* ---------- Det som är lika för alla ---------- */
const sin = Math.sin, set = (a, x, y = 0, zz = 0, w = 0) => { a[0] = x; a[1] = y; a[2] = zz; a[3] = w; };
/* Yr: vinglar baklänges med snurrögon och armarna hängande */
function daze(q, k, T) {
  const t = k.time, a = t * 6.4; q.dizzy = true; q.x = 0.7 * sin(t * 1.4); q.snap = 0.7; q.brow = 0.6;
  set(q.waist, 0.12 + 0.1 * sin(t * 2.1), 0.2 * sin(t * 1.7), 0.17 * sin(t * 2.6)); set(q.head, 0.12 + 0.14 * sin(t * 3), 0.3 * sin(t * 2.2), 0.24 * sin(t * 2.6 + 0.8));
  set(q.L, 0.3 * sin(t * 3), 0.4 + 0.2 * sin(t * 2.6), 0.4, 0); set(q.R, -0.3 * sin(t * 3), 0.4 - 0.2 * sin(t * 2.6), 0.4, 0); set(q.legL, 0.42 * sin(a), 0.14 + 0.1 * sin(t * 2.6)); set(q.legR, -0.42 * sin(a), 0.14 - 0.1 * sin(t * 2.6)); T.daze?.(q, k);
}
/* Finalen: bossen vaknar till, ser den stora bollen växa och blir rädd */
function fear(q, k, T) {
  const ball = k.f.step === 'ladda', t = k.time, shiver = sin(t * 34) * 0.03; if (k.f.step === 'flyger') { set(q.waist, -0.2); q.gap = 1; q.brow = 1; q.lid = 1.15; for (const n of ['L', 'R']) set(q[n], 1.5, 0.5, 1.1, 0.4); T.fear?.(q, k); return; }
  const c1 = k.f.charge; q.dizzy = ball && c1 < 0.18; q.gap = 0.3 + 0.5 * c1; q.brow = 1; q.lid = 1.2; q.x = shiver * 2; q.z = -0.6 * c1; q.snap = 1.2;
  set(q.waist, -0.1 - 0.12 * c1, 0, shiver); set(q.head, -0.16 * c1, 0.1 * sin(t * 2), shiver * 2); for (const [n, s] of [['L', -1], ['R', 1]]) { set(q[n], 0.7 + 0.8 * c1, 0.5, 1.5, 0.5); set(q['leg' + n], 0.3 * sin(t * 9 + s), 0.12 - 0.06 * c1); } T.fear?.(q, k);
}
/* Bossen ger upp och springer sin väg */
function leave(q, k, T) {
  const t = k.t, a = t * 15; T.run(q, k); q.turn = smooth(0.1, 0.5, t) * Math.PI; q.y = 0.3 * Math.abs(sin(a)); q.gap = 0.5; set(q.legL, 0.9 * sin(a), 0); set(q.legR, -0.9 * sin(a), 0); set(q.L, -0.9 * sin(a), 0.3, 1.3, 0.2); set(q.R, 0.9 * sin(a), 0.3, 1.3, 0.2); if (k.hit(0.1)) T.voice.skratt();
}

/* ---------- Finalen: den stora bollen ovanför figuren ---------- */
export function drawFinal(dt, g) {
  const f = g.boss; if (!f || f.state !== 'final' || !shown) return; const t = f.time, load = 0.24 + 1.12 * smooth(0, 1, f.charge), swell = 1 + 0.035 * Math.sin(t * 13) * f.charge;
  if (f.step === 'flyger') {
    const k = Math.min(1, f.s / CONFIG.boss.flight), e = k * k * (3 - 2 * k) * 0.35 + k * 0.65; c.ball(mix(player.x, at.x, e), mix(2.2 + load, at.y + 3.6 * shown.big, e) + 7 * e * (1 - e), mix(0, at.z + 2.4, e), load, -t * 11);
    if (Math.random() < dt * 60) spray({ x: big.position.x, y: big.position.y, z: big.position.z, n: 1, shape: ['blink', 'moln'], color: ['#ffd166', '#ffffff', ...env.dust], area: load * 0.6, speed: 0.8, size: [0.5, 0.1], life: 0.5, gravity: 0, spin: 3 }); return;
  }
  c.ball(player.x, 1.94 + player.y + load * swell * 0.96 + 0.03 * Math.sin(t * 5), -0.05, load * swell, -t * (1.2 + 3 * f.charge));
  // Bitar flyger in i bollen medan den växer
  if (f.step === 'ladda' && Math.random() < dt * (18 + 40 * f.charge)) { const a = Math.random() * Math.PI * 2, r = 2.6 + Math.random(), u = 2.1 + load; spray({ x: player.x + Math.cos(a) * r, y: u + Math.sin(a) * r * 0.8, z: 0.2, n: 1, shape: ['blink', 'prick'], color: ['#ffd166', '#ffffff', ...env.dust], area: 0.1, speed: 0, dir: [-Math.cos(a) * r * 2.3, -Math.sin(a) * r * 1.85, 0], size: [0.3, 0.12], life: 0.42, gravity: 0 }); }
}
/* Fullträffen */
export function finalHit() { if (!shown) return; const y = at.y + 3.4 * shown.big; hurt(shown, 0, 2.4); shown.lit = 1.1; for (let i = 0; i < 3; i++) burst(at.x, y - 1 + i, at.z + 2.2, 34, ['#ffd166', '#ffffff', '#ff8791', '#8fd0ff', ...env.dust], 13); }
