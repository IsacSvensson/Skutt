/* Atmosfär och spelkänsla: norrsken, fåglar, rök, moln, skärvor och figurens markskugga.
   Allt här är bara för ögat. Reglerna finns i game.js och rules.js. */
import { CONFIG } from './config.js';
import { fall } from './rules.js';
import { clamp, damp, pick, calmMotion } from './util.js';
import { THREE, Mesh, Color, scene, env, air, dot, canvasTexture, makeMatte, makePoints, burst, chunks, kinds } from './world.js';

/* ---------- Norrsken som rör sig, bara under norrskenshimlen ---------- */
const aurora = new Mesh(new THREE.CylinderGeometry(134, 134, 62, 48, 1, true, Math.PI * 0.6, Math.PI * 0.8), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { uTime: air.time, uOn: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vUv; uniform float uTime, uOn;
    float band(float base, float s, float w){ float x = vUv.x * 26.; float y = vUv.y - base - .09 * sin(x * .55 + uTime * .22 + s) - .04 * sin(x * 1.7 - uTime * .35 + s);
      float rays = .6 + .4 * sin(x * 7. + sin(x * 2. + uTime * .5) * 2. + s); return smoothstep(-.03, .02, y) * exp(-max(y, 0.) * w) * rays; }
    void main(){ vec3 c = band(.22, 0., 7.) * vec3(.2, 1., .6) + band(.36, 2., 8.) * vec3(.2, .8, .9) * .7 + band(.48, 4.4, 9.) * vec3(.65, .4, 1.) * .6;
      gl_FragColor = vec4(c * smoothstep(0., .12, vUv.x) * smoothstep(1., .88, vUv.x), uOn * .62); }` }));
aurora.position.y = 46; aurora.renderOrder = -8; aurora.visible = false; aurora.frustumCulled = false; scene.add(aurora);

/* ---------- En fågelflock som kretsar framför spelaren. Vingslagen görs på grafikkortet. ---------- */
const wing = new THREE.BufferGeometry();
wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, -1, 0, 0.15, 0, 0, 0.25, 0, 0, -0.35, 0, 0, 0.25, 1, 0, 0.15, -0.1, 0, 0.2, 0.1, 0, 0.2, 0, 0, -0.65], 3));
wing.setAttribute('normal', new THREE.Float32BufferAttribute(Array(9).fill([0, 1, 0]).flat(), 3)); wing.setAttribute('color', new THREE.Float32BufferAttribute(Array(27).fill(1), 3));
const birds = new THREE.InstancedMesh(wing, makeMatte({ flap: true, side: THREE.DoubleSide }), 8), at = new THREE.Object3D(); birds.frustumCulled = false; scene.add(birds);
const BIRDS = { vinter: ['#33475a'], djungel: ['#e2483d', '#2f9fd0', '#f2b632'], godis: ['#ff7fb0', '#6fcdf2', '#ffd84f', '#b497ff'], spel: ['#c9476a', '#6a5cd0', '#1f9f93', '#ff8a2e'], musik: ['#7f869c', '#a4abc0', '#5f667e'] };
let birdsFor = '';
function moveBirds(t) {
  if (birdsFor !== env.name) { birdsFor = env.name; for (let i = 0; i < 8; i++) birds.setColorAt(i, new Color(BIRDS[env.name][i % BIRDS[env.name].length])); birds.instanceColor.needsUpdate = true; }
  for (let i = 0; i < 8; i++) {
    const a = t * 0.22 + i * 0.16 + (i % 2) * 0.05, x = Math.sin(a) * 26, z = -44 + Math.cos(a * 2) * 13;
    at.position.set(x, 13 + (i % 3) * 1.1 + Math.sin(t * 0.7 + i) * 0.8, z); at.rotation.set(0, Math.atan2(-Math.cos(a) * 26, Math.sin(a * 2) * 26), 0); at.scale.setScalar(0.95); at.updateMatrix(); birds.setMatrixAt(i, at.matrix);
  }
  birds.instanceMatrix.needsUpdate = true;
}

/* ---------- Skorstensrök, dimma vid vattenfall och moln när man flyger ---------- */
const PUFFS = 8, smoke = makePoints(5 * PUFFS, 1.5); smoke.material.opacity = 0.42;
const clouds = makePoints(16, 5.5); clouds.material.opacity = 0.5; clouds.visible = false;
const sky = Array.from({ length: 16 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (3 + Math.random() * 9), y: 2.5 + Math.random() * 5, z: -i * 6 }));
function moveSmoke(t) {
  const p = smoke.geometry.attributes.position, ash = env.name === 'spel'; smoke.material.size = ash ? 5 : 1.5; smoke.material.color.set(ash ? '#8d8494' : '#ffffff');   // vulkanens rök är större och mörkare
  chunks.forEach((c, i) => { const s = c.userData[env.name]?.userData.smoke; for (let j = 0; j < PUFFS; j++) {
    const k = (t * 0.16 + j / PUFFS + i * 0.3) % 1, mist = env.name === 'djungel';
    if (s) p.setXYZ(i * PUFFS + j, s.x + (mist ? Math.sin(j * 2.4) * 2.2 * k : k * (ash ? 5 : 1.4) + Math.sin(k * 6 + j) * (ash ? 0.9 : 0.2)), s.y + k * (mist ? 1.6 : ash ? 9 : 4.2), c.position.z + s.z + (mist ? Math.cos(j * 2.4) * 2 * k : 0)); else p.setY(i * PUFFS + j, -99);
  } });
  p.needsUpdate = true;
}

/* ---------- Skärvor av hinder som går sönder, i hindrets egna färger ---------- */
const N = 70, chips = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), makeMatte(), N), bits = Array.from({ length: N }, () => ({ y: -99, s: 0 })); let bitAt = 0;
{ const n = chips.geometry.attributes.position.count; chips.geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array(n * 3).fill(1), 3)); for (let i = 0; i < N; i++) chips.setColorAt(i, new Color('#fff')); }
chips.frustumCulled = false; scene.add(chips);
const tone = new Color();
export function shatter(o, n = 14, power = 6, forward = 0) {
  const colors = kinds[o.userData.kind].geo.attributes.color, wide = kinds[o.userData.kind].type === 'block' ? 1.3 : 6;
  for (let i = 0; i < n; i++, bitAt = (bitAt + 1) % N) {
    Object.assign(bits[bitAt], { x: o.position.x + (Math.random() - 0.5) * wide, y: 0.3 + Math.random() * 1.6, z: o.position.z, vx: (Math.random() - 0.5) * power * 1.5, vy: (0.5 + Math.random()) * power, vz: -Math.random() * power - forward, s: 0.07 + Math.random() * 0.12, r: Math.random() * 6, spin: 4 + Math.random() * 9 });
    chips.setColorAt(bitAt, tone.fromBufferAttribute(colors, Math.floor(Math.random() * colors.count)));
  }
  chips.instanceColor.needsUpdate = true;
}
function moveBits(dt, dist) {
  bits.forEach((b, i) => {
    if (b.s > 0) {
      b.vy -= 15 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt + dist * 0.6; b.r += b.spin * dt;
      if (b.y < b.s && b.vy < 0) { b.vy *= -0.4; b.vx *= 0.6; b.y = b.s; b.s -= 0.04; }                   // studsar och krymper bort
      b.s -= dt * 0.05; if (b.s < 0.03 || b.z > 2.5) b.s = 0;
    }
    at.position.set(b.x ?? 0, b.s > 0 ? b.y : -99, b.z ?? 0); at.rotation.set(b.r ?? 0, b.r ?? 0, 0); at.scale.setScalar(Math.max(0.001, b.s)); at.updateMatrix(); chips.setMatrixAt(i, at.matrix);
  });
  chips.instanceMatrix.needsUpdate = true;
}

/* Mjuk skugga rakt under figuren. Den krymper med höjden, så att hoppet blir lätt att läsa av. */
const under = new Mesh(new THREE.PlaneGeometry(1.6, 1.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dot, color: '#0c2338', transparent: true, depthWrite: false })); under.position.y = 0.02; scene.add(under);

/* En krans av snö eller damm längs marken */
export function ring(x, colors, n = 18, power = 4) { for (let i = 0; i < n; i++) burst(x, 0, 0, 1, colors, power, i / n * Math.PI * 2); }

/* Gröna pilar på marken i den fria filen, så att signalen också finns i själva banan */
const arrows = canvasTexture(128, 128, (c, w, h) => { c.lineJoin = c.lineCap = 'round'; for (const [col, lw] of [['#ffffff', 42], ['#12984f', 28]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(24, 92); c.lineTo(64, 40); c.lineTo(104, 92); c.stroke(); } }); arrows.wrapT = THREE.RepeatWrapping;
const guide = new Mesh(new THREE.PlaneGeometry(1.7, 1, 1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: arrows, transparent: true, opacity: 0, depthWrite: false })); guide.position.y = 0.03; scene.add(guide);
function drawGuide(dt, cue, speed) {
  const on = cue?.lane != null, m = guide.material; m.opacity += ((on ? 0.95 : 0) - m.opacity) * damp(on ? 9 : 16, dt); guide.visible = m.opacity > 0.03;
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
  drawGuide(dt, cue, game.speed); drawSpots(game);
  const t = air.time.value, want = env.sky === 'norrsken' ? 1 : 0, on = aurora.material.uniforms.uOn;
  on.value += (want - on.value) * damp(0.8, dt); aurora.visible = on.value > 0.02;
  // Träden skakar när den stora bollen rullar förbi
  air.wind.value += ((game.power?.name === 'snoboll' ? 3.2 : 1 + Math.min(1, (game.ride?.boost ?? 0) / 20)) - air.wind.value) * damp(2, dt);
  moveBirds(t); moveSmoke(t); moveBits(dt, dist);
  const high = clamp(player.y / 4, 0, 1); under.position.x = player.x; under.scale.setScalar(1 - high * 0.45); under.material.opacity = 0.42 * (1 - high * 0.65);
  clouds.visible = player.fly > 0.05;
  if (clouds.visible) { const p = clouds.geometry.attributes.position; clouds.material.opacity = 0.5 * player.fly; sky.forEach((c, i) => { c.z += dist * 0.9 + dt * 3; if (c.z > 8) { c.z -= 96; c.x = pick([-1, 1]) * (3 + Math.random() * 9); } p.setXYZ(i, c.x, c.y, c.z); }); p.needsUpdate = true; }
}
