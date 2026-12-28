/* Det som syns av frågebubblorna: bubblan på vägen, magneten och skölden. */
import { ball, build, Group, matte, Mesh, scene, THREE } from '../world.js';
import { curve, fade, limb, onto, turned } from '../former.js';
import { makeBubble } from '../grafik/yta.js';
import { starShape } from '../krafter.js';

const P = Math.PI, O = [0, 0, 0], I = [1, 1, 1], sphere = new THREE.SphereGeometry(1, 36, 24);
export const film = options => { const m = new Mesh(sphere, makeBubble(options)); m.renderOrder = 6; return m; };

/* Ett tjockt guldfrågetecken med vit och lila kant, så att det syns mot snö, gräs och neon */
const HOOK = curve([[-0.3, 0.22, 0], [-0.22, 0.45, 0], [0.02, 0.55, 0], [0.27, 0.43, 0], [0.29, 0.18, 0], [0.1, -0.01, 0], [0, -0.15, 0], [0, -0.27, 0]], 24);
const sign = (thick, color, z, deep, glow) => [[limb(HOOK, thick, 12), color, [0, 0, z], O, [1, 1, deep], glow], [ball, color, [0, -0.54, z], O, [thick * 1.25, thick * 1.25, thick * 1.25 * deep], glow]];
export function makeQuestion() {
  const g = new Group(), mark = new Mesh(build([...sign(0.125, fade('#ff9d14', '#ffe066', -0.5, 0.5), 0, 1, 1.25), ...sign(0.18, '#ffffff', -0.03, 0.45), ...sign(0.235, '#43208f', -0.06, 0.3)], 'ingen', 0.75), matte);
  const stars = new Mesh(build([0, 1, 2, 3, 4].map(i => { const a = i / 5 * P * 2; return [starShape[0], i % 2 ? '#ffffff' : '#ffc83a', [Math.cos(a) * 1.28, 0.22 * Math.sin(a * 2), Math.sin(a) * 1.28], [0, a, 0], [0.13, 0.13, 0.13], 1.3]; }), 'ingen', 0.6), matte), skin = film({ body: 0.9 });
  mark.castShadow = true; skin.scale.setScalar(0.96); g.add(mark, skin, stars); Object.assign(g.userData, { find: 'bubbla', mark, skin, stars }); scene.add(g); return g;
}

/* En hästskomagnet med polerna framåt, dit stjärnorna kommer ifrån */
export function makeMagnet() {
  const arc = curve(Array.from({ length: 9 }, (_, i) => { const a = P * i / 8; return [Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36]; }), 18), pole = (r, long) => turned([[0.001, 0], [r, 0], [r, long], [r * 0.85, long + 0.03], [0.001, long + 0.03]], { sides: 18 });
  const m = new Mesh(build(onto([[limb(arc, 0.13, 12), '#ee2740'], ...[-1, 1].flatMap(s => [[pole(0.13, 0.32), '#ee2740', [s * 0.36, 0, 0.01], [-P / 2, 0, 0]], [pole(0.137, 0.2), '#f4f8ff', [s * 0.36, 0, -0.33], [-P / 2, 0, 0], I, 1.12]])], O, [0.9, 0, 0]), 'form', 0.8), matte); m.castShadow = true; scene.add(m); return m;
}
