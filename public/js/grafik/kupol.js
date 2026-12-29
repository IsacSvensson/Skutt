/* Himlen: en stor cylinder runt banan. Färgtoningen, solen och stjärnorna räknas fram på grafikkortet, molnen driver,
   och horisonten är målad (se himmel.js). När världen svänger vrids himlen med, så att kurvorna känns. */
import * as THREE from '../../vendor/three/three.module.js';
import { damp, smooth } from '../util.js';
import { THEMES } from '../teman.js';
import { paintClouds, paintHorizon } from '../himmel.js';
import { air } from './yta.js';
import { scene } from './ritare.js';

const HALF = Math.PI * 140, TALL = 96, BELOW = 24, u = v => ({ value: v }), five = () => Array.from({ length: 5 }, () => new THREE.Color());
const canvas = (draw, mips = true) => { const c = document.createElement('canvas'); c.width = 2048; c.height = 512; draw(c.getContext('2d'), 2048, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = mips; if (!mips) t.minFilter = THREE.LinearFilter; return t; };
const clouds = {}, cloudsOf = t => { const k = t.game ? 'block' : 'mjuk'; return clouds[k] ??= canvas((c, w, h) => paintClouds(c, w, h, k), false); };
const horizons = {}, horizonOf = name => (horizons[name] ??= canvas((c, w, h) => paintHorizon(c, w, h, THEMES[name])));

/* Var solen eller månen står på himlen: [höjd, storlek]. Alltid snett framför, så att diset glöder åt det hållet. */
const discOf = t => (t.low ? [t.disc ? 0.4 : 0.1, t.disc ? (t.haunt ? 10 : 7) : 0] : t.stars < 1 ? [0.5, 6.4] : t.haunt ? [0.6, 10] : [0.66, 5.4]);
const uniforms = { uTime: air.time, uTurn: u(0), uSky: u(five()), uSun: u(new THREE.Color()), uMist: air.mist, uDisc: u(new THREE.Vector3(0.43, 0.5, 6)), uStars: u(0), uMoon: u(0), uLight: u(new THREE.Color()), uShade: u(new THREE.Color()), uCloudy: u(1), tClouds: u(null), tNow: u(null), tNext: u(null), uFade: u(0), uFlash: u(0), uBow: u(new THREE.Vector3(0.5, 0, 0)), uFall: u(new THREE.Vector4(0, 0, 1, 0)) };
const material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms,
  vertexShader: `varying vec2 vUv; void main(){ vUv = vec2(uv.x, (uv.y * ${TALL + BELOW}. - ${BELOW}.) / ${TALL}.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `varying vec2 vUv; uniform sampler2D tClouds, tNow, tNext; uniform vec3 uSky[5], uSun, uMist, uLight, uShade, uDisc, uBow; uniform vec4 uFall; uniform float uTime, uTurn, uStars, uMoon, uFade, uCloudy, uFlash;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){
      float across = vUv.x * 2. + .5 + uTurn, y = 1. - vUv.y;
      vec3 c = mix(uSky[0], uSky[1], smoothstep(0., .4, y)); c = mix(c, uSky[2], smoothstep(.34, .7, y)); c = mix(c, uSky[3], smoothstep(.64, .88, y)); c = mix(c, uSky[4], smoothstep(.85, 1., y));
      float glow = 0., side = fract(across - uDisc.x + .5) - .5; vec2 d = vec2(side * ${HALF.toFixed(1)}, (vUv.y - uDisc.y) * ${TALL}.); float far = length(d);
      c = mix(c, uMist, .62 * pow(max(0., 1. - far / 105.), 2.2) * (1. - .55 * uMoon)); c += uSun * .3 * pow(max(0., 1. - far / 34.), 2.);
      if (uStars > 0.) { vec2 q = vec2(across * 130., vUv.y * 30.), cell = floor(q); float h = rnd(vec2(mod(cell.x, 130.), cell.y)); vec2 at = fract(q) - .5 - (vec2(rnd(cell + 7.), rnd(cell + 13.)) - .5) * .7;
        float star = step(.72, h) * smoothstep(.16 * (.4 + h * .6), .0, length(at * vec2(1., .94))) * (.55 + .45 * sin(uTime * (1. + h * 3.) + h * 90.)) * smoothstep(.3, .62, vUv.y) * uStars; c += star; glow += star * .5; }
      if (uDisc.z > 0.) { float disc = smoothstep(uDisc.z, uDisc.z - .7, far); vec3 face = uSun * 1.1 + .12;
        if (uMoon > .5) { vec2 m = d * 5.4 / uDisc.z; float spots = smoothstep(1.6, .9, length(m - vec2(-1.8, 1.4))) + smoothstep(2., 1.1, length(m - vec2(1.7, -.9))) + smoothstep(1.1, .5, length(m - vec2(-.6, -2.4))); face = vec3(.92, .96, .88) - spots * vec3(.16, .13, .08); }
        c = mix(c, face, disc); glow = max(glow, disc * (uMoon > .5 ? .55 : .8)); }
      if (uFall.w > 0.) { vec2 p = vec2((.5 - fract(vUv.x * 2. + .5)) * ${HALF.toFixed(1)}, vUv.y * ${TALL}.) - uFall.xy, way = normalize(vec2(uFall.z, -.42)); float head = uFall.w * 78., along = dot(p, way), tail = smoothstep(head - 34., head, along) * step(along, head);
        float star = tail * smoothstep(.12 + .75 * tail, 0., abs(dot(p, vec2(-way.y, way.x)))) * smoothstep(1., .6, uFall.w); c += star * vec3(1., .97, .85) * 1.4; glow += star; }
      if (uBow.y > 0.) { vec2 q = vec2((fract(across - uBow.x + .5) - .5) * ${HALF.toFixed(1)}, vUv.y * ${TALL}. + 40.); if (uBow.z > 0.) q = (floor(q / uBow.z) + .5) * uBow.z;
        float h = (78. - length(q)) / 11.; if (uBow.z > 0.) h = (floor(h * 5.) + .5) / 5.; vec3 hue = clamp(abs(mod(h * 4.9 + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); c = mix(c, hue * .84 + .16, smoothstep(0., .1, h) * smoothstep(1., .9, h) * smoothstep(.02, .15, vUv.y) * uBow.y * .74); }
      float drift = uTime * .0016; vec4 a = texture2D(tClouds, vec2(across * .5 + drift, vUv.y * .92 + .06)), b = texture2D(tClouds, vec2(across + drift * 2.1 + .37, vUv.y * 1.25 - .3));
      float near = pow(max(0., 1. - far / 120.), 2.); vec3 lit = mix(uLight, uMist * 1.08, near * .6);
      a.a *= smoothstep(.2, .34, vUv.y) * uCloudy; b.a *= smoothstep(.12, .3, vUv.y) * smoothstep(1., .82, vUv.y) * uCloudy;
      c = mix(c, mix(uShade, lit, a.r), a.a * .7); c = mix(c, mix(uShade, lit, b.r), b.a * .95); glow *= 1. - max(a.a, b.a);
      c += uFlash * vec3(.55, .6, .8) * (.35 + .65 * b.a);
      vec4 land = texture2D(tNow, vec2(across, vUv.y)); if (uFade > 0.) land = mix(land, texture2D(tNext, vec2(across, vUv.y)), uFade);
      c = mix(c, land.rgb, land.a); glow *= 1. - land.a; float misty = exp(-max(vUv.y, 0.) * 22.); c = mix(c, mix(uSky[4], uMist, .7 * pow(max(0., 1. - abs(side) * 4.), 2.)), misty);
      gl_FragColor = vec4(c, clamp(glow, 0., 1.)); #include <colorspace_fragment>
    }`.replace('; #include', ';\n#include') });
export const dome = new THREE.Mesh(new THREE.CylinderGeometry(140, 140, TALL + BELOW, 48, 1, true), material); dome.position.y = (TALL - BELOW) / 2 - 1; dome.renderOrder = 5; dome.frustumCulled = false; scene.add(dome);   // ritas sist av det ogenomskinliga, så att bara synlig himmel kostar

const k = new THREE.Color(), toward = (c, hex, t) => (t >= 1 ? c.set(hex) : c.lerp(k.set(hex), t)); let turning = 0;
/* Startar ett byte till temats horisont. Färgerna glider dit i mixSky. */
export function startSky(name, now = false) { const q = uniforms; if (q.uFade.value > 0.5) q.tNow.value = q.tNext.value; q.tNext.value = horizonOf(name); q.uFade.value = 0; q.tClouds.value = cloudsOf(THEMES[name]); if (now || !q.tNow.value) q.tNow.value = q.tNext.value; }
export function mixSky(t, step, part) {
  const q = uniforms, [at, size] = discOf(t), night = t.stars >= 1, cotton = t.cotton ?? (t.game ? (t.storm ? '#dfe8ea' : t.lava ? '#ffd9b0' : t.neon ? '#6a4ab8' : '#ffffff') : null);
  q.uSky.value.forEach((c, i) => toward(c, t.sky[i], step)); toward(q.uSun.value, t.disc ?? t.sun[0], step);
  if (cotton) toward(q.uLight.value, cotton, step); else { k.set(t.sky[night ? 2 : 3]).lerp(new THREE.Color('#ffffff'), night ? 0.12 : 0.7); q.uLight.value.lerp(k, step); }
  k.set(t.sky[2]).lerp(new THREE.Color(t.sky[3]), 0.35).multiplyScalar(0.92); q.uShade.value.lerp(k, step);
  const d = q.uDisc.value; d.y += (at - d.y) * step; d.z += (size - d.z) * step; q.uStars.value += (t.stars - q.uStars.value) * step; if (step >= 1 || part > 0.5) q.uMoon.value = night && !t.low ? 1 : 0;
  q.uFade.value = smooth(0, 1, part); if (part >= 1) { q.tNow.value = q.tNext.value; q.uFade.value = 0; }
}
/* Målar nästa himmel i förväg när webbläsaren har tid, så att spelet inte hackar till vid nästa nivå */
export const prepareSky = name => { if (!horizons[name]) (globalThis.requestIdleCallback ?? (fn => setTimeout(fn, 900)))(() => horizonOf(name)); };
/* bend = hur mycket vägen svänger just nu. dist = meter sedan förra bilden. */
export function turnSky(dt, bend, dist) {
  turning += bend * dist * 0.55; uniforms.uTurn.value = (turning * 0.32) % 1; uniforms.uFlash.value *= 1 - damp(9, dt);
  const fall = uniforms.uFall.value, arc = uniforms.uBow.value; if (fall.w > 0 && (fall.w += dt / 0.95) >= 1) fall.w = 0;
  arc.y = Math.abs(bow - arc.y) < 0.004 ? bow : arc.y + (bow - arc.y) * damp(0.9, dt);
}
let bow = 0;
export const lightning = (power = 1) => { uniforms.uFlash.value = power; };
/* Ett stjärnfall: x = meter åt höger, y = meter upp på himlen, way = 1 åt höger eller -1 åt vänster */
export const fallingStar = (x, y, way = 1) => uniforms.uFall.value.set(x, y, way, 0.001);
/* Regnbågen rakt fram på himlen, tonas in och ut. Den hamnar bakom moln och berg. block = byggd av rutor så många meter stora. now = utan att tona. */
export function rainbow(on, { block = 0, now = false } = {}) { const arc = uniforms.uBow.value; if (on && arc.y < 0.05) { arc.x = 0.5 + uniforms.uTurn.value; arc.z = block; } bow = on ? 1 : 0; if (now) arc.y = bow; }
/* Riktningen till solen på himlen, för diset */
export const glare = new THREE.Vector3(30.5, 42, -136.6).normalize();
