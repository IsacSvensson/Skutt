/* 3D-världen: ljus, himmel, bana, omgivning, snö och hinder. */
import * as THREE from '/vendor/three/three.module.js';
import { CONFIG } from './config.js';
import { $, mix, damp, smooth, pick, calmMotion } from './util.js';
import { coarse } from './former.js';
import { paintSky } from './himmel.js';
import { makeWinter } from './vinter.js';
import { JUNGLE_THEMES, paintSign, makeJungle } from './djungel.js';
import { CANDY_THEMES, paintCandySign, makeCandy } from './godis.js';
import { GAME_THEMES, paintGameSign, makeGame } from './tvspel.js';
import { fallersFor } from './fallande.js';
import { bossKinds } from './bossdrag.js';
import { MUSIC_THEMES, paintMusicSign, makeMusic } from './musik.js';
import { paintPiste, paintStones, paintBiscuit, paintPixels, paintStreet, paintGround } from './bana.js';

/* Världen buktar: marken rullar över ett krön och vägen svänger mjukt. Det görs på grafikkortet för allt som ritas,
   så reglerna räknar fortfarande med en rak bana. bend.x = sidled, bend.y = nedåt. */
const bend = { value: new THREE.Vector2(0, 0.0005) };
THREE.ShaderChunk.common += '\nuniform vec2 uBend;';
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('gl_Position = projectionMatrix * mvPosition;', `if (projectionMatrix[2][3] == -1. && mvPosition.z < 0.) mvPosition.xy += vec2(uBend.x, -uBend.y) * mvPosition.z * mvPosition.z;
gl_Position = projectionMatrix * mvPosition;`);
THREE.Material.prototype.onBeforeCompile = function (s) { s.uniforms.uBend = bend; };

await document.fonts.load('104px "Lilita One"').catch(() => {});   // skylten DUCKA! ritas med typsnittet
const { Vector3, Quaternion, Matrix4, Color, Mesh, Group } = THREE;
const V3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const renderer = new THREE.WebGLRenderer({ canvas: $('scen'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

/* Himlens och ljusets färger. Fjälltoppen byter tema när man klättrar. */
const THEMES = {
  dag: { sky: ['#2b78bd', '#6fb0de', '#b5d9ee', '#dcedf7', '#e4f1fa'], ridge: ['#ffffff', '#b7cfe2'], stars: 0, hemi: ['#e4f2ff', '#dfe6ee', 2.0], sun: ['#fff1d6', 2.7] },
  skymning: { sky: ['#1d4f80', '#4b88b8', '#a9cbdc', '#f6cdb0', '#fbd3b6'], ridge: ['#e9f1f7', '#b9cfdf'], stars: 0.6, hemi: ['#cfe6ff', '#e9c6b4', 1.9], sun: ['#ffd7ab', 2.6] },
  natt: { sky: ['#0a1c38', '#14325c', '#27507f', '#46719c', '#5b86ad'], ridge: ['#8fb0d0', '#41658c'], stars: 1, hemi: ['#a9c9f5', '#8aa4c4', 1.55], sun: ['#cfe0ff', 1.5] },
  ...JUNGLE_THEMES, ...CANDY_THEMES, ...GAME_THEMES, ...MUSIC_THEMES,
  norrsken: { sky: ['#06142a', '#0a2340', '#123650', '#2b5a74', '#4f8097'], ridge: ['#9cc3d6', '#3d6a84'], stars: 1, aurora: true, hemi: ['#a9cdf0', '#86aac0', 1.55], sun: ['#c4f5e6', 1.4] },
};
const scene = new THREE.Scene(), start = THEMES.skymning;
scene.background = new Color(start.sky[0]);
scene.fog = new THREE.Fog(start.sky[4], 34, 122);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 320);

const hemi = new THREE.HemisphereLight(...start.hemi); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffd7ab', 2.6);
sun.position.set(-9, 13, 5); sun.target.position.set(0, 0, -7);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 15, bottom: -15, near: 1, far: 45 });
scene.add(sun, sun.target);

