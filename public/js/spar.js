/* Spår efter figuren: fotspår i snön, ljusringar på dansgatan, damm vid varje steg, och en ljusslinga bakom figuren när sviten är lång. */
import { THREE, Mesh, Color, scene, env, air } from './world.js';
import { BEND } from './grafik/yta.js';
import { spray } from './grafik/partiklar.js';
import { steps, trail } from './avatar.js';
import { clamp, damp, calmMotion } from './util.js';

/* Varje värld svarar på sitt eget sätt när foten slår i. shape: 0 = stövel, 1 = ring, 2 = ruta. glow = spåret lyser. */
const PRINT = {
  vinter: { shape: 0, color: ['#3c6f9e'], alpha: 0.5, life: 2.6, size: 0.15, grow: 0, dust: { shape: 'prick', color: ['#ffffff', '#e4f2ff'], size: [0.07, 0.03], n: 4, up: [0.7, 1.9], speed: 0.7, life: 0.5, gravity: 6 } },
  djungel: { shape: 0, color: ['#4c4a2c'], alpha: 0.2, life: 1.1, size: 0.15, grow: 0, dust: { shape: 'moln', color: ['#e9dfb8', '#d6cb9c'], size: [0.1, 0.3], n: 1, up: [0.2, 0.7], speed: 0.4, life: 0.55, gravity: -0.3, alpha: 0.5 } },
  godis: { shape: 1, color: ['#ffffff'], alpha: 0.5, life: 0.6, size: 0.2, grow: 1.2, dust: { shape: ['strossel', 'prick'], color: ['#ff7fb0', '#6fcdf2', '#ffd84f', '#ffffff', '#a4e07c'], size: [0.06, 0.04], n: 3, up: [1, 2.4], speed: 0.7, life: 0.55, gravity: 8, spin: 6 } },
  spel: { shape: 2, color: ['#4fe0ff', '#ff5fd0', '#ffe14f'], alpha: 0.85, life: 0.6, size: 0.24, grow: 0.7, glow: true, dust: { shape: 'ruta', color: ['#4fe0ff', '#ff5fd0', '#ffe14f'], size: [0.07, 0.03], n: 2, up: [1, 2], speed: 0.6, life: 0.45, gravity: 5, glow: true } },
  musik: { shape: 1, color: ['#ff4fa0', '#4fd8ff', '#ffd23f', '#8a6bff'], alpha: 0.95, life: 0.75, size: 0.22, grow: 2.4, glow: true, dust: null },
  skate: { shape: 0, color: ['#6b5f86'], alpha: 0.3, life: 1.2, size: 0.14, grow: 0, dust: { shape: 'prick', color: ['#ffffff', '#ffe0b0'], size: [0.06, 0.03], n: 3, up: [0.6, 1.6], speed: 0.6, life: 0.45, gravity: 6 } },
  halloween: { shape: 0, color: ['#8dff4a'], alpha: 0.5, life: 1.3, size: 0.14, grow: 0, glow: true, dust: { shape: 'moln', color: ['#8a7f9a', '#b9b2c8'], size: [0.1, 0.3], n: 1, up: [0.2, 0.7], speed: 0.4, life: 0.6, gravity: -0.3, alpha: 0.45 } },
};

