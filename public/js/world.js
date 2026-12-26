/* 3D-världen: ljus, himmel, bana, omgivning, snö och hinder. */
import * as THREE from '/vendor/three/three.module.js';
import { CONFIG } from './config.js';
import { $, mix, damp, smooth, pick } from './util.js';
import { makeWinter } from './vinter.js';
import { JUNGLE_THEMES, paintJungle, paintPath, paintSign, makeJungle } from './djungel.js';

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
  ...JUNGLE_THEMES,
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
   Varje del: [geometri, färg, position, rotation, skala, glöd] */
/* shade: 'mark' = mörkare nära marken och på undersidor, 'form' = bara undersidor, 'ingen' = för sådant som rullar.
   Skuggningen bakas in i färgerna och kostar därför ingenting när bilden ritas. */
function build(parts, shade = 'mark') {
  const pos = [], nor = [], col = [], m = new Matrix4(), q = new Quaternion(), e = new THREE.Euler(), k = new Color();
  for (const [geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], glow = 1, flat = false] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m.compose(V3(...p), q.setFromEuler(e.set(...r)), V3(...s)));
    const P = g.attributes.position, N = g.attributes.normal; pos.push(...P.array); nor.push(...N.array);
    k.set(color).multiplyScalar(glow);
    for (let i = 0; i < P.count; i++) { const ny = N.getY(i), f = shade === 'ingen' || glow > 1.05 || flat ? 1 : 1 + 0.07 * Math.max(0, ny) - 0.26 * Math.max(0, -ny) - (shade === 'mark' ? 0.24 * (1 - smooth(0, 0.9, P.getY(i))) : 0); col.push(k.r * f, k.g * f, k.b * f); }
  }
  const out = new THREE.BufferGeometry();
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
    Object.assign(s.uniforms, { uTime: air.time, uWind: air.wind, uRim: air.rim });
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
const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 20, 14), blob = new THREE.IcosahedronGeometry(1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 14), cone = new THREE.ConeGeometry(1, 1, 9);
const canvasTexture = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};