/* Slår ihop flera enkla former till EN geometri med färg per hörn.
   Då ritas till exempel en hel gran med ett enda anrop.
   Varje del: [geometri, färg, position, rotation, skala, glöd]. Färgen kan också vara dusted() eller fade() från former.js. */
/* shade: 'mark' = mörkare nära marken och på undersidor, 'form' = bara undersidor, 'ingen' = för sådant som rullar.
   Skuggningen bakas in i färgerna och kostar därför ingenting när bilden ritas. */
function build(parts, shade = 'mark') {
  const pos = [], nor = [], col = [], idx = [], m = new Matrix4(), q = new Quaternion(), e = new THREE.Euler(), k = new Color(), k2 = new Color();
  for (const [shape, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], glow = 1, flat = false] of parts) {
    const geo = shape === ball && Math.max(...s) < 0.28 ? bead : shape, g = geo.clone().applyMatrix4(m.compose(V3(...p), q.setFromEuler(e.set(...r)), V3(...s))), first = pos.length / 3, two = typeof color === 'object' && !color.isColor;
    const P = g.attributes.position, N = g.attributes.normal, ao = geo.attributes.ao, rand = geo.attributes.rand; for (const v of P.array) pos.push(v); for (const v of N.array) nor.push(v);
    if (g.index) for (const v of g.index.array) idx.push(first + v); else for (let i = 0; i < P.count; i++) idx.push(first + i);
    k.set(two ? color.a : color); if (two) k2.set(color.b);
    for (let i = 0; i < P.count; i++) {
      const ny = N.getY(i), y = P.getY(i), t = two ? (color.rand ? rand.getX(i) : color.up ? smooth(...color.up, ny) : smooth(...color.y, y)) : 0;
      const f = glow * (ao ? ao.getX(i) : 1) * (shade === 'ingen' || glow > 1.05 || flat ? 1 : 1 + 0.07 * Math.max(0, ny) - 0.26 * Math.max(0, -ny) - (shade === 'mark' ? 0.24 * (1 - smooth(0, 0.9, y)) : 0));
      col.push(mix(k.r, k2.r, t) * f, mix(k.g, k2.g, t) * f, mix(k.b, k2.b, t) * f);
    }
  }
  const out = new THREE.BufferGeometry(); out.setIndex(idx);
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
/* Materialet: enkel ljusberäkning plus en ljus kant i himlens färg, som lyfter formerna från bakgrunden */
const air = { time: { value: 0 }, wind: { value: 1 }, rim: { value: new Color(start.sky[2]) } };
function makeMatte({ sway = false, flap = false, ...rest } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...rest });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uBend: bend, uTime: air.time, uWind: air.wind, uRim: air.rim });
    if (sway || flap) s.vertexShader = 'uniform float uTime, uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float phase = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .4;
      ${sway ? 'float bend = position.y * position.y * .0045 * uWind; transformed.x += sin(uTime * (1. + uWind * .5) + phase) * bend; transformed.z += cos(uTime * 1.1 + phase) * bend * .6;' : 'transformed.y += abs(position.x) * sin(uTime * 9. + phase) * .55;'}`);
    s.fragmentShader = 'uniform vec3 uRim;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `float edge = 1. - saturate(dot(normal, normalize(vViewPosition)));
      outgoingLight += uRim * edge * edge * edge * (.12 + diffuseColor.rgb * .4);\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `matte${sway}${flap}`;
  return m;
}
const matte = makeMatte(), leafy = makeMatte({ sway: true });
const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 20, 14), bead = new THREE.SphereGeometry(1, 10, 7), blob = new THREE.IcosahedronGeometry(1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
const canvasTexture = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};

/* Himlen målas på en bild per tema, på insidan av en stor cylinder. Bilden täcker ett halvt varv. */
const skies = {};
const skyFor = name => (skies[name] ??= (() => { const t = canvasTexture(2048, 512, (c, w, h) => paintSky(c, w, h, THEMES[name])); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2; t.offset.x = 0.5; return t; })());
const makeDome = (r, order) => { const m = new Mesh(new THREE.CylinderGeometry(r, r, 96, 48, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, transparent: order > 0, depthWrite: false })); m.position.y = 47; m.renderOrder = order - 10; scene.add(m); return m; };
const dome = makeDome(140, 0), nextDome = makeDome(139, 1); dome.renderOrder = 5;   // ritas sist av det ogenomskinliga, så att bara synlig himmel kostar
nextDome.visible = false;