/* ---------- Avtrycken på marken, alla i ett ritanrop ---------- */
const N = 40, geo = new THREE.InstancedBufferGeometry(); geo.setIndex([0, 2, 1, 1, 2, 3]); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], 3)); geo.instanceCount = N;
const attr = name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; }, place = attr('aPlace'), tint = attr('aTint'); for (let i = 0; i < N; i++) place.array[i * 4 + 3] = 9;
const flat = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, uniforms = { uBend: air.bend, uShape: { value: 0 }, uGrow: { value: 0 }, uSize: { value: 0.2 }, uSide: { value: 1 } };
const print = new THREE.ShaderMaterial({ ...flat, uniforms,
  vertexShader: `attribute vec4 aPlace, aTint; uniform vec2 uBend; uniform float uGrow, uSize; varying vec2 vAt; varying float vAge; varying vec4 vTint;
    void main() { vAge = aPlace.w; if (vAge >= 1.) { gl_Position = vec4(3.); return; } vAt = position.xz * vec2(sign(aPlace.y), 1.); vTint = aTint; float s = uSize * abs(aPlace.y) * (1. + uGrow * (1. - (1. - vAge) * (1. - vAge)));
      vec4 mvPosition = viewMatrix * vec4(position.x * s + aPlace.x, .022, position.z * s * (uGrow > 0. ? 1. : 1.5) + aPlace.z, 1.); ${BEND} gl_Position = projectionMatrix * mvPosition; }`,
  fragmentShader: `uniform float uShape; varying vec2 vAt; varying float vAge; varying vec4 vTint;
    float oval(vec2 p, vec2 r) { return smoothstep(1.06, .94, length(p / r)); }
    void main() { float a;
      if (uShape < .5) { float sole = max(oval(vAt - vec2(.06, -.3), vec2(.46, .6)), oval(vAt - vec2(0., .64), vec2(.36, .3))); a = sole * (.72 + .28 * step(.45, fract(vAt.y * 4.))); a *= 1. - vAge * vAge; }
      else if (uShape < 1.5) { float r = length(vAt); a = smoothstep(.62, .82, r) * smoothstep(1., .9, r) * (1. - vAge) + .25 * smoothstep(1., .2, r) * (1. - vAge) * (1. - vAge); }
      else { vec2 q = abs(vAt); float r = max(q.x, q.y); a = (step(.78, r) + .3) * step(r, .96) * (1. - vAge); }
      a *= vTint.a; if (a < .01) discard; gl_FragColor = vec4(vTint.rgb, a); }` });
const marks = new Mesh(geo, print); marks.frustumCulled = false; marks.renderOrder = 1; scene.add(marks);
let at = 0, count = 0, now = null; const tone = new Color();
function stamp(P, x, side) {
  const i = at * 4; at = (at + 1) % N; tone.set(P.color[count++ % P.color.length]); place.array[i] = x; place.array[i + 1] = side; place.array[i + 2] = 0.05; place.array[i + 3] = 0; tint.array[i] = tone.r; tint.array[i + 1] = tone.g; tint.array[i + 2] = tone.b; tint.array[i + 3] = P.alpha; tint.needsUpdate = true;
}

/* ---------- Ljusslingan: tätnar ju längre sviten är ---------- */
const L = 26, line = new THREE.BufferGeometry(), lineAt = new THREE.BufferAttribute(new Float32Array(L * 2 * 3), 3), lineTo = new THREE.BufferAttribute(new Float32Array(L * 2 * 2), 2), path = Array.from({ length: L }, () => ({ x: 0, y: 0, z: 0 })), idx = [];
lineAt.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < L; i++) { lineTo.setXY(i * 2, -1, i / (L - 1)); lineTo.setXY(i * 2 + 1, 1, i / (L - 1)); if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1); } line.setIndex(idx); line.setAttribute('position', lineAt); line.setAttribute('aTo', lineTo);
const glow = new THREE.ShaderMaterial({ ...flat, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uBend: air.bend, uTime: air.time, uOn: { value: 0 }, uHot: { value: 0 }, uWide: { value: 0 } },
  vertexShader: `attribute vec2 aTo; uniform vec2 uBend; varying vec2 vTo; void main() { vTo = aTo; vec4 mvPosition = viewMatrix * vec4(position, 1.); ${BEND} gl_Position = projectionMatrix * mvPosition; }`,
  fragmentShader: `varying vec2 vTo; uniform float uTime, uOn, uHot, uWide; void main() { float side = 1. - abs(vTo.x), core = smoothstep(.55, 1., side), wave = .75 + .25 * sin(vTo.y * 21. - uTime * 17.);
    vec3 warm = mix(vec3(1., .72, .2), vec3(1., .93, .6), core), fire = .55 + .45 * cos(6.283 * (vTo.y * .9 - uTime * .7 + vec3(0., .33, .67))); gl_FragColor = vec4(mix(warm, mix(fire, vec3(1.), core * .6), uHot), uOn * (side * side * .5 + core * .5) * wave * pow(1. - vTo.y, 1.4));
    // Regnbågen från butiken: sex tydliga band sida vid sida
    if (uWide > .01) { float b = floor((vTo.x * .5 + .5) * 6.); vec3 c = b < 1. ? vec3(1., .12, .2) : b < 2. ? vec3(1., .45, .05) : b < 3. ? vec3(1., .85, .1) : b < 4. ? vec3(.15, .8, .25) : b < 5. ? vec3(.1, .45, 1.) : vec3(.55, .2, 1.); gl_FragColor = mix(gl_FragColor, vec4(c, uOn * .85 * smoothstep(0., .12, side) * pow(1. - vTo.y, .8)), uWide); } }` });
