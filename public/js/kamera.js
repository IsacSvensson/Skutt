/* Regin: kameran i 3D-världen. Varje läge har en plats och en blickpunkt, och kameran glider mjukt mellan dem. */
import { clamp, damp, mix, smooth, calmMotion } from './util.js';
import { V3, camera, updateTheme } from './world.js';
import { fit } from './grafik/ritare.js';
import { game, player } from './spel/lage.js';
import { ui } from './ui/skarm.js';
import { calibration } from './ui/kalibrering.js';

export const view = { pos: V3(-5.4, 1.9, -5.2), look: V3(0, 1.15, 0), sx: 0, sy: 0, face: 1 };
const aim = V3(); let fovExtra = 0, turn = 0;
export function updateCamera(dt) {
  const { w, h } = fit(), narrow = w <= 760, playing = ui.mode === 'spel' || ui.mode === 'paus' || (ui.mode === 'kalibrering' && calibration.resume), demo = ui.mode === 'kalibrering' && !!calibration.practice, dresser = ui.mode === 'ny';
  // I jakten svänger kameran runt figuren och visar vad som kommer bakifrån
  turn = clamp(turn + (playing && game.scene?.front ? 1 : -1) * dt / (calmMotion.matches ? 0.01 : 1.1), 0, 1); const swing = smooth(0, 1, turn), side = Math.PI * swing;
  view.face += (((playing && swing < 0.5) || demo ? 0 : 1) - view.face) * damp(3, dt); if (view.face < 0.002) view.face = 0; updateTheme(0, view.face);   // i menyn lyser solen på ansiktet, i spelet på ryggen
  const aspect = w / h, k = damp(mix(3.2, 14, Math.min(1, turn * 4)), dt), far = clamp(1.15 / aspect, 1, 1.7);   // i stående format backar kameran så att alla filer får plats
  view.pos.lerp(playing ? aim.set(player.x * 0.32 * (1 - swing) - Math.sin(side) * 5 - 1.1 * swing, mix(3.7 * mix(1, far, 0.6), 2.5 * mix(1, far, 0.3), swing), Math.cos(side) * mix(6.4, 7, swing) * far) : demo ? aim.set(0, 2.9, 6.8) : dresser ? aim.set(0, 1.35, narrow ? -6.4 : -4.3) : aim.set(-5.4, 1.9, -5.2), k);
  view.look.lerp(playing ? aim.set(player.x * 0.32 * (1 - swing), mix(1.15, 2.2, swing), -7 * Math.cos(side)) : demo ? aim.set(0, 1.4, 0) : dresser ? aim.set(0, 0.98, 0) : aim.set(0, 1.15, 0), k);
  // Skjuter bilden åt sidan så att panelen inte täcker figuren
  view.sx += ((playing || narrow ? 0 : 0.19) - view.sx) * k; view.sy += ((playing || !narrow ? 0 : 0.27) - view.sy) * k;
  camera.position.copy(view.pos); camera.position.y += player.fly * 2.2 - (calmMotion.matches ? 0 : 0.14 * player.land);   // följer med upp när figuren flyger
  if (game.shake > 0 && !calmMotion.matches) { const a = game.shake ** 2 * 0.22; camera.position.x += (Math.random() - 0.5) * a * 2; camera.position.y += (Math.random() - 0.5) * a * 2; }
  camera.lookAt(view.look.x, view.look.y + player.fly * 1.6, view.look.z); camera.aspect = aspect; camera.fov = (aspect < 1 ? 66 : 55) + fovExtra; fovExtra += ((calmMotion.matches ? 0 : Math.min(10, game.ride?.boost ?? 0)) - fovExtra) * k;   // vidare bild ger fartkänsla
  camera.setViewOffset(w, h, -view.sx * w, view.sy * h, w, h);   // uppdaterar även projektionen
}
