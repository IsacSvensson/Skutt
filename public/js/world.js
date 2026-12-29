/* Världen: banan, omgivningen och temat just nu, och förrådet av hinder. Ljuset och bilden ligger i grafik/. */
import { CONFIG } from './config.js';
import { mix, damp, calmMotion } from './util.js';
import { THEMES } from './teman.js';
import { makeWinter } from './vinter.js';
import { paintSign, makeJungle } from './djungel.js';
import { paintCandySign, makeCandy } from './godis.js';
import { paintGameSign, makeGame } from './tvspel.js';
import { fallersFor } from './fallande.js';
import { ditchesFor } from './diken.js';
import { paintMusicSign, makeMusic } from './musik.js';
import { paintSkateSign, makeSkate } from './skate.js';
import { paintHalloweenSign, makeHalloween } from './halloween.js';
import { paintPiste, paintStones, paintBiscuit, paintPixels, paintStreet, paintConcrete, paintCobbles, paintGround } from './bana.js';
import { air, makeMatte, rootPoints } from './grafik/yta.js';
import { renderer, scene, camera, hemi, sun, aimSun, bild, kvalitet } from './grafik/ritare.js';
import { THREE, V3, Color, Matrix4, Mesh, Group, build, blank, matte, rooted, box, ball, blob, cyl, dot, glowDot, canvasTexture, tiled, scatter, detailOf } from './grafik/bygg.js';
import { spray, systems, clearParticles } from './grafik/partiklar.js';
import { startSky, mixSky, turnSky, prepareSky, glare } from './grafik/kupol.js';
import { weather, weatherFor, moveWeather, setWeather } from './grafik/vader.js';

await document.fonts.load('104px "Lilita One"').catch(() => {});   // skylten DUCKA! ritas med typsnittet
scene.add(...systems); air.toSun.value.copy(glare);

/* Miljön just nu. Övriga egenskaper hämtas ur CONFIG.miljo. */
const env = { name: 'vinter', get sky() { return theme; }, get themes() { return CONFIG.miljo[this.name].themes; }, get start() { return CONFIG.miljo[this.name].start; }, get dust() { return CONFIG.miljo[this.name].dust; }, get ball() { return CONFIG.miljo[this.name].ball; } };
let theme = 'skymning', fading = 1, face = 0; const from = V3(...THEMES.skymning.from);
const themeFor = level => env.themes[Math.floor((level - 1) / 2) % env.themes.length];   // nytt tema varannan nivå
function setTheme(name) { if (name === theme) return; theme = name; fading = 0; startSky(name); weatherFor(env.name, name); }
/* Tonar mjukt till det valda temat på några sekunder */
const toward = (color, hex, k) => (k >= 1 ? color.set(hex) : color.lerp(shade.set(hex), k)), shade = new Color(), aim = V3();
function updateTheme(dt, facing = face) {
  if (fading >= 1 && facing === face) return;
  face = facing; if (fading < 1) {
    fading = Math.min(1, fading + dt / 4); const t = THEMES[theme], done = fading >= 1, k = done ? 1 : damp(1.2, dt), slide = (o, key, v) => { o[key] = mix(o[key], v, k); }, w = worlds[env.name];
    toward(scene.background, t.sky[4], k); toward(scene.fog.color, t.sky[4], k); toward(hemi.color, t.fill[0], k); toward(hemi.groundColor, t.fill[1], k); toward(sun.color, t.sun[0], k); slide(hemi, 'intensity', t.fill[2]); slide(sun, 'intensity', t.sun[1]);
    toward(air.rim.value, t.sky[2], k); toward(air.sky.value, t.sky[1], k); toward(air.horizon.value, t.sky[3], k); toward(air.ground.value, t.fill[1], k); toward(air.mist.value, t.mist, k); slide(air.haze, 'value', t.haze); slide(bild.look.wave, 'value', t.heat ? 0.7 : 0);
    bild.grade(t.grade, k); mixSky(t, k, fading); from.lerp(aim.set(...t.from), k); if (w?.rays) slide(w.rays, 'opacity', (t.rays ?? 0) * 0.24);
    if (done) { const list = env.themes; prepareSky(list[(list.indexOf(theme) + 1) % list.length]); }
  }
  if (!lamp) aimSun(from.toArray(aimed), face);
}
const aimed = [0, 0, 0]; let lamp = null;

