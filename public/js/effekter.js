/* Atmosfär och spelkänsla: norrsken, fåglar, rök, moln, skärvor och figurens markskugga.
   Allt här är bara för ögat. Reglerna finns i game.js och rules.js. */
import { CONFIG } from './config.js';
import { fall } from './rules.js';
import { clamp, damp, pick, calmMotion } from './util.js';
import { THREE, Mesh, Color, scene, env, air, dot, canvasTexture, build, makeMatte, burst, chunks, kinds } from './world.js';
import { lump } from './former.js';
import { spray } from './grafik/partiklar.js';
import { gustBy } from './grafik/vader.js';
import { updateTracks } from './spar.js';

const P = Math.PI, tone = new Color();

/* ---------- Norrsken som rör sig, bara under norrskenshimlen ---------- */
const aurora = new Mesh(new THREE.CylinderGeometry(134, 134, 62, 48, 1, true, Math.PI * 0.6, Math.PI * 0.8), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { uTime: air.time, uOn: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vUv; uniform float uTime, uOn;
    float band(float base, float s, float w){ float x = vUv.x * 26.; float y = vUv.y - base - .09 * sin(x * .55 + uTime * .22 + s) - .04 * sin(x * 1.7 - uTime * .35 + s);
      float rays = .6 + .4 * sin(x * 7. + sin(x * 2. + uTime * .5) * 2. + s); return smoothstep(-.03, .02, y) * exp(-max(y, 0.) * w) * rays; }
    void main(){ vec3 c = band(.2, 0., 6.) * vec3(.16, 1., .55) + band(.34, 2., 7.) * vec3(.15, .75, .95) * .75 + band(.46, 4.4, 8.) * vec3(.75, .35, 1.) * .7;
      float a = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c / max(a, .001), min(1., a) * smoothstep(0., .12, vUv.x) * smoothstep(1., .88, vUv.x) * uOn * .8); }` }));
aurora.position.y = 46; aurora.renderOrder = -8; aurora.visible = false; aurora.frustumCulled = false; scene.add(aurora);

/* ---------- En fågelflock som kretsar framför spelaren. Vingslagen görs på grafikkortet. ---------- */
const birds = (() => {
  const feather = s => { const f = new THREE.Shape(); f.moveTo(0, -0.24); f.quadraticCurveTo(0.6 * s, -0.42, 1.25 * s, 0.02); f.quadraticCurveTo(0.6 * s, 0.06, 0, 0.26); const g = new THREE.ExtrudeGeometry(f, { depth: 0.03, bevelEnabled: false, curveSegments: 5 }); return g.rotateX(P / 2); };
  const geo = build([[lump([[0, 0, 0.05, 0.17], [0, 0.03, -0.24, 0.13], [0, -0.01, 0.34, 0.08]], { k: 0.16, detail: 4 }), '#ffffff'], [feather(1), '#e6e6ee'], [feather(-1), '#e6e6ee'], [new THREE.ConeGeometry(0.05, 0.18, 6), '#ffb84a', [0, 0.02, -0.43], [-P / 2, 0, 0]], [new THREE.ConeGeometry(0.15, 0.36, 3), '#d8d8e2', [0, 0.02, 0.5], [-P / 2, 0, 0], [1, 1, 0.25]]], 'ingen');
  const m = new THREE.InstancedMesh(geo, makeMatte({ flap: true, side: THREE.DoubleSide }), 8); m.frustumCulled = false; scene.add(m); return m;
})(), at = new THREE.Object3D();
const BIRDS = { vinter: ['#66809a', '#8aa2b8'], djungel: ['#ff5a48', '#35b6ea', '#ffc62e'], godis: ['#ff8fbc', '#7ad8ff', '#ffe066', '#c0a4ff'], spel: ['#ff5f86', '#8a7af0', '#2fc8ba', '#ff9f40'], musik: ['#a8b0c8', '#c8cede', '#8890aa'], skate: ['#ffffff', '#f0f4f8', '#ff9fc0'], halloween: ['#3a2a4a', '#4a3a52', '#2a2036'] };
let birdsFor = '';
function moveBirds(t) {
  if (birdsFor !== env.name) { birdsFor = env.name; for (let i = 0; i < 8; i++) birds.setColorAt(i, tone.set(BIRDS[env.name][i % BIRDS[env.name].length])); birds.instanceColor.needsUpdate = true; }
  for (let i = 0; i < 8; i++) {   // en liggande åtta långt fram, i lös formation
    const a = t * 0.2 + i * 0.1 + (i % 2) * 0.05, dx = Math.cos(a) * 32, dz = -Math.sin(a * 2) * 26;
    at.position.set(Math.sin(a) * 32 + (i % 3) * 1.6, 15.5 + (i % 4) * 1.3 + Math.sin(t * 0.6 + i) * 0.9, -62 + Math.cos(a * 2) * 13 + (i % 3) * 2); at.rotation.set(0, Math.atan2(-dx, -dz), -0.35 * Math.sin(a) * Math.sign(Math.cos(a) || 1)); at.scale.setScalar(1.05); at.updateMatrix(); birds.setMatrixAt(i, at.matrix);
  }
  birds.instanceMatrix.needsUpdate = true;
}

/* ---------- Skorstensrök, dimma vid vattenfall, vulkanrök, och molnen när man flyger ---------- */
const SMOKE = {
  spel: { every: 0.42, shape: 'moln', color: ['#8d8494', '#6f6678', '#a89aa8'], size: [1.6, 5.4], life: 5, up: [2.2, 3], speed: 0.4, dir: [1, 0, 0], gravity: 0, area: 0.8, alpha: 0.7 },
  djungel: { every: 0.3, shape: 'moln', color: '#f2fffa', size: [0.7, 2.6], life: 2.6, up: [0.4, 1], speed: [0.6, 1.4], gravity: 0, drag: 0.6, area: 1.4, alpha: 0.5 },
  annat: { every: 0.5, shape: 'moln', color: '#ffffff', size: [0.35, 1.35], life: 4, up: [1, 1.5], speed: 0.15, dir: [0.35, 0, 0], gravity: -0.05, area: 0.12, alpha: 0.6 },
};
const wait = chunks.map((_, i) => i * 0.13); let nextCloud = 0;
function moveSmoke(dt) {
  const S = SMOKE[env.name] ?? SMOKE.annat;
  chunks.forEach((c, i) => {
    const s = c.userData[env.name]?.userData.smoke, z = s && c.position.z + s.z; if (!s || z > 6 || z < -105 || (wait[i] -= dt) > 0) return;
    wait[i] = S.every; spray({ ...S, x: s.x, y: s.y, z, n: 1, spin: 0.5 });
  });
}
function moveClouds(dt, fly) {
  if (fly < 0.05 || (nextCloud -= dt) > 0) return; nextCloud = 0.11 / fly;
  spray({ x: pick([-1, 1]) * (4 + Math.random() * 11), y: 0.6 + Math.random() * 6.5, z: -62 - Math.random() * 12, n: 1, shape: 'moln', color: '#ffffff', size: [3.4, 4.6], life: 4.5, speed: 0, gravity: 0, area: 0, alpha: 0.72, spin: 0.12 });
}

/* ---------- Skärvor av hinder som går sönder, i hindrets egna färger ---------- */
const N = 70, chips = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), makeMatte(), N), bits = Array.from({ length: N }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, s: 0, r: 0, spin: 0 })); let bitAt = 0;
{ const n = chips.geometry.attributes.position.count; chips.geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array(n * 3).fill(1), 3)); for (let i = 0; i < N; i++) chips.setColorAt(i, new Color('#fff')); }
chips.frustumCulled = chips.visible = false; scene.add(chips);
export function shatter(o, n = 14, power = 6, forward = 0, size = 1) {
  const colors = kinds[o.userData.kind].geo.attributes.color, wide = kinds[o.userData.kind].type === 'block' ? 1.3 : 6;
  for (let i = 0; i < n; i++, bitAt = (bitAt + 1) % N) {
    Object.assign(bits[bitAt], { x: o.position.x + (Math.random() - 0.5) * wide, y: 0.3 + Math.random() * 1.6, z: o.position.z, vx: (Math.random() - 0.5) * power * 1.5, vy: (0.5 + Math.random()) * power, vz: -Math.random() * power - forward, s: (0.07 + Math.random() * 0.12) * size, r: Math.random() * 6, spin: 4 + Math.random() * 9 });
    const k = Math.floor(Math.random() * colors.count); chips.setColorAt(bitAt, tone.setRGB(colors.getX(k), colors.getY(k), colors.getZ(k)));
  }
  chips.instanceColor.needsUpdate = chips.visible = true;
}
function moveBits(dt, dist) {
  if (!chips.visible) return; let left = 0;
  for (let i = 0; i < N; i++) {
    const b = bits[i];
    if (b.s > 0) {
      b.vy -= 15 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt + dist * 0.6; b.r += b.spin * dt;
      if (b.y < b.s && b.vy < 0) { b.vy *= -0.4; b.vx *= 0.6; b.y = b.s; b.s -= 0.04; }                   // studsar och krymper bort
      b.s -= dt * 0.05; if (b.s < 0.03 || b.z > 2.5) b.s = 0; else left++;
    }
    at.position.set(b.x, b.s > 0 ? b.y : -99, b.z); at.rotation.set(b.r, b.r, 0); at.scale.setScalar(Math.max(0.001, b.s)); at.updateMatrix(); chips.setMatrixAt(i, at.matrix);
  }
  chips.instanceMatrix.needsUpdate = true; chips.visible = left > 0;
}

/* Konfetti som singlar ned runt figuren */
export function confetti(x = 0, n = 24, z = 0) { spray({ x, y: 4.6, z, n, shape: ['konfetti', 'konfetti', 'stjarna'], color: ['#ff5a6e', '#ffd23f', '#4fc3f7', '#7ed957', '#b58cff', '#ffffff'], area: 3.4, speed: 0.7, up: [-0.6, 0.6], size: [0.13, 0.1], life: 3.4, gravity: 1.5, drag: 0.9, spin: 7 }); }

/* Mjuk skugga rakt under figuren. Den krymper med höjden, så att hoppet blir lätt att läsa av. */
const under = new Mesh(new THREE.PlaneGeometry(1.6, 1.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dot, color: '#0c2338', transparent: true, depthWrite: false })); under.position.y = 0.02; scene.add(under);

/* Ett moln där något på vägen just försvann */
export function poof(x, z) { spray({ x, y: 0.8, z, n: 4, shape: 'moln', color: ['#ffffff', '#fffaf0', env.dust[0]], area: 0.75, speed: 1.4, up: [0.6, 2], size: [0.7, 1.5], life: 0.6, gravity: -0.4, drag: 2, spin: 1, alpha: 0.75 }); spray({ x, y: 0.8, z, n: 3, shape: 'blink', color: '#ffffff', area: 0.9, speed: 1.4, up: 1.2, size: [0.5, 0.05], life: 0.5, gravity: 0, glow: true }); }
/* Ett plask i ett dike: droppar som sprutar upp, ett litet moln och en ring på ytan. colors = dikets färger. */
export function plask(x, z, colors, k = 1) {
  spray({ x, y: 0.1, z, n: 30 * k, shape: 'droppe', color: colors, area: 0.5, speed: [0.8, 2.8], up: [3.2, 7.4], size: [0.19, 0.09], life: 0.85, gravity: 15, stretch: 0.12 }); spray({ x, y: 0.3, z, n: 6, shape: 'moln', color: colors, area: 0.5, speed: 1, up: [1, 2.4], size: [0.4, 1], life: 0.5, gravity: 2, drag: 1.5, alpha: 0.55 }); shock(x, z, 2.6 * k, colors[0], 0.5);
}
/* En krans av snö eller damm längs marken */
export function ring(x, colors, n = 18, power = 4, z = 0) { for (let i = 0; i < n; i++) burst(x, 0, z, 1, colors, power, i / n * P * 2); }

/* En tryckvåg som rullar ut över marken från x, z. Tre räcker, de används om vartannat. */
const waves = Array.from({ length: 3 }, () => { const m = new Mesh(new THREE.TorusGeometry(1, 0.05, 6, 72).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })); m.visible = false; m.renderOrder = 2; m.userData.t = 1; scene.add(m); return m; }); let waveAt = 0;
export function shock(x = 0, z = 0, reach = 12, color = '#ffffff', time = 0.55) { const m = waves[waveAt = (waveAt + 1) % waves.length]; m.position.set(x, 0.05, z); m.material.color.set(color); Object.assign(m.userData, { t: 0, reach, time }); }
function moveWaves(dt, dist) {
  for (const m of waves) { const u = m.userData; if (u.t >= 1) { m.visible = false; continue; } u.t = Math.min(1, u.t + dt / u.time); const r = 0.4 + u.reach * (1 - (1 - u.t) ** 2); m.visible = true; m.scale.set(r, 5 + 9 * u.t, r); m.position.z += dist * 0.5; m.material.opacity = 0.75 * (1 - u.t) ** 1.2; }
}

/* Gröna pilar på marken i den fria filen, så att signalen också finns i själva banan */
const arrows = canvasTexture(128, 128, (c, w, h) => { c.lineJoin = c.lineCap = 'round'; for (const [col, lw] of [['#ffffff', 42], ['#12984f', 28]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(24, 92); c.lineTo(64, 40); c.lineTo(104, 92); c.stroke(); } }); arrows.wrapT = THREE.RepeatWrapping;
const guide = new Mesh(new THREE.PlaneGeometry(1.7, 1, 1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: arrows, transparent: true, opacity: 0, depthWrite: false })); guide.position.y = 0.03; scene.add(guide);
function drawGuide(dt, cue, speed) {
  const on = cue?.lane != null && cue.guide !== false, m = guide.material; m.opacity += ((on ? 0.95 : 0) - m.opacity) * damp(on ? 9 : 16, dt); guide.visible = m.opacity > 0.03;
  if (!on) return;
  const long = clamp(speed, 9, 24); arrows.repeat.y = long / 3.6; guide.scale.z = long; guide.position.x = CONFIG.laneX[cue.lane]; guide.position.z = Math.min(cue.id.z + long / 2 + 1, 2); arrows.offset.y = -(air.time.value * 1.2) % 1;
}

/* Skuggan under det som faller. Ringen visar platsen direkt, och den mörka fläcken växer tills saken landar.
   Ringen är röd med vit och mörk kant, så att den syns både på snö, på våfflor och på natten. */
const target = canvasTexture(256, 256, c => { for (const [r, w, k] of [[100, 50, 'rgba(24,20,44,.8)'], [100, 40, '#ffffff'], [100, 26, '#ff4b2b']]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.arc(128, 128, r, 0, 7); c.stroke(); } });
const flat = new THREE.PlaneGeometry(1, 1, 1, 4).rotateX(-Math.PI / 2), shade = canvasTexture(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(12,10,34,.95)'); g.addColorStop(0.72, 'rgba(12,10,34,.85)'); g.addColorStop(1, 'rgba(12,10,34,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
export const spots = Array.from({ length: 6 }, () => { const make = (map, y, order) => { const m = new Mesh(flat, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false })); m.position.y = y; m.renderOrder = order; m.visible = false; scene.add(m); return m; }; return { dark: make(shade, 0.032, 1), ring: make(target, 0.045, 2) }; });
function drawSpots(game) {
  let n = 0;
  for (const r of game.rows) if (r.falls) for (const o of r.items) {
    const f = fall(-r.z / game.speed, r.cue, o.userData.order); if (f.shadow <= 0 || n >= spots.length || (f.down && (r.done || f.since > 0.35))) continue;
    const { dark, ring } = spots[n++], z = r.z - o.userData.back, gone = f.down ? 1 - f.since / 0.35 : 1, beat = calmMotion.matches ? 0 : Math.sin(air.time.value * (7 + 9 * f.shadow));
    dark.visible = ring.visible = true; dark.position.x = ring.position.x = o.userData.x; dark.position.z = ring.position.z = z;
    // Utdragna längs banan, så att de ser runda ut från kameran även på håll
    dark.scale.setScalar(0.9 + 1.4 * f.shadow); dark.scale.z *= 1.5; dark.material.opacity = (0.6 + 0.35 * f.shadow) * gone;
    ring.scale.setScalar((2.5 + 0.16 * beat) * (f.down ? 1 + f.since : 1)); ring.scale.z *= 1.5; ring.material.opacity = Math.min(1, f.shadow * 6) * (0.85 + 0.15 * beat) * gone;
  }
  for (; n < spots.length; n++) spots[n].dark.visible = spots[n].ring.visible = false;
}

export function updateEffects(dt, game, player, dist, cue) {
  drawGuide(dt, cue, game.speed); moveWaves(dt, dist); drawSpots(game); updateTracks(dt, game, player, dist);
  const t = air.time.value, want = env.sky === 'norrsken' ? 1 : 0, on = aurora.material.uniforms.uOn;
  on.value += (want - on.value) * damp(0.8, dt); aurora.visible = on.value > 0.02;
  // Träden skakar när den stora bollen rullar förbi
  gustBy(game.power?.name === 'snoboll' ? 2.2 : Math.min(1, (game.ride?.boost ?? 0) / 20));
  moveBirds(t); moveSmoke(dt); moveClouds(dt, player.fly); moveBits(dt, dist);
  const high = clamp(player.y / 4, 0, 1); under.position.x = player.x; under.scale.setScalar((1 - high * 0.45) * player.size * player.grow); under.material.opacity = 0.42 * (1 - high * 0.65);
}
