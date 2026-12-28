/* Klossbygget: klossar flyger in från alla håll och bygger ihop en jätterobot som vinkar, eller en raket som lyfter.
   Bygget står på marken vid sidan av vägen, så det växer när man kommer närmare. */
import { air, ball, box, build, chunks, cyl, Group, groundAt, matte, Mesh, THREE } from '../world.js';
import { limb, rbox } from '../former.js';
import { many, put } from '../grafik/mangd.js';
import { spray } from '../grafik/partiklar.js';
import { sound } from '../sound.js';
import { clamp, damp, smooth } from '../util.js';

const O = [0, 0, 0], I = [1, 1, 1], P = Math.PI, U = 1.08, X = 12.2, AT = 38, N = 112, R = Math.random, RED = '#ea4030', YELLOW = '#ffcb2a', BLUE = '#2f80e6', WHITE = '#f7f8fc', DARK = '#3b4553', CYAN = '#6fe6ff';
/* Rutblock: mitten (x, z) och lägsta raden y, sedan bredd, höjd, djup, färg och vilken arm det hör till */
const MODELS = {
  robot: [[-1.5, 0, 0.5, 2, 1, 3, DARK], [1.5, 0, 0.5, 2, 1, 3, DARK], [-1.5, 1, 0, 2, 2, 2, BLUE], [1.5, 1, 0, 2, 2, 2, BLUE], [0, 3, 0, 5, 1, 2, RED], [0, 4, 0, 5, 3, 2, WHITE], [0, 7, 0, 3, 3, 3, YELLOW], [0, 10, 0, 1, 1, 1, RED], ...[-1, 1].flatMap(s => [[s * 3, 3, 0, 1, 4, 1, YELLOW, s], [s * 3, 2, 0, 1, 1, 1, DARK, s]])],
  raket: [[0, 0, 0, 3, 1, 3, DARK], [0, 1, 0, 3, 1, 3, WHITE], [0, 2, 0, 3, 1, 3, RED], [0, 3, 0, 3, 3, 3, WHITE], [0, 6, 0, 3, 1, 3, BLUE], [0, 7, 0, 3, 1, 3, RED], [0, 8, 0, 3, 1, 1, RED], [0, 8, -1, 1, 1, 1, RED], [0, 8, 1, 1, 1, 1, RED], [0, 9, 0, 1, 1, 1, RED], ...[[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([a, b]) => [[a * 2, 0, b * 2, 1, 3, 1, BLUE], [a * 3, 0, b * 3, 1, 1, 1, BLUE]])],
};
const cubes = boxes => { const top = Math.max(...boxes.map(b => b[1] + b[4])); return boxes.flatMap(([x, y, z, w, h, d, color, arm = 0]) => Array.from({ length: w * h * d }, (_, i) => { const a = i % w, b = Math.floor(i / w) % h, c = Math.floor(i / w / h); return { x: x - (w - 1) / 2 + a, y: y + b + 0.5, z: z - (d - 1) / 2 + c, color, arm }; })).map(q => ({ ...q, at: q.y / top * 0.74 + R() * 0.1, from: [(R() - 0.5) * 26, 6 + R() * 14, (R() - 0.5) * 18], turn: [R() * 6, R() * 6] })); };

export const klossbygge = { time: 30, make() {
  const root = new Group(), hold = new Group(); root.add(hold); const block = many(build([[rbox(1, 1, 1, 0.07), '#ffffff'], [cyl, '#ffffff', [0, 0.55, 0], O, [0.3, 0.14, 0.3]]], 'form', 0.4), N, { colour: true }); hold.add(block);
  const part = (color, p, s, glow) => [box, color, p, O, s, glow], face = new Mesh(build([...[-1, 1].flatMap(s => [[rbox(0.86, 0.98, 0.14, 0.06), '#ffffff', [s * 0.72, 8.75, 1.52], O, I, 1.15], part('#16202c', [s * 0.72 + 0.08, 8.68, 1.62], [0.4, 0.52, 0.08]), part('#ffffff', [s * 0.72 + 0.18, 8.84, 1.67], [0.14, 0.16, 0.04], 1.3), part('#ff9a7a', [s * 1.2, 7.95, 1.52], [0.34, 0.24, 0.08], 1.1)]), [limb([[-0.7, 7.75, 1.56], [-0.35, 7.5, 1.6], [0.35, 7.5, 1.6], [0.7, 7.75, 1.56]], 0.09, 6), '#16202c'],
    [rbox(3.2, 1.9, 0.12, 0.05), '#223044', [0, 5.45, 1.05]], ...['#5cf08a', YELLOW, RED].map((k, i) => [ball, k, [-0.85 + i * 0.85, 5.95, 1.14], O, [0.24, 0.24, 0.1], 1.7]), ...Array.from({ length: 9 }, (_, i) => part(CYAN, [-1.2 + i * 0.3, 4.98, 1.14], [0.2, 0.18 + 0.42 * Math.abs(Math.sin(i * 1.3)), 0.06], 1.7))], 'ingen', 0.4), matte);
  const pane = new Mesh(build([[new THREE.TorusGeometry(0.82, 0.2, 8, 24), YELLOW, [0, 4.6, 1.56]], [ball, CYAN, [0, 4.6, 1.5], O, [0.76, 0.76, 0.16], 1.45], [ball, '#ffffff', [-0.28, 4.86, 1.66], O, [0.18, 0.12, 0.04], 1.6]], 'ingen', 0.7), matte); hold.add(face, pane); hold.scale.setScalar(U);
  let list = [], spot = null, side = 1, far = 80, what = '', order = ['robot', 'raket'], done = 0, laid = 0, tick = 0, puff = 0, fired = false; const swing = [0, 0];
  return { root, start() {
    // Den lediga sidan i sektionen som är på väg in, mitt emot slottet, dinosaurien eller vulkanen, och framför portalen så att inget skymmer
    spot = chunks.find(c => c.position.z + AT > -102 && c.position.z + AT <= -62) ?? chunks[0]; side = chunks.indexOf(spot) % 2 ? -1 : 1; far = -spot.position.z - AT;
    order.reverse(); what = order[0]; list = cubes(MODELS[what]); list.forEach((q, i) => block.setColorAt(i, new THREE.Color(q.color).multiplyScalar(0.95 + R() * 0.1))); block.instanceColor.needsUpdate = true; done = laid = tick = 0; fired = false; swing.fill(0); face.visible = pane.visible = false;
  }, stop() { air.path.value.set(0, 0, 0, 0); }, play(t, dt, { loud, player }) {
    const z = spot.position.z + AT, k = clamp((far + z) / (far - 31), 0, 1), x = X * side; if (z > 9) return true;
    if (k >= 1) { if (!done && loud) sound.built(); done += dt; }
    const robot = what === 'robot', hop = robot ? Math.max(0, Math.sin(clamp(done / 0.55, 0, 1) * P)) : 0, burn = robot ? 0 : Math.max(0, done - 0.55), up = 7.5 * burn ** 2 + hop * 1.3, squash = robot ? 0.12 * Math.sin(clamp((done - 0.55) / 0.3, 0, 1) * P) : 0;
    root.position.set(x + (burn > 0 && burn < 0.5 ? 0.06 * Math.sin(t * 60) : 0), groundAt(x, z) - 0.1 + up, z); root.rotation.set(0, Math.atan2(player.x - x, 5 - z) * (robot ? 0.9 : 0.35), robot ? 0.045 * Math.sin(t * 3.6) * smooth(0.5, 1, done) : 0); hold.scale.set(U * (1 + squash * 0.5), U * (1 - squash), U * (1 + squash * 0.5));
    // Roboten vinkar med armen som är närmast vägen, och till slut med båda
    [-1, 1].forEach((a, i) => { const wave = robot && done > 0.5 ? (a === -side || z > -17 ? 2.55 + 0.36 * Math.sin(t * 8 + i) : 0.12 * Math.sin(t * 3.6)) : 0; swing[i] += (wave - swing[i]) * damp(9, dt); });
    let n = 0; list.forEach((q, i) => {
      const u = clamp((k - q.at) / 0.16, 0, 1), left = (1 - u) ** 2, back = 1 + 0.16 * Math.sin(u * P) * u; let { x: bx, y: by } = q; if (u >= 1) n++;
      if (q.arm) { const a = q.arm * swing[q.arm < 0 ? 0 : 1], px = q.arm * 2.9, py = 6.5, dx = bx - px, dy = by - py; bx = px + dx * Math.cos(a) - dy * Math.sin(a); by = py + dx * Math.sin(a) + dy * Math.cos(a); put(block, i, bx + q.from[0] * left, by + q.from[1] * left, q.z + q.from[2] * left, { rx: q.turn[0] * left, rz: q.turn[1] * left + (u >= 1 ? a : 0), s: u > 0 ? back * Math.min(1, u * 3) : 0.001 }); }
      else put(block, i, bx + q.from[0] * left, by + q.from[1] * left, q.z + q.from[2] * left, { rx: q.turn[0] * left, rz: q.turn[1] * left, s: u > 0 ? back * Math.min(1, u * 3) : 0.001 });
    }); block.count = list.length; block.instanceMatrix.needsUpdate = true;
    if (loud && n > laid && (tick -= dt) <= 0) { sound.block(n / list.length); tick = 0.07; } laid = n; tick = Math.min(tick, 0.07);
    face.visible = robot && k > 0.94; pane.visible = !robot && k > 0.7; if (face.visible) face.scale.setScalar(1); if (robot && done > 0) face.scale.y = done % 2.6 > 2.45 ? 0.985 : 1;
    if (burn > 0) { if (!fired) { fired = true; if (loud) sound.launch(); } if (dt && (puff -= dt) < 0) { puff = 0.03; const y = root.position.y + 0.2; spray({ x, y, z, n: 3, shape: 'prick', color: ['#fff2b0', '#ffb02e', '#ff6a2a'], area: 0.6, speed: 0.8, up: -7, size: [1.1, 0.3], life: 0.45, gravity: 0, glow: true }); spray({ x, y: Math.max(0.5, y - 1.5), z, n: 2, shape: 'moln', color: ['#ffffff', '#e4e8f2', '#d3d9e6'], area: 0.9, speed: up < 4 ? [2, 5] : 0.6, up: 0.4, flat: up < 4, size: [1.1, 3], life: 2.2, gravity: 0, drag: 1.2, alpha: 0.9 }); } }
    air.path.value.set(x - 5.4, x + 5.4, z - 12, z + 13);
  } };
} };