/* Miljön just nu. Övriga egenskaper hämtas ur CONFIG.miljo. */
const env = { name: 'vinter', get sky() { return theme; }, get themes() { return CONFIG.miljo[this.name].themes; }, get start() { return CONFIG.miljo[this.name].start; }, get dust() { return CONFIG.miljo[this.name].dust; }, get ball() { return CONFIG.miljo[this.name].ball; } };
let theme = 'skymning', fading = 1;
function setTheme(name) {
  if (name === theme) return;
  if (nextDome.visible) dome.material.map = nextDome.material.map;   // hann inte tona klart
  theme = name; fading = 0; nextDome.material.map = skyFor(name); nextDome.material.opacity = 0; nextDome.material.needsUpdate = true; nextDome.visible = true;
}
/* Tonar mjukt till det valda temat på några sekunder */
function updateTheme(dt) {
  if (fading >= 1) return;
  fading = Math.min(1, fading + dt / 4);
  const t = THEMES[theme], k = damp(1.2, dt), done = fading >= 1, to = (color, hex) => (done ? color.set(hex) : color.lerp(new Color(hex), k));
  to(scene.background, t.sky[0]); to(scene.fog.color, t.sky[4]); to(hemi.color, t.hemi[0]); to(hemi.groundColor, t.hemi[1]); to(sun.color, t.sun[0]); to(air.rim.value, t.sky[2]); if (worlds.djungel) worlds.djungel.rays.opacity = done ? 0.24 * (1 - Math.min(1, t.stars)) : mix(worlds.djungel.rays.opacity, 0.24 * (1 - Math.min(1, t.stars)), k);
  hemi.intensity = done ? t.hemi[2] : mix(hemi.intensity, t.hemi[2], k); sun.intensity = done ? t.sun[1] : mix(sun.intensity, t.sun[1], k);
  nextDome.material.opacity = smooth(0, 1, fading);
  if (done && nextDome.visible) { dome.material.map = nextDome.material.map; nextDome.visible = false; }
}

