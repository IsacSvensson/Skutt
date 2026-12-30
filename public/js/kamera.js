/* Regin: kameran i 3D-världen. Varje läge är en tagning som beskrivs från figuren: vinkel runt om, avstånd, höjd, blickpunkt och bildvinkel.
   Kameran glider alltid i en båge runt figuren mellan tagningarna, så den åker aldrig rakt igenom hen. */
import { clamp, damp, mix, calmMotion } from './util.js';
import { V3, camera, updateTheme, bild } from './world.js';
import { fit } from './grafik/ritare.js';
import { shot } from './grafik/tagning.js';
import { game, player } from './spel/lage.js';
import { ui } from './ui/skarm.js';
import { calibration } from './ui/kalibrering.js';
import { traning } from './traning/lage.js';

const SHOTS = {
  meny: shot(-2.34, 7.5, 1.9, undefined, { near: 2.6 }), klader: shot(-Math.PI, 4.3, 1.35, [0, 0.98, 0]), 
  // Butiken: figuren framifrån, vidare för åkdonen, och nära följeslagaren
  fram: shot(-Math.PI, 4.5, 1.35, [0, 1, 0]), dans: shot(-Math.PI, 4.9, 1.4, [0, 1.02, 0]), spar: shot(-Math.PI, 5.6, 2.3, [0, 0.7, 0]), akdon: shot(-Math.PI, 5.4, 1.5, [0, 0.95, 0]), brada: shot(-Math.PI, 4.8, 1.3, [0.2, 0.85, 0]), van: shot(-Math.PI, 3.9, 1.15, [0.8, 0.72, 0.2], { shift: 0.8 }),
  ovning: shot(0, 6.8, 2.9, [0, 1.4, 0]), slut: shot(-2.75, 5.4, 1.5, [0, 1.2, 0], { soft: 0.55 }),
  spel: shot(0, 6.4, 3.7, [0, 1.15, -7]), jatte: shot(0, 11.4, 5.2, [0, 3.5, -6], { soft: 0.4 }), bakat: shot(-2.985, 7.1, 2.5, [0, 2.2, 7], { soft: 0.36 }),
};
export const view = { ang: -2.34, rad: 7.5, h: 1.9, shift: 0, look: V3(0, 1.15, 0), fov: 0, roll: 0, near: 2.6, inside: 0, sx: 0, sy: 0, face: 1, speed: { ang: 0, rad: 0, h: 0, shift: 0, x: 0, y: 0, z: 0, fov: 0, roll: 0, near: 0, inside: 0 } };
/* Håller kameran innanför vägkanten när den svänger runt figuren, så att inga stolpar eller träd kommer i vägen */
const KERB = 4, within = x => x / (1 + (x / KERB) ** 4) ** 0.25;
let turn = -1, faced = false;      // vilken sida kameran svänger runt på när den ska visa figuren framifrån, och om den gör det nu

/* Kritiskt dämpad fjäder: mjuk start, mjukt stopp och aldrig förbi målet */
function ease(o, key, to, v, vk, soft, dt) {
  const w = 2 / soft, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), d = o[key] - to, t = (v[vk] + w * d) * dt; v[vk] = (v[vk] - w * t) * e; o[key] = to + (d + t) * e;
}
/* Så många bildpunkter som är fria ovanför panelen */
function roomAbove() { const p = document.querySelector('.panel:not([hidden])'), top = p ? p.getBoundingClientRect().top : 0; return Math.max(top, innerHeight * 0.18); }
/* Butikens panel är bred, så där hamnar figuren mitt i ytan som är kvar till höger */
const shopSide = w => clamp((document.getElementById('butikPanel').getBoundingClientRect().right / w) / 2, 0.19, 0.35);
let dip = 0, dipV = 0, landed = 0, clock = 0, rush = 0, rise = 0;
const noise = (t, k) => Math.sin(t * 31 + k * 7.1) * 0.6 + Math.sin(t * 47.3 + k * 3.7) * 0.4;

