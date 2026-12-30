/* Partiklar: rök, snö, gnistor, stjärnor och konfetti. Allt i två ritanrop, ett för sådant som skymmer och ett för sådant som lyser.

   Varje partikel skrivs EN gång, när den föds. Banan, storleken och färgen räknas sedan ut på grafikkortet av dess ålder,
   så hundratals partiklar kostar ingenting för processorn. Platserna återanvänds i tur och ordning. */
import * as THREE from '../../vendor/three/three.module.js';
import { air, BEND } from './yta.js';

const P = Math.PI, CELL = 128, SIDE = 5;
/* Formerna ligger i en bild med 5 x 5 rutor. Alla ritas i vitt och grått och färgas av partikeln. */
const poly = (c, n, fn) => { c.beginPath(); for (let i = 0; i < n; i++) { const [x, y] = fn(i); c[i ? 'lineTo' : 'moveTo'](x, y); } c.closePath(); };
const SHAPES = {
  prick(c) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 58); g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-60, -60, 120, 120); },
  moln(c) { for (const [x, y, r] of [[-20, 12, 30], [20, 14, 29], [0, -12, 34], [-28, -8, 22], [28, -8, 21], [0, 22, 28]]) { const g = c.createRadialGradient(x - r * 0.25, y - r * 0.35, r * 0.1, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.6, 'rgba(232,232,236,.7)'); g.addColorStop(1, 'rgba(200,202,214,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } },
  flinga(c) { c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineWidth = 9; for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * P / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -50); c.moveTo(0, -30); c.lineTo(-13, -43); c.moveTo(0, -30); c.lineTo(13, -43); c.stroke(); c.restore(); } },
  stjarna(c) { c.fillStyle = c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.lineWidth = 16; poly(c, 10, i => { const r = i % 2 ? 20 : 44, a = i * P / 5 - P / 2; return [Math.cos(a) * r, Math.sin(a) * r]; }); c.fill(); c.stroke(); },
  gnista(c) { const g = c.createLinearGradient(0, -58, 0, 58); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.6, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 11, 57, 0, 0, 7); c.fill(); },
  ring(c) { c.strokeStyle = '#fff'; c.lineWidth = 11; c.beginPath(); c.arc(0, 0, 48, 0, 7); c.stroke(); },
  not(c) { c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.ellipse(-14, 32, 21, 15, -0.4, 0, 7); c.fill(); c.beginPath(); c.moveTo(5, 28); c.lineTo(5, -44); c.quadraticCurveTo(12, -20, 34, -16); c.stroke(); },
  hjarta(c) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 46); c.bezierCurveTo(-74, -6, -40, -58, 0, -24); c.bezierCurveTo(40, -58, 74, -6, 0, 46); c.fill(); },
  lov(c) { const g = c.createLinearGradient(-30, 0, 30, 0); g.addColorStop(0, '#fff'); g.addColorStop(0.5, '#d2d2d2'); g.addColorStop(0.52, '#f2f2f2'); g.addColorStop(1, '#bdbdbd'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -54); c.quadraticCurveTo(48, -8, 0, 54); c.quadraticCurveTo(-48, -8, 0, -54); c.fill(); },
  ruta(c) { c.fillStyle = '#fff'; c.fillRect(-44, -44, 88, 88); c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(-44, 26, 88, 18); c.fillRect(26, -44, 18, 88); },
  strossel(c) { c.fillStyle = '#e4e4e4'; c.beginPath(); c.roundRect(-17, -50, 34, 100, 17); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-12, -46, 14, 88, 7); c.fill(); },
  skarva(c) { c.fillStyle = '#fff'; poly(c, 4, i => [[-6, -54], [34, 8], [4, 52], [-36, -4]][i]); c.fill(); c.fillStyle = 'rgba(0,0,0,.22)'; poly(c, 3, i => [[-6, -54], [34, 8], [4, 52]][i]); c.fill(); },
  droppe(c) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -54); c.bezierCurveTo(38, 4, 34, 48, 0, 48); c.bezierCurveTo(-34, 48, -38, 4, 0, -54); c.fill(); },
  bubbla(c) { const g = c.createRadialGradient(0, 0, 30, 0, 0, 54); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(0.85, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 54, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-20, -22, 11, 7, -0.7, 0, 7); c.fill(); },
  blink(c) { c.fillStyle = '#fff'; poly(c, 8, i => { const r = i % 2 ? 9 : 58, a = i * P / 4; return [Math.cos(a) * r, Math.sin(a) * r]; }); c.fill(); },
  fladdermus(c) { c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, -14); c.quadraticCurveTo(s * 24, -20, s * 30, -40); c.quadraticCurveTo(s * 52, -30, s * 60, 12); c.quadraticCurveTo(s * 46, 0, s * 38, 14); c.quadraticCurveTo(s * 28, 4, s * 18, 22); c.quadraticCurveTo(s * 10, 10, 0, 30); c.fill(); c.beginPath(); c.moveTo(s * 2, -18); c.lineTo(s * 11, -36); c.lineTo(s * 13, -12); c.fill(); } },
  blomma(c) { c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { c.save(); c.rotate(i * P * 2 / 5); c.beginPath(); c.ellipse(0, -31, 18, 24, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = 'rgba(120,70,0,.45)'; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fill(); },
  konfetti(c) { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-26, -44, 52, 88, 5); c.fill(); c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(-26, 4, 52, 40); },
};
const NAMES = Object.keys(SHAPES), atlas = (() => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = CELL * SIDE; const c = canvas.getContext('2d');
  NAMES.forEach((n, i) => { c.save(); c.translate((i % SIDE + 0.5) * CELL, (Math.floor(i / SIDE) + 0.5) * CELL); c.beginPath(); c.rect(-CELL / 2 + 2, -CELL / 2 + 2, CELL - 4, CELL - 4); c.clip(); SHAPES[n](c); c.restore(); });
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 2; return t;
})();
export const spriteOf = name => Math.max(0, NAMES.indexOf(name));

