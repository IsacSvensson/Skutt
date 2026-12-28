/* Ritaren: duken, kameran, ljuset och hur fin bilden ska vara. Allt som ritas går genom draw(). */
import * as THREE from '../../vendor/three/three.module.js';
import { $, store } from '../util.js';
import { Bild } from './bild.js';
import { Kvalitet, LEVELS, softwareGpu } from './kvalitet.js';
import { flushParticles, light, setFogColour, setShare } from './partiklar.js';

const MOST = 2300;   // fler bildpunkter än så på långsidan syns inte från två meters håll, men kostar mycket
export const renderer = new THREE.WebGLRenderer({ canvas: $('scen'), antialias: false, stencil: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
export const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 320);
scene.background = new THREE.Color('#1d4f80'); scene.fog = new THREE.Fog('#fbd3b6', 34, 122);

/* Solen kommer snett bakifrån från vänster, så att allt får en ljus och en mörk sida. Himlen lyser i skuggorna. */
export const hemi = new THREE.HemisphereLight('#cfe6ff', '#e9c6b4', 1.2), sun = new THREE.DirectionalLight('#ffd7ab', 3);
const REACH = { x: 19, back: 9, front: 41 }, MID = (REACH.back - REACH.front) / 2;   // så långt från figuren finns det riktiga skuggor
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.6; sun.target.position.set(0, 0, MID);
scene.add(hemi, sun, sun.target);
const way = new THREE.Vector3(), flip = new THREE.Vector3();
/* from = riktningen till solen. face = 1 när kameran ser figuren framifrån, då lyser solen på ansiktet i stället. */
export function aimSun(from, face = 0) {
  way.set(...from).normalize(); flip.set(way.x, way.y, -Math.abs(way.z) - 0.25).normalize(); way.lerp(flip, face).normalize();
  sun.position.copy(sun.target.position).addScaledVector(way, 52); const c = sun.shadow.camera, tall = REACH.back - MID;
  if (c.userData.set) return; c.userData.set = true; Object.assign(c, { left: -tall, right: tall, top: tall, bottom: -tall, near: 4, far: 110 }); c.updateProjectionMatrix();
}
aimSun([-0.62, 0.62, 0.36]);

export const bild = new Bild(renderer, scene, camera), look = bild.look;
// 'kvalitet' från 4.0.0 läses inte: då räknades spårningens tid in, så att nivån blev för låg
const saved = Number(store.get('bildniva') ?? LEVELS.length - 1);
export const noGpu = softwareGpu(renderer.getContext());      // datorn ritar utan grafikkort
export const kvalitet = new Kvalitet({ level: noGpu ? 0 : Number.isFinite(saved) ? saved : LEVELS.length - 1, change: useLevel });
let size = { w: 0, h: 0 };
function useLevel(q, level) {
  store.set('bildniva', String(level ?? kvalitet.level)); size.w = 0; setShare(q.detail ? 1 : 0.6);
  if (sun.castShadow !== q.shadow > 0) sun.castShadow = q.shadow > 0;
  if (q.shadow && sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
}
useLevel(kvalitet.now, kvalitet.level);

/* Anpassar bilden till fönstret. Svarar med fönstrets mått. */
export function fit() {
  const w = innerWidth, h = innerHeight; if (w === size.w && h === size.h) return size;
  const q = kvalitet.now, ratio = Math.min(devicePixelRatio || 1, 2, MOST / Math.max(w, h)); size = { w, h };
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); bild.resize(w * ratio, h * ratio, q); return size;
}
/* Ritar saker en gång på en yta av några få bildpunkter. Då har grafikkortet redan form, färger och program på plats när de ska synas på riktigt.
   Annars står bilden still ett ögonblick första gången, för varje ny sorts yta måste översättas till kortets eget språk. */
let thumb = null;
export async function preload(things) {
  if (!things.length || !bild.target) return; const samples = bild.samples; if (thumb?.samples !== samples) { thumb?.dispose(); thumb = new THREE.WebGLRenderTarget(4, 4, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, samples, resolveDepthBuffer: false }); }
  // Kan webbläsaren översätta vid sidan om väntar vi på den, annars görs det direkt
  const aside = renderer.extensions.has('KHR_parallel_shader_compile'); renderer.setRenderTarget(thumb); const ready = things.map(t => (aside ? renderer.compileAsync(t, camera, scene) : renderer.compile(t, camera, scene))); renderer.setRenderTarget(null); await Promise.all(ready);
  const was = [], loose = things.filter(t => !t.parent), hide = scene.children.filter(c => c.visible && !c.isLight); for (const c of hide) c.visible = false; if (loose.length) scene.add(...loose);
  for (const t of things) t.traverse(o => { was.unshift([o, o.visible, o.frustumCulled, o.count]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh) o.count ||= 1; });
  renderer.setRenderTarget(thumb); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
  for (const [o, visible, culled, count] of was) { o.visible = visible; o.frustumCulled = culled; if (o.isInstancedMesh) o.count = count; } for (const c of hide) c.visible = true; if (loose.length) scene.remove(...loose);
}
const lit = new THREE.Color();
/* Ljuset på partiklarna: ungefär det en vit yta får på framsidan */
export function draw(dt) {
  lit.copy(hemi.color).multiplyScalar(hemi.intensity / Math.PI); light.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI * 0.62).add(lit); const top = Math.max(light.value.r, light.value.g, light.value.b, 1); light.value.multiplyScalar(1 / top); setFogColour(scene.fog.color);
  flushParticles(); bild.render(dt);
}