/* Banan med tre filer, och en slät yta långt under marken som bara täcker glipor */
const tiled = (size, draw, sharp = 4) => { const t = canvasTexture(size, size, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = sharp; return t; };
const under = new Mesh(new THREE.PlaneGeometry(300, 300, 1, 20), new THREE.MeshLambertMaterial());
under.rotation.x = -Math.PI / 2; under.position.y = -0.9; scene.add(under);
const road = new Mesh(new THREE.PlaneGeometry(7.6, 200, 1, 60), new THREE.MeshLambertMaterial());
road.rotation.x = -Math.PI / 2; road.position.z = -40; road.receiveShadow = true; scene.add(road);

/* Omgivningen byggs i fem lika långa sektioner som flyttas fram när de har passerat */
const CHUNK = 40, chunks = [], place = new THREE.Object3D();
/* Strör ut kopior med ett enda ritanrop. sway = svajar i vinden, tint = hur mycket färgen varierar mellan kopiorna. */
const scatter = (geo, n, fn, { sway = false, tint = 0 } = {}) => {
  const im = new THREE.InstancedMesh(geo, sway ? leafy : matte, n), c = new Color(), r = () => 1 + (Math.random() - 0.6) * tint * 2;
  for (let i = 0; i < n; i++) { fn(place, i); place.updateMatrix(); im.setMatrixAt(i, place.matrix); if (tint) { const all = r(); im.setColorAt(i, c.setRGB(all * r(), all, all * r())); } }
  return im;
};
for (let i = 0; i < 5; i++) { const hold = new Group(); hold.position.z = 20 - i * CHUNK; scene.add(hold); chunks.push(hold); }

/* Mjuk rund prick som används för snöflingor och snörök */
const dot = canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(0.5, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
const makePoints = (n, size) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-99), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: dot, transparent: true, depthWrite: false, vertexColors: true })); p.frustumCulled = false; scene.add(p); return p;
};
const flakes = makePoints(420, 0.13);
const drops = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 340 * 6 }, (_, i) => (i % 3 === 0 ? (Math.random() - 0.5) * 30 : i % 3 === 1 ? Math.random() * 13 : -31 + Math.random() * 40)), 3)), new THREE.LineBasicMaterial({ color: '#c4dcf0', transparent: true, opacity: 0.5, depthWrite: false }));
drops.frustumCulled = drops.visible = false; scene.add(drops);
{ const a = flakes.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) { a[i] = (Math.random() - 0.5) * 34; a[i + 1] = Math.random() * 13; a[i + 2] = -34 + Math.random() * 44; } }
const BURST = 360, bursts = makePoints(BURST, 0.3), burstVel = Array.from({ length: BURST }, () => V3()); let burstAt = 0;
/* angle: kasta åt ett bestämt håll längs marken i stället för åt alla håll */
function burst(x, y, z, n, colors, power, angle = null) {
  const p = bursts.geometry.attributes.position, c = bursts.geometry.attributes.color, k = new Color();
  for (let i = 0; i < n; i++, burstAt = (burstAt + 1) % BURST) {
    p.setXYZ(burstAt, x + (Math.random() - 0.5) * 1.2, y + Math.random() * 0.8, z); k.set(pick(colors)); c.setXYZ(burstAt, k.r, k.g, k.b);
    if (angle !== null) burstVel[burstAt].set(Math.cos(angle) * power, 1 + Math.random() * 1.4, Math.sin(angle) * power * 0.7); else burstVel[burstAt].set((Math.random() - 0.5) * power, (0.4 + Math.random()) * power * 0.7, (Math.random() - 0.3) * power * 0.7);
  }
  c.needsUpdate = true;
}

let way = 0;
/* Flyttar allt utom figuren mot kameran */
function moveWorld(dist, dt) {
  air.time.value += dt; way = (way + dist) % 6000; const now = worlds[env.name], air_ = ENV[env.name].air;
  // Långa mjuka svängar. De är så svaga nära figuren att filerna alltid går att läsa av.
  bend.value.x = calmMotion.matches ? 0 : 0.00034 * Math.sin(way * Math.PI / 150) + 0.0002 * Math.sin(way * Math.PI / 60 + 1);
  if (now.water) now.water.offset.y = (air.time.value * 0.45) % 1;
  for (const c of chunks) { const u = c.userData[env.name].userData; u.tick(air.time.value); u.far(-c.position.z - CHUNK); }
  const tex = road.material.map; tex.offset.y = (tex.offset.y + dist / 7.6) % 1;
  for (const g of chunks) { g.position.z += dist; if (g.position.z > 60) g.position.z -= CHUNK * chunks.length; }
  // Regnet ritas som korta streck i ett enda ritanrop, i stället för flingorna
  drops.visible = !!THEMES[theme].rain; flakes.visible = !drops.visible;
  if (drops.visible) { const q = drops.geometry.attributes.position, d = q.array; for (let i = 0; i < d.length; i += 6) { let y = d[i + 4] - dt * (15 + i % 5), z = d[i + 5] + dist * 0.45; if (y < 0) { y += 13; d[i] = (Math.random() - 0.5) * 30; } if (z > 9) z -= 40; d[i + 3] = d[i] + 0.05; d[i + 4] = y; d[i + 5] = z; d[i + 1] = y + 0.5; d[i + 2] = z - 0.05; } q.needsUpdate = true; }
  const f = flakes.geometry.attributes.position, a = f.array;
  for (let i = 0; i < a.length; i += 3) {
    a[i + 1] -= dt * (air_.float ? 0.25 * Math.sin(a[i] + i) + 0.05 : 1 + (i % 7) * 0.12); a[i] += Math.sin(a[i + 1] * 1.4 + i) * dt * 0.35; a[i + 2] += dist * 0.45;
    if (a[i + 1] < 0) a[i + 1] = air_.float ? 5 : 13; if (a[i + 2] > 10) a[i + 2] -= 44;
  }
  f.needsUpdate = true;
  const p = bursts.geometry.attributes.position;
  for (let i = 0; i < BURST; i++) { const v = burstVel[i]; if (p.getY(i) < -5) continue; v.y -= 12 * dt; p.setXYZ(i, p.getX(i) + v.x * dt, p.getY(i) + v.y * dt, p.getZ(i) + v.z * dt); if (p.getY(i) < -0.2) p.setY(i, -99); }
  p.needsUpdate = true;
}