const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); return g; };
const CORNER = `vec2 place(vec2 c, float a) { float s = sin(a), k = cos(a); return vec2(c.x * k - c.y * s, c.x * s + c.y * k); }
  vec2 sheet(float n, vec2 c) { return (vec2(mod(n + .01, ${SIDE}.), floor((n + .01) / ${SIDE}.)) + vec2(c.x, -c.y) * .48 + .5) / ${SIDE}.; }`;
export const light = { value: new THREE.Color(1, 1, 1) };       // partiklarna färgas av temats ljus, så att dammet inte lyser på natten
const fog = { uFog: { value: new THREE.Color() } };
export const setFogColour = c => fog.uFog.value.copy(c);

function makeSystem(n, glow) {
  const g = quad(), A = ['aFrom', 'aMove', 'aLook', 'aTint', 'aLaw'].map(name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }); A[0].array.fill(-1e4); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tAtlas: { value: atlas }, uTime: air.time, uWay: air.way, uBend: air.bend, uLight: light, ...fog },
    ...(glow && { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.SrcAlphaFactor, blendDstAlpha: THREE.OneFactor }),
    vertexShader: `attribute vec4 aFrom, aMove, aLook, aTint, aLaw; uniform float uTime, uWay; uniform vec2 uBend; varying vec2 vUv; varying vec4 vTint; varying float vFar; ${CORNER}
      void main() {
        float age = uTime - aFrom.w, life = aMove.w, t = age / life; if (t < 0. || t >= 1.) { gl_Position = vec4(3., 3., 3., 1.); return; }
        float drag = aLaw.y, run = drag > .01 ? (1. - exp(-drag * age)) / drag : age, late = drag > .01 ? (age - run) / drag : age * age * .5;
        vec3 p = aFrom.xyz + aMove.xyz * run; p.y = max(aLaw.x > 0. ? .06 : -50., p.y - aLaw.x * late); float go = uWay - aLaw.z; p.z += go < 0. ? 0. : go * .62;
        vec4 mvPosition = viewMatrix * vec4(p, 1.); vFar = -mvPosition.z;
        float size = mix(aLook.x, aLook.y, 1. - (1. - t) * (1. - t)) * min(1., t * 14.); vec2 c = position.xy;
        if (aLaw.w > 0.) { vec3 v = (viewMatrix * vec4(aMove.x * exp(-drag * age), aMove.y * exp(-drag * age) - aLaw.x * run, aMove.z * exp(-drag * age), 0.)).xyz; float f = length(v.xy); vec2 d = f > .01 ? v.xy / f : vec2(0., 1.); c.y *= 1. + f * aLaw.w; c = d.yx * vec2(1., -1.) * c.x + d * c.y; } else c = place(c, aLook.w * age + aFrom.x * 7.);
        mvPosition.xy += c * size; ${BEND}
        gl_Position = projectionMatrix * mvPosition; vUv = sheet(aLook.z, position.xy); vTint = vec4(aTint.rgb, aTint.a * (1. - smoothstep(.55, 1., t)));
      }`,
    fragmentShader: `uniform sampler2D tAtlas; uniform vec3 uLight, uFog; varying vec2 vUv; varying vec4 vTint; varying float vFar;
      void main() { vec4 s = texture2D(tAtlas, vUv); float a = s.a * vTint.a * smoothstep(.3, 1.4, vFar); if (a < .01) discard; ${glow ? 'gl_FragColor = vec4(vTint.rgb * s.rgb * 1.25, a * (1. - .8 * smoothstep(30., 110., vFar)));' : 'gl_FragColor = vec4(mix(vTint.rgb * s.rgb * uLight, uFog, smoothstep(30., 120., vFar)), a);'} }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = glow ? 5 : 4; let at = 0, from = Infinity, to = -1;
  return { mesh, put(...v) { const i = at * 4; for (let k = 0; k < 5; k++) A[k].array.set(v[k], i); from = Math.min(from, at); to = Math.max(to, at); at = (at + 1) % n; if (at === 0) this.flush(); },
    flush() { if (to < 0) return; for (const a of A) { a.addUpdateRange(from * 4, (to - from + 1) * 4); a.needsUpdate = true; } from = Infinity; to = -1; }, clear() { A[0].array.fill(-1e4); A[0].needsUpdate = true; } };
}
const solid = makeSystem(760, false), shiny = makeSystem(560, true); export const systems = [solid.mesh, shiny.mesh];
export const clearParticles = () => { solid.clear(); shiny.clear(); };
/* Ritaren måste tömma listan över ändrade delar efter varje bild, annars växer den */
export const flushParticles = () => { solid.flush(); shiny.flush(); };

const c = new THREE.Color(), tints = new Map(), tintOf = hex => { let t = tints.get(hex); if (!t) { c.set(hex); tints.set(hex, t = [c.r, c.g, c.b]); } return t; };
const between = v => (Array.isArray(v) ? v[0] + Math.random() * (v[1] - v[0]) : v), any = v => (Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v), four = Array.from({ length: 5 }, () => [0, 0, 0, 0]);
let share = 1; export const setShare = v => { share = v; };       // färre partiklar på långsamma datorer
/* Skickar iväg n partiklar. Tal kan anges som [minst, störst].
   shape = form eller lista med former, area = hur utspritt de föds, speed = fart åt alla håll, up = extra fart uppåt, dir = riktning med styrka,
   size = [från, till], life = sekunder, gravity och drag = tyngd och luftmotstånd, stretch = dras ut i farten, still = följer figuren i stället för marken */
export function spray({ x = 0, y = 0, z = 0, n = 10, shape = 'prick', color = '#ffffff', area = 0.3, speed = 3, up = 0, dir = null, flat = false, size = [0.2, 0.05], life = 0.7, gravity = 9, drag = 0, spin = 0, alpha = 1, stretch = 0, glow = false, still = false, angle = null }) {
  const s = glow ? shiny : solid, [A, B, C, D, E] = four; n = n < 5 ? n : Math.max(3, Math.round(n * share));
  for (let i = 0; i < n; i++) {
    const a = angle ?? Math.random() * P * 2, q = flat ? 0 : Math.random() * 2 - 1, r = Math.sqrt(1 - q * q), v = between(speed), k = tintOf(any(color)), big = 0.75 + Math.random() * 0.5;
    A[0] = x + (Math.random() - 0.5) * area * 2; A[1] = y + (flat ? 0 : (Math.random() - 0.5) * area); A[2] = z + (Math.random() - 0.5) * area; A[3] = air.time.value - Math.random() * 0.02;
    B[0] = Math.cos(a) * r * v + (dir ? dir[0] : 0); B[1] = q * v + between(up) + (dir ? dir[1] : 0); B[2] = Math.sin(a) * r * v + (dir ? dir[2] : 0); B[3] = between(life) * (0.8 + Math.random() * 0.4);
    C[0] = size[0] * big; C[1] = size[1] * big; C[2] = spriteOf(any(shape)); C[3] = spin ? (Math.random() - 0.5) * 2 * spin : 0; D[0] = k[0]; D[1] = k[1]; D[2] = k[2]; D[3] = alpha;
    E[0] = gravity; E[1] = drag; E[2] = still ? 1e9 : air.way.value; E[3] = stretch; s.put(A, B, C, D, E);
  }
}

/* ---------- Det som alltid svävar i luften: snö, frön, socker, regn ----------
   En låda full av partiklar som flyttas runt av grafikkortet. Kostar ingenting för processorn. */
export function makeWeather(n = 1100) {
  const g = quad(), seed = new Float32Array(n * 4).map(() => Math.random()); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
  const u = { tAtlas: { value: atlas }, uTime: air.time, uWay: air.way, uBend: air.bend, uLight: light, uColor: { value: new THREE.Color('#ffffff') }, uColor2: { value: new THREE.Color('#ffffff') }, uSprite: { value: new THREE.Vector2(0, 0) }, uSize: { value: 0.08 }, uAmount: { value: 0.5 }, uFall: { value: 1.4 }, uSwing: { value: 0.5 }, uGust: { value: new THREE.Vector2(0, 0) }, uAt: { value: new THREE.Vector2(0, 0) }, uStreak: { value: 0 }, uAlpha: { value: 0.9 }, uGlow: { value: 0 }, uMany: { value: 0 }, uSink: { value: 0 } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: `attribute vec4 aSeed; uniform float uTime, uWay, uSize, uAmount, uSwing, uStreak, uSink, uMany; uniform vec2 uBend, uAt, uSprite, uGust; uniform vec3 uColor, uColor2; varying vec2 vUv; varying float vA; varying vec3 vTone; ${CORNER}
      void main() {
        if (aSeed.w > uAmount) { gl_Position = vec4(3., 3., 3., 1.); return; }
        const vec3 BOX = vec3(38., 15., 46.); float own = .7 + aSeed.w / max(.001, uAmount) * .6;
        vec3 p = aSeed.xyz * BOX; p.x += uAt.x * own; p.y -= uSink * own; p.z += uWay * .55 + uAt.y * own; p = mod(p, BOX) - vec3(19., 0., 37.);
        p.x += sin(uTime * 1.3 * own + aSeed.z * 40.) * uSwing; p.y += sin(uTime * .9 * own + aSeed.x * 30.) * uSwing * .5;
        vec4 mvPosition = viewMatrix * vec4(p, 1.); vec2 c = position.xy;
        vec3 v = (viewMatrix * vec4(uGust.x, -uGust.y, 0., 0.)).xyz; if (uStreak > 0.) { vec2 d = normalize(v.xy + vec2(1e-4)); c.y *= 1. + uStreak; c = vec2(d.y, -d.x) * c.x + d * c.y; } else c = place(c, uTime * (own - 1.) * 3. + aSeed.x * 6.3);
        mvPosition.xy += c * uSize * own; vA = smoothstep(.5, 3., -mvPosition.z) * smoothstep(38., 24., -mvPosition.z) * smoothstep(0., 1.2, p.y); ${BEND}
        gl_Position = projectionMatrix * mvPosition; vUv = sheet(fract(aSeed.x * 37.) < .5 ? uSprite.x : uSprite.y, position.xy); float h = fract(aSeed.y * 53.); vTone = mix(mix(uColor, uColor2, step(.5, h)), .56 + .44 * cos(6.2832 * (h + vec3(0., .33, .67))), uMany);
      }`,
    fragmentShader: 'uniform sampler2D tAtlas; uniform vec3 uLight; uniform float uAlpha, uGlow; varying vec2 vUv; varying float vA; varying vec3 vTone; void main() { vec4 s = texture2D(tAtlas, vUv); float a = s.a * vA * uAlpha; if (a < .01) discard; gl_FragColor = vec4(vTone * s.rgb * mix(uLight, vec3(1.3), uGlow), a); }' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; let sink = 0; const at = u.uAt.value, gust = u.uGust.value;
  return { mesh, u,
    /* fall = hur fort det faller, wind = sidvind, back = medvind bakåt. Räknas ihop över tiden, så att inget hoppar när vinden ändras. */
    move(dt, { fall = 1, wind = 0, back = 0 } = {}) { sink = (sink + fall * dt) % 1e4; u.uSink.value = sink; at.x = (at.x + wind * dt) % 1e4; at.y = (at.y + back * dt) % 1e4; gust.set(wind, fall); } };
}
