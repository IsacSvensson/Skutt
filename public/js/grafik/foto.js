/* Fotostudion: porträtt och ikoner av spelets egna modeller, till menyer och topplistor. Ritas en gång på en egen yta och blir en vanlig bild. */
import * as THREE from '/vendor/three/three.module.js';
import { renderer } from './ritare.js';
import { air } from './yta.js';

const targets = {};
/* scene och camera är studions egna. Svarar med ett ImageData i skärmens färger, med genomskinlig botten. */
export function photo(scene, camera, w, h = w) {
  const rt = targets[`${w}x${h}`] ??= new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false }), px = new Uint8Array(w * h * 4), img = new ImageData(w, h);
  const old = renderer.getRenderTarget(), clear = renderer.getClearAlpha(), shadows = renderer.shadowMap.enabled, bend = air.bend.value.clone(), glitter = air.glitter.value;
  air.mask.value = 0; air.glitter.value = 0; air.bend.value.set(0, 0); renderer.shadowMap.enabled = false; renderer.setRenderTarget(rt); renderer.setClearAlpha(0); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
  renderer.setRenderTarget(old); renderer.setClearAlpha(clear); renderer.shadowMap.enabled = shadows; air.bend.value.copy(bend); air.glitter.value = glitter; air.mask.value = 1;
  for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);   // läses nerifrån och upp
  return img;
}
/* Studioljus: en varm lampa snett framifrån och ljus från himmel och golv */
export function studioLights(scene, from = [-2, 3, -4]) { const key = new THREE.DirectionalLight('#fff1dc', 3.1); key.position.set(...from); scene.add(key, new THREE.HemisphereLight('#dcecff', '#c8b4b0', 1.7)); return key; }
export function toCanvas(img, className = '') { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; if (className) c.className = className; c.setAttribute('aria-hidden', 'true'); c.getContext('2d').putImageData(img, 0, 0); return c; }