/* ---------- 7. Hinder ------------------------------------------------------------------------ */
/* type:  low = hoppa, high = ducka, block = kliv åt sidan
   Låga och höga hinder täcker alla tre filerna, så att de inte går att smita förbi. */
const paintSnowSign = (c, w, h) => {
  c.fillStyle = '#d62839'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28);
  c.fillStyle = '#fff'; c.font = '400 104px "Lilita One", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DUCKA!', w / 2, h / 2 + 6);
  for (const s of [-1, 1]) for (const d of [250, 340, 430]) { c.beginPath(); c.moveTo(w / 2 + s * d - 26, 58); c.lineTo(w / 2 + s * d, 100); c.lineTo(w / 2 + s * d + 26, 58); c.lineWidth = 14; c.stroke(); }
};
const kinds = {}, worlds = {};
/* Allt som skiljer miljöerna åt utseendemässigt. Teman och regler finns i CONFIG.miljo. air = det som svävar i luften. */
const ENV = {
  vinter: { make: makeWinter, path: paintPiste, sign: paintSnowSign, under: '#dbe8f4', air: { color: '#ffffff', size: 0.13, n: 420 } },
  djungel: { make: makeJungle, path: paintStones, sign: paintSign, under: '#5d9a45', air: { color: '#fff09a', size: 0.1, n: 150, float: true } },
  godis: { make: makeCandy, path: paintBiscuit, sign: paintCandySign, under: '#f7b6d2', air: { color: '#ffffff', size: 0.12, n: 190, float: true } },
  spel: { make: makeGame, path: paintPixels, sign: paintGameSign, under: '#5cb548', air: { color: '#9ff0ff', size: 0.1, n: 130, float: true } },
  musik: { make: makeMusic, path: paintStreet, sign: paintMusicSign, under: '#3d5a56', air: { color: '#ffdf9a', size: 0.1, n: 150, float: true } },
};
const glowDot = canvasTexture(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2.4})`); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
/* Sektionerna längre bort ritas med grövre former: [avstånd i meter, ruta i meter]. Skillnaden syns inte där, men antalet trianglar blir en bråkdel. */
const STEPS = [[8, 0.22], [36, 0.5]], rough = new Map();
function roughOf(m) {
  const g = m.geometry; if (g.userData.keep || !g.index || !g.attributes.color || g.index.count < 360) return null;
  let s = m.scale.x; if (m.isInstancedMesh) for (let i = 0, a = m.instanceMatrix.array; i < m.count; i++) s = Math.max(s, Math.hypot(a[i * 16], a[i * 16 + 1], a[i * 16 + 2]));
  g.computeBoundingSphere(); if (!rough.has(g)) rough.set(g, STEPS.map(([, cell], i) => coarse(g, Math.min(cell / s, g.boundingSphere.radius / (7 - i * 3))))); return rough.get(g);
}
/* Väljer former efter hur långt bort sektionens närmaste kant är */
function detailOf(section) {
  const list = []; section.traverse(m => { if (m.isMesh && m.material.vertexColors && !m.receiveShadow) { const r = roughOf(m); if (r) list.push([m, m.geometry, ...r]); } });
  const ground = section.children.find(m => m.receiveShadow); let was = -1;
  return away => { const step = away > STEPS[1][0] ? 2 : away > STEPS[0][0] ? 1 : 0; if (step === was) return; was = step; if (ground) ground.receiveShadow = step < 2; for (const l of list) l[0].geometry = l[1 + step]; };
}
/* En miljö byggs första gången den väljs */
function makeWorld(name) {
  const E = ENV[name], ground = new THREE.MeshLambertMaterial({ vertexColors: true, map: tiled(512, (c, w, h) => paintGround(c, w, h, name), 1) });
  // Ljussken kring lyktor och fönster, alla i en sektion ritas på en gång
  const halo = (list, color, size) => { const g = new THREE.BufferGeometry().setFromPoints(list), p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: glowDot, color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); p.renderOrder = 3; return p; };
  const w = worlds[name] = E.make({ build, matte, scatter, ground, halo, canvasTexture, box, ball, blob, cyl });
  w.path = tiled(1024, (c, W, H) => E.path(c, W, H, CONFIG.laneX)); w.path.repeat.set(1, 200 / 7.6);
  for (const [id, k] of Object.entries({ ...w.kinds, ...fallersFor(name, build), ...bossKinds(name, build) })) kinds[id] = { ...k, miljo: name };
  chunks.forEach((c, i) => { const g = w.chunk(i); c.add(c.userData[name] = g); g.userData.far = detailOf(g); g.userData.far(-c.position.z - CHUNK); });
}
const signs = {}, signFor = name => (signs[name] ??= canvasTexture(1024, 160, ENV[name].sign));
const byType = t => Object.keys(kinds).filter(k => kinds[k].type === t && !kinds[k].own && kinds[k].miljo === env.name);

/* Byter miljö: mark, bana, omgivning, partiklar och himmel */
function setMiljo(name) {
  if (!CONFIG.miljo[name] || (name === env.name && worlds[name])) return;
  if (!worlds[name]) makeWorld(name);
  env.name = name; const { air: a } = ENV[name];
  for (const c of chunks) for (const n in c.userData) c.userData[n].visible = n === name;
  road.material.map = worlds[name].path; road.material.needsUpdate = true; under.material.color.set(ENV[name].under);
  flakes.material.color.set(a.color); flakes.material.size = a.size; flakes.geometry.setDrawRange(0, a.n);
  if (!dome.material.map) { dome.material.map = skyFor(env.start); dome.material.needsUpdate = true; }
  setTheme(env.start); fading = 0.9999; updateTheme(1);   // direkt, utan att tona
}

/* Ett förråd per hindersort, så att modeller återanvänds i stället för att skapas nya */
const pool = {};
function takeObstacle(kind) {
  const free = (pool[kind] ??= []).pop();
  if (free) { free.visible = true; return free; }
  const g = new Group(), k = kinds[kind], gate = k.type === 'high', own = gate ? makeMatte({ transparent: true }) : matte;   // portar tonas bort var för sig
  g.userData.fade = gate ? [own] : [];
  const add = (x, s = 1, y = 0) => { const m = new Mesh(k.geo, own); m.position.set(x, y, 0); m.scale.setScalar(s); m.castShadow = true; g.add(m); };
  if (k.roll) CONFIG.laneX.forEach(x => add(x, 0.6, 0.58)); else add(0);
  if (k.sign) { const f = new Mesh(new THREE.PlaneGeometry(6.9, 1.02), new THREE.MeshLambertMaterial({ map: signFor(k.sign), transparent: true })); g.userData.fade.push(f.material); const depth = k.signDepth ?? (k.sign === 'djungel' ? 0.26 : 0.1); f.position.set(0, 1.98, depth); const b = f.clone(); b.rotation.y = Math.PI; b.position.z = -depth; g.add(f, b); }
  g.userData.far = detailOf(g); g.userData.kind = kind; scene.add(g); return g;
}
const setFade = (o, v) => { for (const m of o.userData.fade) m.opacity = v; o.visible = v > 0.02; };
const giveBack = o => { setFade(o, 1); o.visible = false; pool[o.userData.kind].push(o); };

export { air, dot, canvasTexture, chunks, makeMatte, makePoints, env, setMiljo, THREE, V3, Color, Matrix4, Mesh, Group, renderer, scene, camera, sun, build, matte, box, ball, blob, cyl, burst, moveWorld, setTheme, updateTheme, kinds, byType, takeObstacle, giveBack, setFade };