/* Banan med tre filer, och en slät yta långt under marken som bara täcker glipor */
const under = new Mesh(new THREE.PlaneGeometry(300, 300, 24, 60), makeMatte({ vertexColors: false, hole: true }));   // rutorna är små för att marken böjs efter kamerans djup, även när den tittar från sidan
under.rotation.x = -Math.PI / 2; under.position.y = -0.9; scene.add(under);
const road = new Mesh(new THREE.PlaneGeometry(7.6, 200, 1, 60), makeMatte({ vertexColors: false, wet: 1, hole: true }));
road.rotation.x = -Math.PI / 2; road.position.z = -40; road.receiveShadow = true; scene.add(road);

/* Omgivningen byggs i fem lika långa sektioner som flyttas fram när de har passerat */
const CHUNK = 40, chunks = [];
for (let i = 0; i < 5; i++) { const hold = new Group(); hold.position.z = 20 - i * CHUNK; scene.add(hold); chunks.push(hold); }

/* Ett moln av damm eller gnistor. Världens egna dammfärger blir mjuka puffar med lite snö, löv eller strössel i, alla andra färger blir lysande gnistor.
   angle: kasta åt ett bestämt håll längs marken i stället för åt alla håll */
function burst(x, y, z, n, colors, power, angle = null) {
  const own = env.dust, dust = colors.filter(c => own.includes(c)), magic = colors.filter(c => !own.includes(c)), { puff, bits } = ENV[env.name].dust;
  const a = Math.round(n * dust.length / colors.length), b = n - a, flat = angle !== null;
  if (a) {
    const way = { x, y: y + 0.12, z, color: dust, area: flat ? 0.15 : 0.45, angle, flat };
    spray({ ...way, n: Math.ceil(a * 0.7), speed: flat ? power * 0.9 : [power * 0.15, power * 0.55], up: flat ? [0.5, 1.6] : [power * 0.1, power * 0.4], ...puff });
    if (a > 2 || Math.random() < 0.3) spray({ ...way, n: Math.ceil(a * 0.4), speed: [power * 0.3, power * 0.9], up: [power * 0.25, power * 0.7], ...bits });
  }
  if (b) spray({ x, y: y + 0.3, z, n: b, shape: ['blink', 'stjarna', 'prick'], color: magic, area: flat ? 0.1 : 0.4, speed: flat ? power : [power * 0.25, power * 0.8], up: flat ? [0.8, 2] : [power * 0.2, power * 0.6], angle, flat, size: [0.2, 0.03], life: 0.75, gravity: 7, drag: 1.4, spin: 4, glow: true });
}

/* Lånar ut scenen till något som har en helt egen omgivning: banan och världen göms och bara himlen är kvar. light = riktningen till solen. Utan light kommer allt tillbaka. */
function borrow(light = null) { lamp = light; road.visible = under.visible = !light; for (const c of chunks) c.visible = !light; light ? aimSun(light) : aimSun(from.toArray(aimed), face); }

let way = 0;
/* Flyttar allt utom figuren mot kameran */
function moveWorld(dist, dt) {
  air.time.value += dt; air.way.value += dist; way = (way + dist) % 6000; const now = worlds[env.name];
  // Långa mjuka svängar. De är så svaga nära figuren att filerna alltid går att läsa av.
  air.bend.value.x = calmMotion.matches ? 0 : 0.00034 * Math.sin(way * Math.PI / 150) + 0.0002 * Math.sin(way * Math.PI / 60 + 1);
  turnSky(dt, air.bend.value.x, dist); moveWeather(dt);
  const own = ENV[env.name].road, look = road.material.userData; look.wet.value = Math.max(own.wet, weather.wet); look.gloss.value = Math.max(own.gloss, 0.62 * weather.wet);     // vägen blir blöt när det regnar och torkar efteråt
  if (now.water) now.water.offset.y = (air.time.value * 0.45) % 1;
  for (const c of chunks) { const u = c.userData[env.name].userData; u.tick(air.time.value); u.far(-c.position.z - CHUNK); }
  const tex = road.material.map; tex.offset.y = (tex.offset.y + dist / 7.6) % 1;
  for (const g of chunks) { g.position.z += dist; if (g.position.z > 60) g.position.z -= CHUNK * chunks.length; }
}

/* Markens höjd bredvid banan där den är just nu, för djur och tåg som rör sig genom världen */
const groundAt = (x, z) => { for (const c of chunks) { const at = z - c.position.z; if (at >= 0 && at < CHUNK) return c.userData[env.name].userData.y(x, at); } return 0; };