/* Himmel, stjärnor, norrsken och fjäll målas på en bild per tema, på insidan av en stor cylinder */
const skies = {};
const skyFor = name => (skies[name] ??= canvasTexture(2048, 512, (c, w, h) => {
  const t = THEMES[name], g = c.createLinearGradient(0, 0, 0, h);
  [0, 0.38, 0.68, 0.86, 1].forEach((at, i) => g.addColorStop(at, t.sky[i]));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 320 * t.stars; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.7})`; c.beginPath(); c.arc(Math.random() * w, Math.random() ** 1.4 * h * 0.5, 0.5 + Math.random() * 1.2, 0, 7); c.fill(); }
  // Ett mjukt sken vid horisonten rakt fram och lätta moln. Bilden är 2,3 gånger bredare per meter än hög.
  const glow = (x, y, r, color, squash = 0.43) => { c.save(); c.translate(x, y); c.scale(squash, 1); const g2 = c.createRadialGradient(0, 0, 0, 0, 0, r); g2.addColorStop(0, `rgba(${color},${squash === 0.43 ? 0.75 : 0.2})`); g2.addColorStop(1, `rgba(${color},0)`); c.fillStyle = g2; c.fillRect(-r, -r, r * 2, r * 2); c.restore(); };
  if (t.stars < 1) { glow(w * 0.53, h * 0.55, 230, '255,240,200'); c.fillStyle = '#fffbe6'; c.beginPath(); c.ellipse(w * 0.53, h * 0.5, 11, 26, 0, 0, 7); c.fill(); }
  for (let i = 0; i < 40; i++) glow(Math.random() * w, h * (0.16 + Math.random() * 0.4), 12 + Math.random() * 20, t.stars < 1 ? '255,255,255' : '150,190,220', 3.2);
  if (t.jungle) return paintJungle(c, w, h, t);
  // Fjällkedjor: summor av sinusvågor med hela perioder, så att skarven inte syns
  const ridge = (base, amp, seed) => {
    const y = x => { const a = x / w * Math.PI * 2; return h * base - amp * h * (0.5 + 0.28 * Math.sin(5 * a + seed) + 0.2 * Math.abs(Math.sin(11 * a + seed * 2)) + 0.13 * Math.abs(Math.sin(23 * a + seed * 3)) + 0.05 * Math.sin(61 * a)); };
    const f = c.createLinearGradient(0, h * (base - amp), 0, h); f.addColorStop(0, t.ridge[0]); f.addColorStop(0.55, t.ridge[1]); f.addColorStop(1, t.sky[4]);
    c.fillStyle = f; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 4) c.lineTo(x, y(x)); c.lineTo(w, h); c.fill();
  };
  ridge(0.98, 0.42, 1.3); ridge(1.0, 0.24, 4.1);
}));
const makeDome = (r, order) => { const m = new Mesh(new THREE.CylinderGeometry(r, r, 96, 48, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, transparent: order > 0, depthWrite: false })); m.position.y = 47; m.renderOrder = order - 10; scene.add(m); return m; };
const dome = makeDome(140, 0), nextDome = makeDome(139, 1); dome.renderOrder = 5;   // ritas sist av det ogenomskinliga, så att bara synlig himmel kostar
dome.material.map = skyFor('skymning'); nextDome.visible = false;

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
  to(scene.background, t.sky[0]); to(scene.fog.color, t.sky[4]); to(hemi.color, t.hemi[0]); to(hemi.groundColor, t.hemi[1]); to(sun.color, t.sun[0]); to(air.rim.value, t.sky[2]); jungle.rays.opacity = done ? 0.24 * (1 - Math.min(1, t.stars)) : mix(jungle.rays.opacity, 0.24 * (1 - Math.min(1, t.stars)), k);
  hemi.intensity = done ? t.hemi[2] : mix(hemi.intensity, t.hemi[2], k); sun.intensity = done ? t.sun[1] : mix(sun.intensity, t.sun[1], k);
  nextDome.material.opacity = smooth(0, 1, fading);
  if (done) { dome.material.map = nextDome.material.map; nextDome.visible = false; }
}

/* Fälten vid sidan av banan rör sig med farten, så att man känner hur fort det går */
const fieldFor = (base, spots, tufts) => { const t = canvasTexture(512, 512, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); const R = Math.random;
  for (let i = 0; i < 46; i++) { const x = R() * w, y = R() * h, r = 24 + R() * 60; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const g = c.createRadialGradient(x + dx, y + dy, 2, x + dx, y + dy, r); g.addColorStop(0, spots[i % spots.length]); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } }
  for (let i = 0; i < 260; i++) { c.fillStyle = tufts[i % tufts.length]; c.fillRect(R() * w, R() * h, 2 + R() * 2, 4 + R() * 8); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(300 / 18, 300 / 18); return t; };
const fieldTextures = { vinter: fieldFor('#e6f0f9', ['rgba(188,212,232,.55)', 'rgba(255,255,255,.8)'], ['rgba(255,255,255,.9)', 'rgba(170,200,225,.5)']), djungel: fieldFor('#5d8a41', ['rgba(66,110,46,.6)', 'rgba(124,160,74,.5)'], ['#7fae4e', '#47752f', '#94bb58']) };

/* Marken: ett stort snöfält och en plogad bana med tre filer */
const snowField = new Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshLambertMaterial({ map: fieldTextures.vinter }));
snowField.rotation.x = -Math.PI / 2; snowField.position.y = -0.03; scene.add(snowField);

const trackTexture = canvasTexture(512, 512, (c, w, h) => {
  c.fillStyle = '#cfe3f2'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(140,180,210,.28)'; c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 5, 3 + Math.random() * 12); }
  // Skidspår mitt i varje fil och tydliga streck mellan filerna
  const unit = w / 7.6, X = x => (x + 3.8) * unit;
  c.fillStyle = 'rgba(126,170,204,.55)';
  for (const l of CONFIG.laneX) for (const d of [-0.3, 0.3]) c.fillRect(X(l + d) - 4, 0, 8, h);
  c.fillStyle = '#3f7fae';
  for (const x of [-1.2, 1.2]) for (const y of [0, h / 2]) c.fillRect(X(x) - 5, y, 10, h * 0.3);
});
trackTexture.wrapS = trackTexture.wrapT = THREE.RepeatWrapping;
trackTexture.repeat.set(1, 200 / 7.6);
const jungleTexture = canvasTexture(512, 512, (c, w, h) => paintPath(c, w, h, CONFIG.laneX));
jungleTexture.wrapS = jungleTexture.wrapT = THREE.RepeatWrapping; jungleTexture.repeat.copy(trackTexture.repeat);
const road = new Mesh(new THREE.PlaneGeometry(7.6, 200), new THREE.MeshLambertMaterial({ map: trackTexture }));
road.rotation.x = -Math.PI / 2; road.position.z = -40; road.receiveShadow = true; scene.add(road);

/* Omgivningen byggs i fem lika långa sektioner som flyttas fram när de har passerat */
const CHUNK = 40, chunks = [], place = new THREE.Object3D();
/* Strör ut kopior med ett enda ritanrop. sway = svajar i vinden, tint = hur mycket färgen varierar mellan kopiorna. */
const scatter = (geo, n, fn, { sway = false, tint = 0 } = {}) => {
  const im = new THREE.InstancedMesh(geo, sway ? leafy : matte, n), c = new Color(), r = () => 1 + (Math.random() - 0.6) * tint * 2;
  for (let i = 0; i < n; i++) { fn(place, i); place.updateMatrix(); im.setMatrixAt(i, place.matrix); if (tint) { const all = r(); im.setColorAt(i, c.setRGB(all * r(), all, all * r())); } }
  return im;
};
const winter = makeWinter({ THREE, build, matte, box, ball, blob, cyl, cone });
for (let i = 0; i < 5; i++) { const hold = new Group(); hold.add(hold.userData.vinter = winter.chunk(i, CHUNK, scatter)); hold.position.z = 20 - i * CHUNK; scene.add(hold); chunks.push(hold); }

/* Mjuk rund prick som används för snöflingor och snörök */
const dot = canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(0.5, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
const makePoints = (n, size) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-99), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: dot, transparent: true, depthWrite: false, vertexColors: true })); p.frustumCulled = false; scene.add(p); return p;
};
const flakes = makePoints(420, 0.13);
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

/* Flyttar allt utom figuren mot kameran */
function moveWorld(dist, dt) {
  air.time.value += dt; fieldTextures[env.name].offset.y = (fieldTextures[env.name].offset.y + dist / 18) % 1; jungle.water.offset.y = (air.time.value * 0.45) % 1;
  const tex = road.material.map; tex.offset.y = (tex.offset.y + dist / 7.6) % 1;
  for (const g of chunks) { g.position.z += dist; if (g.position.z > 60) g.position.z -= CHUNK * chunks.length; }
  const f = flakes.geometry.attributes.position, a = f.array;
  for (let i = 0; i < a.length; i += 3) {
    a[i + 1] -= dt * (env.name === 'djungel' ? 0.25 * Math.sin(a[i] + i) + 0.05 : 1 + (i % 7) * 0.12); a[i] += Math.sin(a[i + 1] * 1.4 + i) * dt * 0.35; a[i + 2] += dist * 0.45;
    if (a[i + 1] < 0) a[i + 1] = env.name === 'djungel' ? 5 : 13; if (a[i + 2] > 10) a[i + 2] -= 44;
  }
  f.needsUpdate = true;
  const p = bursts.geometry.attributes.position;
  for (let i = 0; i < BURST; i++) { const v = burstVel[i]; if (p.getY(i) < -5) continue; v.y -= 12 * dt; p.setXYZ(i, p.getX(i) + v.x * dt, p.getY(i) + v.y * dt, p.getZ(i) + v.z * dt); if (p.getY(i) < -0.2) p.setY(i, -99); }
  p.needsUpdate = true;
}

/* ---------- 7. Hinder ------------------------------------------------------------------------ */
/* type:  low = hoppa, high = ducka, block = kliv åt sidan
   Låga och höga hinder täcker alla tre filerna, så att de inte går att smita förbi. */
const giftColors = [['#d62839', '#ffffff'], ['#2f7fb5', '#ffd166'], ['#ffffff', '#d62839'], ['#f2a541', '#d62839'], ['#5fb0c9', '#ffffff']];
const giftParts = (x, y, z, s, [paper, ribbon], ry = 0) => [
  [box, paper, [x, y, z], [0, ry, 0], [s, s, s]], [box, ribbon, [x, y, z], [0, ry, 0], [s * 1.02, s * 1.02, s * 0.2]], [box, ribbon, [x, y, z], [0, ry, 0], [s * 0.2, s * 1.02, s * 1.02]],
  [ball, ribbon, [x - s * 0.17, y + s * 0.56, z], [0, 0, 0.5], [s * 0.2, s * 0.11, s * 0.1]], [ball, ribbon, [x + s * 0.17, y + s * 0.56, z], [0, 0, -0.5], [s * 0.2, s * 0.11, s * 0.1]]];
const posts = [-1, 1].flatMap(a => [[cyl, '#7a5238', [a * 4.05, 1.7, 0], [0, 0, 0], [0.16, 3.5, 0.16]], [ball, '#ffffff', [a * 4.05, 3.48, 0], [0, 0, 0], [0.26, 0.17, 0.26]], [blob, '#f5faff', [a * 4.05, 0, 0], [0, 0, 0], [0.6, 0.35, 0.6]]]);
const signTexture = canvasTexture(1024, 160, (c, w, h) => {
  c.fillStyle = '#d62839'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28);
  c.fillStyle = '#fff'; c.font = '400 104px "Lilita One", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DUCKA!', w / 2, h / 2 + 6);
  for (const s of [-1, 1]) for (const d of [250, 340, 430]) { c.beginPath(); c.moveTo(w / 2 + s * d - 26, 58); c.lineTo(w / 2 + s * d, 100); c.lineTo(w / 2 + s * d + 26, 58); c.lineWidth = 14; c.stroke(); }
});
const kinds = {
  log: { type: 'low', geo: build([
    [cyl, '#8a5a3c', [0, 0.38, 0], [0, 0, Math.PI / 2], [0.38, 7.3, 0.38]], ...[-1, 1].flatMap(s => [[cyl, '#e3bd8f', [s * 3.66, 0.38, 0], [0, 0, Math.PI / 2], [0.33, 0.04, 0.33]], [cyl, '#b98a5e', [s * 3.69, 0.38, 0], [0, 0, Math.PI / 2], [0.17, 0.04, 0.17]]]),
    [ball, '#ffffff', [-1.9, 0.7, 0], [0, 0, 0], [1.6, 0.16, 0.3]], [ball, '#ffffff', [1.3, 0.71, 0], [0, 0, 0], [2, 0.18, 0.31]], [cyl, '#7b4f34', [0.1, 0.7, 0.28], [0.8, 0, 0.3], [0.1, 0.55, 0.1]]]) },
  snowballs: { type: 'low', roll: true, geo: build([[ball, '#ffffff', [0, 0, 0], [0, 0, 0], [1, 1, 1], 1.25], ...[[0.6, 0.7, 0.3], [-0.5, 0.2, 0.8], [0.1, -0.8, 0.5], [-0.7, -0.4, -0.5], [0.5, 0.1, -0.85], [-0.1, 0.8, -0.55], [0.85, -0.45, 0.1]].map(p => [ball, '#a9cbe4', p.map(v => v * 0.9), [0, 0, 0], [0.24, 0.24, 0.24]])]) },
  sign: { type: 'high', sign: 'vinter', geo: build([...posts, [cyl, '#7a5238', [0, 3.25, 0], [0, 0, Math.PI / 2], [0.12, 8.3, 0.12]], [ball, '#ffffff', [0, 3.4, 0], [0, 0, 0], [3.6, 0.13, 0.2]], [box, '#7f1520', [0, 1.98, 0], [0, 0, 0], [7, 1.1, 0.16]],
    ...[-2.9, 2.9].map(x => [cyl, '#f1e3c8', [x, 2.9, 0], [0, 0, 0], [0.035, 0.8, 0.035]]), [ball, '#ffffff', [0, 2.55, 0], [0, 0, 0], [3.5, 0.1, 0.16]]]) },
  gifts: { type: 'high', geo: build([...posts, [cyl, '#f1e3c8', [0, 3.2, 0], [0, 0, Math.PI / 2], [0.045, 8.1, 0.045]],
    ...[-3, -1.8, -0.6, 0.6, 1.8, 3].flatMap((x, i) => { const y = 1.93 + (i % 2) * 0.12; return [[cyl, '#f1e3c8', [x, (y + 3.2) / 2, 0], [0, 0, 0], [0.03, 3.2 - y, 0.03]], ...giftParts(x, y, 0, 0.94, giftColors[i % 5], i * 0.35)]; })]) },
  snowman: { type: 'block', geo: build([[ball, '#ffffff', [0, 0.62, 0], [0, 0, 0], [0.86, 0.74, 0.86]], [ball, '#ffffff', [0, 1.55, 0], [0, 0, 0], [0.62, 0.56, 0.62]], [ball, '#ffffff', [0, 2.28, 0], [0, 0, 0], [0.45, 0.43, 0.45]],
    [cyl, '#d62839', [0, 1.98, 0], [0, 0, 0], [0.42, 0.17, 0.42]], [box, '#d62839', [0.22, 1.66, 0.5], [0.1, 0, 0.1], [0.18, 0.62, 0.1]], [cone, '#f2832b', [0, 2.27, 0.62], [Math.PI / 2, 0, 0], [0.09, 0.5, 0.09]],
    ...[-0.16, 0.16].map(x => [ball, '#12304f', [x, 2.4, 0.38], [0, 0, 0], [0.06, 0.06, 0.06]]), ...[1.4, 1.65].map(y => [ball, '#12304f', [0, y, 0.6], [0, 0, 0], [0.06, 0.06, 0.06]]),
    [cyl, '#12304f', [0, 2.65, 0], [0, 0, 0], [0.56, 0.06, 0.56]], [cyl, '#12304f', [0, 2.92, 0], [0, 0, 0], [0.36, 0.52, 0.36]], ...[-1, 1].map(s => [cyl, '#7a5238', [s * 0.86, 1.75, 0], [0, 0, s * -0.95], [0.04, 0.85, 0.04]])]) },
  giftTower: { type: 'block', geo: build([...giftParts(0, 0.78, 0, 1.56, giftColors[1], 0.12), ...giftParts(0.06, 2.12, 0, 1.12, giftColors[0], -0.25), ...giftParts(-0.04, 3.04, 0, 0.72, giftColors[2], 0.3)]) },
  iceWall: { type: 'block', geo: build([[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]].map(([i, j]) => [box, ['#8cc7e6', '#a7d6ee', '#76b7da'][(i + j * 2) % 3], [-0.5 + i + (j % 2 ? 0.08 : -0.05), 0.42 + j * 0.84, 0], [0, (i - 0.5) * 0.06, 0], [0.96, 0.8, 0.95]])
    .concat([[ball, '#ffffff', [0, 2.56, 0], [0, 0, 0], [1.05, 0.2, 0.55]]])) },
};
for (const k of Object.values(kinds)) k.miljo = 'vinter';
const jungle = makeJungle({ THREE, build, matte, box, ball, blob, cyl, cone, canvasTexture });
for (const [name, k] of Object.entries(jungle.kinds)) kinds[name] = { ...k, miljo: 'djungel' };
const signs = { vinter: () => signTexture, djungel: () => (signs.map ??= canvasTexture(1024, 160, paintSign)) };
const byType = t => Object.keys(kinds).filter(k => kinds[k].type === t && kinds[k].miljo === env.name);

/* Byter miljö: mark, bana, omgivning, partiklar och himmel. Djungeln byggs första gången den väljs. */
function setMiljo(name) {
  if (!CONFIG.miljo[name] || name === env.name) return;
  env.name = name; const j = name === 'djungel';
  chunks.forEach((c, i) => { if (!c.userData[name]) c.add(c.userData[name] = jungle.chunk(i, CHUNK, scatter)); for (const n in c.userData) c.userData[n].visible = n === name; });
  snowField.material.map = fieldTextures[name]; road.material.map = j ? jungleTexture : trackTexture;
  flakes.material.color.set(j ? '#fff09a' : '#ffffff'); flakes.material.size = j ? 0.1 : 0.13; flakes.geometry.setDrawRange(0, j ? 150 : 420);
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
  if (k.sign) { const f = new Mesh(new THREE.PlaneGeometry(6.9, 1.02), new THREE.MeshLambertMaterial({ map: signs[k.sign](), transparent: true })); g.userData.fade.push(f.material); const depth = k.sign === 'djungel' ? 0.26 : 0.09; f.position.set(0, 1.98, depth); const b = f.clone(); b.rotation.y = Math.PI; b.position.z = -depth; g.add(f, b); }
  g.userData.kind = kind; scene.add(g); return g;
}
const setFade = (o, v) => { for (const m of o.userData.fade) m.opacity = v; o.visible = v > 0.02; };
const giveBack = o => { setFade(o, 1); o.visible = false; pool[o.userData.kind].push(o); };

export { air, dot, canvasTexture, chunks, makeMatte, makePoints, env, setMiljo, THREE, V3, Color, Matrix4, Mesh, Group, renderer, scene, camera, sun, build, matte, box, ball, blob, cyl, burst, moveWorld, setTheme, updateTheme, kinds, byType, takeObstacle, giveBack, setFade };