const tail = new Mesh(line, glow); tail.frustumCulled = false; tail.renderOrder = 3; scene.add(tail);

/* ---------- Spåren från butiken ---------- */
const TRAILS = {
  sparstjarnor: { n: 3, shape: 'stjarna', color: ['#ffd23a', '#fff3b0', '#ff8fd0', '#7fe3ff'], size: [0.08, 0.17], life: 0.85, speed: 0.8, up: [1.1, 2.6], gravity: 4, spin: 4, area: 0.12, y: 0.14 },
  sparblommor: { n: 2, shape: 'blomma', color: ['#ff5fa2', '#ffffff', '#ffb52e', '#b98bff', '#5fd0ff'], size: [0.05, 0.24], life: 1.25, speed: 0, gravity: 0, area: 0.2, y: 0.2 },
  spareld: { n: 4, shape: ['moln', 'prick'], color: ['#ff4a1e', '#ff8a1e', '#ffd23a'], size: [0.24, 0.05], life: 0.6, speed: 0.35, up: [0.7, 1.9], gravity: -0.4, area: 0.12, y: 0.14, glow: true },
}, RAINBOW = 'sparregnbage'; let puffAt = 0, foot = 1;
const leave = (x, y, z, dir = null) => { const T = TRAILS[trail]; if (T) spray({ ...T, x, y: y + T.y, z, dir }); };
/* Figuren står stilla: i butiken syns spåret ändå, som om marken rörde sig. way = åt vilket håll det blåser. */
export function tryTrail(dt, x, on, way = -1) {
  const rainbow = on && trail === RAINBOW; tail.visible = rainbow; if (!on || !trail) return; if (!rainbow) { if ((puffAt -= dt) < 0) { puffAt = 0.14; foot = -foot; leave(x + foot * 0.13, 0, way * 0.15, [0, 0, way * 1.9]); } return; }
  glow.uniforms.uOn.value = 1; glow.uniforms.uHot.value = 1; glow.uniforms.uWide.value = 1; path.forEach((p, i) => { p.x = x + 0.12 * Math.sin(i * 0.4 - air.time.value * 3) * i / L; p.y = 0.12; p.z = way * (0.1 + i * 0.1); }); glow.blending = THREE.NormalBlending; ribbon(0.36);
}