/* ---------- Hinder ---------- */
/* type:  low = hoppa, high = ducka, block = kliv åt sidan
   Låga och höga hinder täcker alla tre filerna, så att de inte går att smita förbi. */
const paintSnowSign = (c, w, h) => {
  c.fillStyle = '#d62839'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28);
  c.fillStyle = '#fff'; c.font = '400 104px "Lilita One", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DUCKA!', w / 2, h / 2 + 6);
  for (const s of [-1, 1]) for (const d of [250, 340, 430]) { c.beginPath(); c.moveTo(w / 2 + s * d - 26, 58); c.lineTo(w / 2 + s * d, 100); c.lineTo(w / 2 + s * d + 26, 58); c.lineWidth = 14; c.stroke(); }
};
const kinds = {}, worlds = {};
/* Allt som skiljer miljöerna åt utseendemässigt. Teman och regler finns i CONFIG.miljo, himlar och ljus i teman.js.
   road = banans yta: gloss = blankhet, glint = hur mycket den gnistrar, wet = speglar himlen. dust = det som yr när man springer, landar och krockar. */
const PUFF = { shape: 'moln', size: [0.14, 0.46], life: 0.6, gravity: 1.6, drag: 2.4, spin: 1.5, alpha: 0.85 }, BITS = { size: [0.075, 0.045], life: 0.8, gravity: 9, drag: 0.8, spin: 9 };
const ENV = {
  vinter: { make: makeWinter, path: paintPiste, sign: paintSnowSign, under: '#dbe8f4', gloss: 0.1, glitter: 1, road: { gloss: 0.16, glint: 1, wet: 0 }, ground: { gloss: 0.05, glint: 1 }, dust: { puff: PUFF, bits: { ...BITS, shape: ['prick', 'flinga'] } } },
  djungel: { make: makeJungle, path: paintStones, sign: paintSign, under: '#5d9a45', gloss: 0.12, glitter: 0, road: { gloss: 0.08, glint: 0, wet: 0 }, ground: { gloss: 0, glint: 0 }, dust: { puff: PUFF, bits: { ...BITS, shape: 'lov', size: [0.1, 0.07], gravity: 5 } } },
  godis: { make: makeCandy, path: paintBiscuit, sign: paintCandySign, under: '#f7b6d2', gloss: 0.42, glitter: 0.7, road: { gloss: 0.3, glint: 0.4, wet: 0 }, ground: { gloss: 0.12, glint: 1 }, dust: { puff: PUFF, bits: { ...BITS, shape: ['strossel', 'prick'] } } },
  spel: { make: makeGame, path: paintPixels, sign: paintGameSign, under: '#5cb548', gloss: 0.3, glitter: 0, road: { gloss: 0.3, glint: 0, wet: 0 }, ground: { gloss: 0.05, glint: 0 }, dust: { puff: { ...PUFF, shape: 'ruta', size: [0.16, 0.05], gravity: 7, spin: 0 }, bits: { ...BITS, shape: 'ruta', spin: 0 } } },
  musik: { make: makeMusic, path: paintStreet, sign: paintMusicSign, under: '#4d9a94', gloss: 0.26, glitter: 0, road: { gloss: 0.55, glint: 0, wet: 0.5 }, ground: { gloss: 0.04, glint: 0 }, dust: { puff: PUFF, bits: { ...BITS, shape: 'not', size: [0.12, 0.07], gravity: 3 } } },
  skate: { make: makeSkate, path: paintConcrete, sign: paintSkateSign, under: '#2fc0c8', gloss: 0.3, glitter: 0, road: { gloss: 0.2, glint: 0, wet: 0 }, ground: { gloss: 0.03, glint: 0.25 }, dust: { puff: PUFF, bits: { ...BITS, shape: ['prick', 'stjarna'], size: [0.09, 0.05] } } },
  halloween: { make: makeHalloween, path: paintCobbles, sign: paintHalloweenSign, under: '#4a4648', gloss: 0.16, glitter: 0, road: { gloss: 0.42, glint: 0, wet: 0.28 }, ground: { gloss: 0.03, glint: 0 }, dust: { puff: PUFF, bits: { ...BITS, shape: ['fladdermus', 'lov'], size: [0.16, 0.1], gravity: 1.5, spin: 2 } } },
};
/* En miljö byggs första gången den väljs */
function makeWorld(name) {
  const E = ENV[name], ground = makeMatte({ map: tiled(512, (c, w, h) => paintGround(c, w, h, name), 1), gloss: E.ground.gloss, glitter: E.ground.glint, hole: true });
  // Ljussken kring lyktor och fönster, alla i en sektion ritas på en gång
  const halo = (list, color, size) => { const g = new THREE.BufferGeometry().setFromPoints(list), p = new THREE.Points(g, rootPoints(new THREE.PointsMaterial({ size, map: glowDot, color, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))); p.renderOrder = 3; return p; };
  const w = worlds[name] = E.make({ build: (parts, shade) => build(parts, shade, E.gloss), blank, matte: rooted, free: matte, scatter, ground, halo, canvasTexture, box, ball, blob, cyl });
  w.path = tiled(1024, (c, W, H) => E.path(c, W, H, CONFIG.laneX)); w.path.repeat.set(1, 200 / 7.6);
  for (const [id, k] of Object.entries({ ...w.kinds, ...ditchesFor(name, build), ...fallersFor(name, build) })) kinds[id] = { ...k, miljo: name };
  chunks.forEach((c, i) => { const g = w.chunk(i); c.add(c.userData[name] = g); g.userData.far = detailOf(g); g.userData.far(-c.position.z - CHUNK); });
}
const signs = {}, signFor = name => (signs[name] ??= canvasTexture(1024, 160, ENV[name].sign));
const byType = t => Object.keys(kinds).filter(k => kinds[k].type === t && kinds[k].miljo === env.name && !kinds[k].boss);

/* Byter miljö: mark, bana, omgivning, partiklar och himmel */
function setMiljo(name) {
  if (!CONFIG.miljo[name] || (name === env.name && worlds[name])) return;
  if (!worlds[name]) makeWorld(name);
  env.name = name;
  for (const c of chunks) for (const n in c.userData) c.userData[n].visible = n === name;
  const first = !road.material.map, m = road.material; m.map = m.bumpMap = worlds[name].path; m.bumpScale = 2.2; if (first) m.needsUpdate = true; under.material.color.set(ENV[name].under);
  m.userData.gloss.value = ENV[name].road.gloss; m.userData.glint.value = ENV[name].road.glint; m.userData.wet.value = ENV[name].road.wet; air.glitter.value = ENV[name].glitter; clearParticles(); setWeather(null);
  theme = env.start; startSky(theme, true); weatherFor(name, theme); fading = 0.9999; updateTheme(1); moveWeather(0, true);   // direkt, utan att tona
}

/* Ett förråd per hindersort, så att modeller återanvänds i stället för att skapas nya */
const pool = {}, signShape = new THREE.PlaneGeometry(6.9, 1.02);
function takeObstacle(kind) {
  const free = (pool[kind] ??= []).pop();
  if (free) { free.visible = true; return free; }
  const g = new Group(), k = kinds[kind], gate = k.type === 'high', own = gate ? makeMatte({ fade: true }) : matte;   // portar tonas bort var för sig
  g.userData.fade = gate ? [own.userData.fade] : [];
  const add = (x, s = 1, y = 0) => { const m = new Mesh(k.geo, own); m.position.set(x, y, 0); m.scale.setScalar(s); m.castShadow = true; g.add(m); };
  if (k.make) g.add(...k.make(own)); else if (k.roll) CONFIG.laneX.forEach(x => add(x, 0.6, 0.58)); else add(0);
  if (k.sign) { const f = new Mesh(signShape, makeMatte({ vertexColors: false, map: signFor(k.sign), fade: true, gloss: 0.25 })); g.userData.fade.push(f.material.userData.fade); const depth = k.signDepth ?? (k.sign === 'djungel' ? 0.26 : 0.1); f.position.set(0, 1.98, depth); const b = f.clone(); b.rotation.y = Math.PI; b.position.z = -depth; g.add(f, b); }
  g.userData.far = detailOf(g); g.userData.kind = kind; scene.add(g); return g;
}
const setFade = (o, v) => { for (const f of o.userData.fade) f.value = v; o.visible = v > 0.02; };
const giveBack = o => { setFade(o, 1); o.visible = false; pool[o.userData.kind].push(o); };

export { air, dot, canvasTexture, chunks, makeMatte, env, setMiljo, THREE, V3, Color, Matrix4, Mesh, Group, renderer, scene, camera, sun, build, blank, matte, box, ball, blob, cyl, burst, moveWorld, groundAt, setTheme, themeFor, updateTheme, borrow, kinds, byType, takeObstacle, giveBack, setFade, setWeather, worlds, bild, kvalitet };
