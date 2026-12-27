/* Bossen på skärmen: hur den kommer, kastar, blir yr och ger upp. Reglerna finns i Fight i rules.js. */
import { CONFIG } from './config.js';
import { clamp, damp, mix, smooth, calmMotion } from './util.js';
import { env, Mesh, Group, scene, build, makeMatte, matte, burst, V3 } from './world.js';
import { BOSSES, JOINTS } from './bossar.js';
import { starShape, pickGeo, ballGeo } from './krafter.js';
import { ring } from './effekter.js';
import { sound } from './sound.js';

const made = {}, SIZE = 1.15;
/* En boss byggs första gången miljöns boss behövs */
function make(name) {
  const parts = BOSSES[name](), skin = makeMatte(), root = new Group(), hips = new Group(), mesh = (key, shade) => { const m = new Mesh(build(parts[key], shade), skin); m.castShadow = true; return m; };
  const joint = (key, at, child) => { const g = new Group(); g.position.set(...at); g.add(child); hips.add(g); return g; };
  const [ax, ay, az] = JOINTS.arm, [lx, ly, lz] = JOINTS.leg, arm = mesh('arm', 'form'), leg = mesh('leg', 'form'), other = m => { const c = m.clone(); c.scale.x = -1; return c; };
  const eyes = mesh('eyes', 'ingen'), dizzy = mesh('dizzy', 'ingen'), head = mesh('head', 'form'); head.add(eyes, dizzy); hips.add(mesh('body', 'mark'));
  const b = { root, hips, skin, eyes, dizzy, head: joint('head', JOINTS.head, head), arms: [joint('arm', [-ax, ay, az], other(arm)), joint('arm', [ax, ay, az], arm)], legs: [joint('leg', [-lx, ly, lz], other(leg)), joint('leg', [lx, ly, lz], leg)] };
  b.stars = Array.from({ length: 4 }, () => { const s = new Mesh(pickGeo(name), starShape[1]); s.scale.setScalar(0.34); root.add(s); return s; });
  root.add(hips); root.scale.setScalar(SIZE); root.visible = false; scene.add(root); return b;
}
const bossFor = name => (made[name] ??= make(name));

/* Avståndet där hindren kastas ifrån: ungefär två sekunder framför spelaren */
export const bossDistance = speed => clamp(speed * CONFIG.boss.ahead, 16, 32);
const at = V3(0, 0, -30), hand = V3();
export const bossAt = () => hand.set(at.x, at.y + 3.6, at.z);

/* Det som spelaren kastar tillbaka */
const shots = Array.from({ length: 10 }, () => ({ mesh: null, t: 9 })); let next = 0, wobble = 0;
export function throwAtBoss(x, y) {
  const s = shots[next = (next + 1) % shots.length]; if (!s.mesh) { s.mesh = new Mesh(ballGeo(env.name), matte); s.mesh.castShadow = true; scene.add(s.mesh); }
  s.mesh.geometry = ballGeo(env.name); s.t = 0; s.from = [x + (next % 2 ? 0.5 : -0.5), y + 1.5, -0.3]; s.goal = (Math.random() - 0.5) * 1.6; s.high = 2.6 + Math.random() * 2.6;
}
function moveShots(dt) {
  for (const s of shots) {
    if (!s.mesh) continue; s.mesh.visible = s.t < 1; if (s.t >= 1) continue;
    s.t += dt / 0.42; const t = Math.min(1, s.t);
    s.mesh.position.set(mix(s.from[0], at.x + s.goal, t), mix(s.from[1], at.y + s.high * SIZE, t) + 5 * t * (1 - t), mix(s.from[2], at.z + 1.6, t)); s.mesh.rotation.x -= dt * 14; s.mesh.scale.setScalar(0.3 + 0.08 * t);
    if (s.t >= 1) { wobble = 1; burst(at.x + s.goal, at.y + s.high * SIZE, at.z + 1.8, 14, [...env.dust, '#ffd166'], 7); sound.hurt(); }
  }
}