let skid = 0, streak = 0;
export function updateTracks(dt, game, player, dist) {
  const P = PRINT[env.name], big = Math.max(0, game.speed - 15);
  if (now !== env.name) { now = env.name; for (let i = 0; i < N; i++) place.array[i * 4 + 3] = 9; uniforms.uShape.value = P.shape; uniforms.uGrow.value = P.grow; uniforms.uSize.value = P.size; print.blending = P.glow ? THREE.AdditiveBlending : THREE.NormalBlending; }
  const a = place.array; for (let i = 0; i < N * 4; i += 4) if (a[i + 3] < 1) { a[i + 2] += dist; a[i + 3] = a[i + 2] > 7 ? 9 : a[i + 3] + dt / P.life; }
  if (dist > 0) for (const [x, side] of steps) { if (!game.scene?.view?.air) stamp(P, x, side); if (P.dust) spray({ ...P.dust, x, y: 0.05, z: 0.1, area: 0.06 }); leave(x, 0, 0.15); }
  // På ett åkdon och i luften finns inga steg, men spåret kommer ändå
  if (dist > 0 && trail && !steps.length && !game.auto && (game.ride || player.fly > 0.2 || player.y > 0.15) && (puffAt -= dt) < 0) { puffAt = 0.11; leave(player.x, player.y + player.fly * 0.5, 0.45); }
  place.needsUpdate = true;
  // Sladd i filbytet: marken yr åt andra hållet
  if (Math.abs(player.vx) > 5 && player.y < 0.1 && !player.fly && (skid -= dt) < 0 && dist > 0) { skid = 0.035; const { puff } = SKID; spray({ ...puff, color: env.dust, x: player.x - Math.sign(player.vx) * 0.1, y: 0.06, z: 0.1, dir: [-player.vx * 0.22, 0.9, 1.4] }); }
  // Fartstreck i luften
  if (big > 0 && !game.auto && !calmMotion.matches && (streak -= dt * Math.min(1, big / 10)) < 0) { streak = 0.05; const s = Math.random() < 0.5 ? -1 : 1; spray({ x: s * (2.6 + Math.random() * 4.5), y: 0.4 + Math.random() * 4.6, z: -26 - Math.random() * 14, n: 1, shape: 'gnista', color: '#ffffff', size: [0.022, 0.022], life: 0.9, speed: 0, dir: [0, 0, 16], gravity: 0, area: 0, alpha: 0.3, stretch: 1.1, glow: true }); }

  const on = glow.uniforms.uOn, hot = glow.uniforms.uHot, rainbow = trail === RAINBOW && !game.auto, wide = glow.uniforms.uWide, want = game.auto ? 0 : rainbow ? 1 : game.power?.name === 'flyga' ? 0.75 : game.streak >= 10 ? 0.85 : game.streak >= 5 ? 0.6 : 0; on.value += (want - on.value) * damp(want ? 4 : 7, dt); wide.value += ((rainbow ? 1 : 0) - wide.value) * damp(4, dt); hot.value += ((rainbow || game.streak >= 10 ? 1 : 0) - hot.value) * damp(4, dt); tail.visible = on.value > 0.02;
  if (path.at(-1).z < 0) for (const p of path) Object.assign(p, { x: player.x, y: 0.09, z: 0 });      // kvar från provet i butiken
  const fresh = path.at(-1); if (dist > 0) { for (const p of path) p.z += dist * 0.55; if (path[0].z > 0.16) { path.pop(); path.unshift(Object.assign(fresh, { x: player.x, y: player.y * 0.9 + player.fly * 0.5 + 0.09, z: 0 })); } else Object.assign(path[0], { x: player.x, y: player.y * 0.9 + player.fly * 0.5 + 0.09 }); }
  glow.blending = rainbow ? THREE.NormalBlending : THREE.AdditiveBlending;      // regnbågen ska synas även mot vit snö
  if (tail.visible) ribbon(rainbow ? 0.4 : 0.3);
}
function ribbon(size) {
  for (let i = 0; i < L; i++) { const p = path[i], w = size * (1 - i / L * 0.6) * clamp(i / 2 + 0.4, 0, 1); lineAt.setXYZ(i * 2, p.x - w, p.y, p.z); lineAt.setXYZ(i * 2 + 1, p.x + w, p.y, p.z); } lineAt.needsUpdate = true;
}
const SKID = { puff: { n: 2, shape: ['moln', 'prick'], size: [0.12, 0.3], life: 0.45, speed: 0.4, gravity: 2.5, drag: 1, area: 0.14, alpha: 0.75 } };