export function updateCamera(dt) {
  const { w, h } = fit(), aspect = w / h, narrow = w <= 560 || (w <= 760 && h > w), calm = calmMotion.matches, resume = ui.mode === 'kalibrering' && calibration.resume, pass = traning.view, playing = !!pass || ui.mode === 'spel' || ui.mode === 'paus' || resume, scene = playing && !pass ? game.scene : null;
  const name = playing ? (scene?.front ? 'bakat' : player.grow > 1.3 && !scene ? 'jatte' : 'spel') : ui.mode === 'kalibrering' && calibration.practice ? 'ovning' : ui.mode === 'ny' ? 'klader' : ui.mode === 'butik' ? (SHOTS[ui.vy] ? ui.vy : 'fram') : ui.mode === 'slut' ? 'slut' : 'meny', s = pass ?? scene?.view ?? SHOTS[name], v = view.speed; clock += dt;
  // Smal skärm: kameran backar så att alla filer får plats
  const far = playing ? clamp(1.15 / aspect, 1, 1.7) : (name === 'klader' || ui.mode === 'butik') && narrow ? 1.5 : 1, own = !!(pass ?? scene?.view), soft = calm ? 0.06 : s.soft;
  // Framifrån: runt på den sida där vägen är bred, eller vidare åt samma håll om kameran redan är på väg
  const front = Math.abs(s.ang) > 2 && (playing || name === 'slut'); if (front && !faced) turn = Math.abs(view.ang) > 0.3 ? Math.sign(view.ang) : player.x < -1 ? 1 : -1; faced = front;
  const ang = front ? Math.abs(s.ang) * turn : s.ang; view.ang -= 2 * Math.PI * Math.round((view.ang - ang) / (2 * Math.PI));      // aldrig längsta vägen runt
  ease(view, 'ang', ang + (name === 'slut' && !calm ? 0.35 * Math.sin(clock * 0.35) : 0), v, 'ang', soft * 1.15, dt); ease(view, 'rad', s.rad * mix(1, far, s.stay ?? 1), v, 'rad', soft, dt); ease(view, 'h', s.h * mix(1, far, 0.6), v, 'h', soft, dt);
  const follow = own ? s.follow ?? 0.32 : name === 'spel' || name === 'jatte' ? 0.34 : name === 'slut' ? 1 : 0; ease(view, 'shift', s.shift + player.x * follow, v, 'shift', 0.2, dt);
  const there = clamp(1.35 - Math.abs(view.ang - ang) / 1.2, 0, 1);      // blicken stannar på figuren tills kameran nästan är framme
  ease(view.look, 'x', mix(player.x, s.look.x + player.x * Math.min(1, follow * 1.35), there), v, 'x', 0.17, dt); ease(view.look, 'y', s.look.y, v, 'y', soft, dt); ease(view.look, 'z', s.look.z * there, v, 'z', soft, dt);
  view.face += ((playing && Math.abs(view.ang) < 1.7 || name === 'ovning' ? 0 : 1) - view.face) * damp(3, dt); if (view.face < 0.002) view.face = 0; updateTheme(0, view.face);   // i menyn lyser solen på ansiktet, i spelet på ryggen
  // Skjuter bilden åt sidan så att panelen inte täcker figuren. På en stående telefon hamnar hen mitt i ytan ovanför panelen.
  const k = damp(3.4, dt); view.sx += ((playing && !(pass && ui.mode !== 'pass') || narrow ? 0 : ui.mode === 'butik' ? shopSide(w) : 0.19) - view.sx) * k; view.sy += ((playing && !(pass && ui.mode !== 'pass') || !narrow ? 0 : 0.5 - roomAbove() / h / 2) - view.sy) * k;

  // Kroppen känns i kameran: den sjunker i landningen, lutar i filbytet och skakar mjukt av en smäll
  if (player.land > landed) dipV -= player.big || player.grow > 2 ? 2.4 : 1.35; landed = player.land;
  for (let left = Math.min(dt, 0.1); left > 0.0001; left -= 0.016) { const q = Math.min(left, 0.016); dipV += (-dip * 210 - dipV * 17) * q; dip += dipV * q; }
  game.punch = Math.max(0, game.punch - dt * 2.4); const a = calm ? 0 : game.shake ** 2, live = calm || !playing || pass ? 0 : 1;
  ease(view, 'roll', s.roll - live * clamp(player.vx * 0.0045, -0.05, 0.05), v, 'roll', 0.14, dt);
  ease(view, 'fov', s.fov + live * (clamp((game.speed - 12) * 0.32, 0, 4.5) + Math.min(9, game.ride?.boost ?? 0) + game.punch * 6), v, 'fov', 0.16, dt);

  ease(view, 'inside', front || playing && !own ? 1 : 0, v, 'inside', 0.2, dt);
  const out = Math.sin(view.ang) * view.rad, px = view.shift + mix(out, within(out), view.inside), pz = Math.cos(view.ang) * view.rad, lift = player.fly;
  rise += (player.y * (own ? s.lift ?? 0 : name === 'jatte' ? 0.4 : 0.07) - rise) * (calm ? 1 : damp(own ? 7 : 40, dt));
  camera.position.set(px + noise(clock, 1) * a * 0.2, view.h + lift * 2.2 + rise + live * dip + noise(clock, 2) * a * 0.2, pz + noise(clock, 3) * a * 0.12);   // följer med upp när figuren flyger
  camera.up.set(Math.sin(view.roll + noise(clock, 4) * a * 0.02), Math.cos(view.roll), 0); camera.lookAt(view.look.x, view.look.y + lift * 1.6 + (own ? rise : 0) + live * dip * 0.5, view.look.z);
  ease(view, 'near', s.near, v, 'near', soft, dt); camera.near = Math.max(0.1, view.near); camera.aspect = aspect; camera.fov = (aspect < 1 ? 66 : 55) + view.fov; camera.setViewOffset(w, h, -view.sx * w, view.sy * h, w, h);   // uppdaterar även projektionen

  // Farten syns i bildens kanter
  rush += ((live ? Math.max(scene?.rush ?? 0, clamp((game.speed - 17) / 17, 0, 0.85)) + game.punch * 0.45 : 0) - rush) * damp(5, dt); bild.look.speed.value = rush < 0.02 ? 0 : rush;
}
/* En ny runda: kameran börjar framför figuren och svänger runt bakom ryggen */
export function sweepIn() { if (calmMotion.matches) return; Object.assign(view, { ang: -2.5, rad: 4.6, h: 1.25, shift: player.x, near: 0.1, inside: 1 }); view.look.set(player.x, 1.1, 0); for (const k in view.speed) view.speed[k] = 0; }