let shown = null, z = -30, landed = false;
const turn = (g, x, y, zz, k) => { g.rotation.x += (x - g.rotation.x) * k; g.rotation.y += (y - g.rotation.y) * k; g.rotation.z += (zz - g.rotation.z) * k; };
export function drawBoss(dt, game) {
  const f = game.boss, calm = calmMotion.matches; moveShots(dt);
  if (!f) { if (shown) { shown.root.visible = false; shown = null; } return; }
  const b = bossFor(env.name), t = f.t, time = f.time, D = bossDistance(game.speed);
  if (shown !== b) { if (shown) shown.root.visible = false; shown = b; b.root.visible = true; z = -D; landed = false; wobble = 0; }
  const want = f.state === 'trott' ? -CONFIG.boss.near : f.state === 'ut' && !f.won ? -D - t * t * 22 : f.state === 'ut' ? -CONFIG.boss.near : -D;
  z += (want - z) * damp(f.state === 'ut' && !f.won ? 9 : 2.6, dt); wobble = Math.max(0, wobble - dt * 4.5);
  const drop = f.state === 'in' ? Math.max(0, 1 - t / 0.75) ** 2 * 16 : 0;                       // hoppar ned från himlen
  if (f.state === 'in' && t > 0.72 && !landed) { landed = true; game.shake = 0.9; burst(0, 0.3, z, 50, env.dust, 13); ring(0, env.dust, 20, 6); sound.land(1); }
  const run = time * 9, busy = f.state === 'kast', sway = busy || f.state === 'in' ? Math.sin(time * 1.3) * 1.5 : 0, gone = f.state === 'ut' && f.won ? smooth(1.1, 1.9, t) : 0;
  at.set(at.x + (sway - at.x) * damp(4, dt), drop + (busy ? Math.abs(Math.sin(run)) * 0.16 : 0), z);
  b.root.position.copy(at); b.root.rotation.y = f.state === 'ut' ? (f.won ? (calm ? 0 : smooth(0, 1.6, t) * P2 * 2) : smooth(0, 0.35, t) * Math.PI) : 0;
  const squash = landed && f.state === 'in' ? 0.22 * Math.max(0, 1 - (t - 0.72) * 4) : wobble * 0.07; b.root.scale.set(SIZE * (1 + squash) * (1 - gone), SIZE * (1 - squash) * (1 - gone), SIZE * (1 + squash) * (1 - gone));
  b.skin.emissive.setRGB(0.34 * wobble * wobble, 0.1 * wobble * wobble, 0.08 * wobble * wobble);
  const daze = f.state === 'trott' || (f.state === 'ut' && f.won), since = game.time - f.threw, wind = busy && f.left > 0 && (-game.nextZ - D) / game.speed < 0.4, k = damp(12, dt);
  b.eyes.visible = !daze; b.dizzy.visible = daze;
  // Armarna: slår sig för bröstet, laddar, kastar, hänger när bossen är yr
  b.arms.forEach((a, i) => {
    const s = i ? 1 : -1;
    if (f.state === 'in' && t > 1) turn(a, -1.35 - 0.35 * Math.sin(t * 16 + i * Math.PI), 0, -s * 0.75, k); else if (f.state === 'in') turn(a, 0, 0, s * 2.4, k);
    else if (wind) turn(a, -2.7, 0, s * 0.25, k); else if (since < 0.3) turn(a, -1.1, 0, s * 0.1, damp(26, dt));
    else if (daze) turn(a, 0.1 * Math.sin(time * 3 + i), 0, s * (0.35 + wobble * 0.9), k); else turn(a, Math.sin(run + i * Math.PI) * 0.7, 0, s * 0.28, k);
  });
  b.legs.forEach((l, i) => turn(l, daze ? 0 : Math.sin(run + (i ? 0 : Math.PI)) * 0.6, 0, daze ? (i ? 0.16 : -0.16) : 0, k));
  turn(b.head, daze ? 0.12 * Math.sin(time * 3) - wobble * 0.3 : f.state === 'in' && t > 1 ? -0.25 : 0, daze ? 0.3 * Math.sin(time * 2.2) : -at.x * 0.05, daze ? 0.16 * Math.sin(time * 2.6) : 0, k);
  turn(b.hips, -wobble * 0.13, 0, daze ? 0.06 * Math.sin(time * 2.6) : busy ? 0.05 * Math.sin(run) : 0, k);
  b.stars.forEach((s, i) => { const a = time * 3.4 + i * Math.PI / 2; s.visible = daze; s.position.set(Math.cos(a) * 1.7, 7.3 + 0.15 * Math.sin(a * 2), Math.sin(a) * 1.7 + 0.3); s.rotation.y = -a; });
  if (gone > 0.02 && !f.popped) { f.popped = true; for (let i = 0; i < 4; i++) burst(at.x, 1.5 + i * 1.3, at.z, 38, ['#ffd166', '#ffffff', '#ff8791', '#8fd0ff', ...env.dust], 13); sound.smash(); }
}
const P2 = Math.PI * 2;
