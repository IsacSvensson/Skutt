/* Så står man på en skateboard. Åkaren står i sidled med fötterna tvärs över brädan, knäna böjda och blicken framåt.
   way = 1 är regular (vänster fot fram, magen åt höger) och −1 är goofy (höger fot fram, magen åt vänster).
   Filen räknar bara ut var höften och fötterna ska vara. Benen böjs sedan dit i avatar.js, så att skorna alltid står på brädan.
   Platserna är meter i brädans egen riktning: x åt höger, y uppåt från däcket, z bakåt (nosen pekar mot −z). */
import { clamp, mix, smooth } from '../util.js';

const PI = Math.PI, side = PI / 2;
/* Fötterna längs brädan: strax bakom de främre skruvarna, och över de bakre eller ute på tailen */
export const FEET = { front: -0.27, back: 0.33, tail: 0.44 };
/* Den bakre fotens väg i en spark. f = 0 till 1: ned bredvid den främre foten, bakåt längs marken och i en båge tillbaka. Svarar med [z, höjd över marken, hälens lyft]. */
export function kick(f) {
  if (f < 0.12) return [mix(0.1, -0.2, f / 0.12), 0.09 * (1 - f / 0.12), 0];
  if (f < 0.52) { const k = (f - 0.12) / 0.4; return [mix(-0.2, 0.3, k), 0, smooth(0.3, 0.8, k)]; }
  const k = (f - 0.52) / 0.48, e = smooth(0, 1, k); return [mix(0.3, 0.1, e), 0.09 * k + 0.17 * Math.sin(PI * k), 1 - smooth(0, 0.6, k)];
}
const foot = () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 });
export const footing = () => ({ yaw: 0, hip: { x: 0, y: 0.5, z: 0 }, front: foot(), back: foot() });

/* o = det som fylls i. s = { way, ground (däckets höjd över marken), push och kick (sparken), air (hur hopkrupen i luften), duck, manual, lift (främre foten lyft), slide (på räcket), grab }, alla 0 till 1. */
export function stand(o, s) {
  const { way, push = 0, duck = 0, air = 0, manual = 0, lift = 0, slide = 0, grab = 0 } = s, f = o.front, b = o.back, low = Math.max(duck, grab);
  // I sidled. När man sparkar vrider sig kroppen framåt och främre foten pekar mot nosen.
  o.yaw = -way * side * (1 - 0.8 * push);
  o.hip.x = way * (-0.03 - 0.05 * low) * (1 - push); o.hip.z = mix(mix(0.03, 0.14, manual), -0.1, push); o.hip.y = mix(mix(mix(0.5, 0.45, manual), 0.44, slide), 0.27, Math.max(low, air * 0.75)); o.hip.y = mix(o.hip.y, Math.min(o.hip.y, 0.31), push);
  Object.assign(f, { x: 0, y: 0.3 * lift, z: mix(mix(FEET.front, -0.3, slide), FEET.front + 0.03, push) + 0.05 * lift, yaw: -way * mix(1.12, 0.12, push), pitch: 0.25 * lift });
  Object.assign(b, { x: 0, y: 0, z: mix(mix(FEET.back, FEET.tail, Math.max(manual, air)), 0.3, slide), yaw: -way * 1.5, pitch: 0 });
  if (push > 0) { const [z, y, heel] = kick(s.kick ?? 0), over = Math.sin(PI * clamp(push, 0, 1)) * 0.06; b.x = mix(0, way * 0.27, push); b.y = mix(0, y - (s.ground ?? 0.215), push) + over; b.z = mix(b.z, z, push); b.yaw = mix(b.yaw, -way * 0.1, push); b.pitch = -0.75 * heel * push; }
  return o;
}

/* Böjer ett ben så att det når från höften till ankeln. a och b är lårets och vadens längd, ut = håll som knät pekar åt. Skriver riktningarna i thigh och shin. */
export function bend(thigh, shin, hip, ankle, out, a, b) {
  let dx = ankle.x - hip.x, dy = ankle.y - hip.y, dz = ankle.z - hip.z; const far = Math.hypot(dx, dy, dz) || 1e-6, d = clamp(far, Math.abs(a - b) + 0.05, (a + b) * 0.997); dx /= far; dy /= far; dz /= far;
  const along = (a * a - b * b + d * d) / (2 * d), high = Math.sqrt(Math.max(0, a * a - along * along)), dot = out.x * dx + out.y * dy + out.z * dz; let px = out.x - dot * dx, py = out.y - dot * dy, pz = out.z - dot * dz; const n = Math.hypot(px, py, pz) || 1; px /= n; py /= n; pz /= n;
  thigh.x = (dx * along + px * high) / a; thigh.y = (dy * along + py * high) / a; thigh.z = (dz * along + pz * high) / a;
  shin.x = (dx * d - thigh.x * a) / b; shin.y = (dy * d - thigh.y * a) / b; shin.z = (dz * d - thigh.z * a) / b; return d < far - 1e-3;
}
