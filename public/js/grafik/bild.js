/* Bilden: världen ritas först på en egen yta och läggs sedan ihop med glöd, färgton och specialeffekter.

   Ytans fjärde kanal är en mask som säger hur mycket varje bildpunkt glöder (se yta.js). Därför lyser lyktor, stjärnor och neon,
   men aldrig snön, hur vit den än är. Glöden suddas i fem allt mindre bilder, vilket kostar nästan ingenting.

   Allt som ändrar hela bilden ligger i look. Värdena sätts av temat (set) eller kortvarigt av spelet (till exempel look.pixel).
   pixel = rutornas storlek i 720-delar av bildens höjd, så att de blir lika stora på alla skärmar. Över 1 blir också färgerna färre. */
import * as THREE from '../../vendor/three/three.module.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const DOWN = `varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; uniform float uMasked;
  vec3 tap(vec2 d){ vec4 c = texture2D(tMap, vUv + d * uPx); return uMasked > .5 ? c.rgb * c.a : c.rgb; }
  void main(){ gl_FragColor = vec4((tap(vec2(-1., -1.)) + tap(vec2(1., -1.)) + tap(vec2(-1., 1.)) + tap(vec2(1., 1.))) * .25, 1.); }`;
const UP = `varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; uniform float uShare;
  vec3 tap(float x, float y){ return texture2D(tMap, vUv + vec2(x, y) * uPx).rgb; }
  void main(){ gl_FragColor = vec4((tap(-1., 0.) + tap(1., 0.) + tap(0., -1.) + tap(0., 1.) + tap(-.7, -.7) + tap(.7, -.7) + tap(-.7, .7) + tap(.7, .7)) * .125 * uShare, 1.); }`;
const FINAL = `varying vec2 vUv; uniform sampler2D tScene, tGlow; uniform vec2 uSize; uniform vec3 uGain, uLift, uEdge; uniform vec4 uFlash;
  uniform float uGlow, uSat, uContrast, uVignette, uPixel, uWave, uSpeed, uFrost, uTime, uFade;
  float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rnd(i), rnd(i + vec2(1., 0.)), f.x), mix(rnd(i + vec2(0., 1.)), rnd(i + 1.), f.x), f.y); }
  void main(){
    vec2 uv = vUv; float wide = uSize.x / uSize.y; vec2 mid = (vUv - .5) * vec2(wide, 1.);
    if (uPixel > 1.) { vec2 n = uSize * 720. / (uSize.y * uPixel); uv = (floor(uv * n) + .5) / n; }                                   // stora bildpunkter, som i ett gammalt tv-spel
    if (uWave > 0.) uv += uWave * vec2(sin(uv.y * 34. + uTime * 5.), cos(uv.x * 26. + uTime * 4.)) * .0028 * smoothstep(.0, .5, uv.y);   // värmedaller
    vec3 c = texture2D(tScene, uv).rgb;
    if (uSpeed > 0.) {                                                                                            // fart: kanterna dras ut mot betraktaren
      vec2 d = (uv - vec2(.5, .58)) * uSpeed * .075 * smoothstep(.12, .75, length(mid)); vec3 sum = c; for (int i = 1; i < 6; i++) sum += texture2D(tScene, uv - d * (float(i) - rnd(vUv) * .8) * .5).rgb; c = sum / 6.;
    }
    c += texture2D(tGlow, uv).rgb * uGlow;
    float l = dot(c, vec3(.2126, .7152, .0722));
    c = max(vec3(0.), mix(vec3(l), c, uSat)); c = c * uGain + uLift * (1. - min(1., l)); c = max(vec3(0.), (c - .2) * uContrast + .2);
    c *= mix(vec3(1.), uEdge, uVignette * smoothstep(.42, 1.15, length(mid * vec2(.92 / max(1., wide * .62), 1.1)) * 1.2));
    if (uPixel > 1.) { vec3 s = sqrt(c); s = floor(s * 11. + .5) / 11.; c = mix(c, s * s, min(1., (uPixel - 1.) * .4)); }
    if (uFrost > 0.) { float rim = length(mid * vec2(1.05 / max(1., wide * .6), 1.)) + .22 * noise(mid * 7.) + .1 * noise(mid * 23.); c = mix(c, vec3(.86, .94, 1.), uFrost * smoothstep(.55, 1.02, rim)); }
    c = mix(c, uFlash.rgb, uFlash.a) * uFade;
    gl_FragColor = linearToOutputTexel(vec4(c, 1.)); gl_FragColor.rgb += (rnd(gl_FragCoord.xy + uTime) - .5) / 255.;
  }`;
const NEUTRAL = { glow: 0.9, sat: 1.06, contrast: 1.04, gain: [1, 1, 1], lift: [0, 0, 0], vignette: 0.35, edge: [0.3, 0.32, 0.5] };

export class Bild {
  constructor(renderer, scene, camera) {
    Object.assign(this, { renderer, scene, camera, w: 0, h: 0, scale: 1, samples: 4, bloom: true, steps: [] });
    renderer.autoClear = false; renderer.info.autoReset = false;
    // Genomskinliga ytor ska dölja glöden bakom sig, och ljuskäglor bara glöda lite själva. three.js saknar egna val för det.
    const gl = renderer.getContext(), blend = gl.blendFuncSeparate.bind(gl); gl.blendColor(0, 0, 0, 0.22);
    gl.blendFuncSeparate = (a, b, c, d) => blend(a, b, c !== gl.ONE ? c : d === gl.ONE_MINUS_SRC_ALPHA ? gl.ZERO : d === gl.ONE && a === gl.SRC_ALPHA ? gl.CONSTANT_ALPHA : c, d);
    const u = v => ({ value: v });
    this.look = { glow: u(0.9), sat: u(1), contrast: u(1), gain: u(new THREE.Vector3(1, 1, 1)), lift: u(new THREE.Vector3()), edge: u(new THREE.Vector3(0.3, 0.3, 0.5)), vignette: u(0.35), pixel: u(0), wave: u(0), speed: u(0), frost: u(0), flash: u(new THREE.Vector4(1, 1, 1, 0)), fade: u(1), time: u(0) };
    const L = this.look, pass = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    this.down = pass(DOWN, { tMap: u(null), uPx: u(new THREE.Vector2()), uMasked: u(0) });
    this.up = pass(UP, { tMap: u(null), uPx: u(new THREE.Vector2()), uShare: u(0.8) }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.last = pass(FINAL, { tScene: u(null), tGlow: u(null), uSize: u(new THREE.Vector2()), uGlow: L.glow, uSat: L.sat, uContrast: L.contrast, uGain: L.gain, uLift: L.lift, uEdge: L.edge, uVignette: L.vignette, uPixel: L.pixel, uWave: L.wave, uSpeed: L.speed, uFrost: L.frost, uFlash: L.flash, uFade: L.fade, uTime: L.time });
    // En enda triangel som täcker hela skärmen
    const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.tri = new THREE.Mesh(tri, this.last); this.tri.frustumCulled = false; this.flat = new THREE.Scene(); this.flat.matrixWorldAutoUpdate = false; this.flat.add(this.tri); this.eye = new THREE.Camera();
    this.black = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.black.needsUpdate = true;
    this.goal = { ...NEUTRAL };
  }
  /* Bildens storlek i skärmens egna punkter. scale och samples kommer från kvaliteten. */
  resize(w, h, { scale = this.scale, samples = this.samples, bloom = this.bloom } = {}) {
    w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (w === this.w && h === this.h && scale === this.scale && samples === this.samples && bloom === this.bloom && this.target) return;
    Object.assign(this, { w, h, scale, samples, bloom }); this.target?.dispose(); for (const s of this.steps) s.dispose();
    const make = (a, b, more) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(a)), Math.max(2, Math.round(b)), { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, depthBuffer: false, ...more });
    this.target = make(w * scale, h * scale, { samples, depthBuffer: true, resolveDepthBuffer: false });
    this.steps = bloom ? [4, 8, 16, 32, 64].map(d => make(w / d, h / d)) : [];
  }
  /* Släcker ljuset: 1 = tänt, 0 = svart. Anropas för varje bild så länge det ska vara släckt, sedan tänds det igen av sig självt. */
  dim(v) { this.look.fade.value = v; this.dimmed = true; }
  /* Ett ljussken över hela bilden som tonar bort på time sekunder. Färgen blandas ut med vitt, så att det aldrig blir en stark färgad blink. */
  flash(color, v = 0.85, time = 0.5) { const c = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.7); this.look.flash.value.set(c.r, c.g, c.b, v); this.fading = v / time; }
  draw(material, to) { this.tri.material = material; this.renderer.setRenderTarget(to); this.renderer.render(this.flat, this.eye); }
  render(dt = 0) {
    const { renderer: r, target, steps, look } = this; r.info.reset(); look.time.value = (look.time.value + dt) % 600;
    if (this.dimmed) this.dimmed = false; else if (look.fade.value < 1) look.fade.value = Math.min(1, look.fade.value + dt * 2.6);
    const f0 = look.flash.value; if (f0.w > 0) f0.w = Math.max(0, f0.w - dt * this.fading);
    r.setRenderTarget(target); r.clear(); r.render(this.scene, this.camera);
    if (steps.length && look.glow.value > 0.01) {
      let from = target; for (const s of steps) { const q = this.down.uniforms; q.tMap.value = from.texture; q.uPx.value.set(1 / from.width, 1 / from.height); q.uMasked.value = from === target ? 1 : 0; this.draw(this.down, s); from = s; }
      for (let i = steps.length - 1; i > 0; i--) { const q = this.up.uniforms; q.tMap.value = steps[i].texture; q.uPx.value.set(1.2 / steps[i].width, 1.2 / steps[i].height); this.draw(this.up, steps[i - 1]); }
    }
    const f = this.last.uniforms; f.tScene.value = target.texture; f.tGlow.value = steps.length ? steps[0].texture : this.black; f.uSize.value.set(this.w, this.h); this.draw(this.last, null);
  }
  /* Temats färgton. k = 1 byter direkt, annars glider den dit. */
  grade(want = {}, k = 1) {
    const g = { ...NEUTRAL, ...want }, L = this.look, to = (u, v) => { u.value += (v - u.value) * k; }, vec = (u, v) => { u.value.x += (v[0] - u.value.x) * k; u.value.y += (v[1] - u.value.y) * k; u.value.z += (v[2] - u.value.z) * k; };
    for (const n of ['glow', 'sat', 'contrast', 'vignette']) to(L[n], g[n]); for (const n of ['gain', 'lift', 'edge']) vec(L[n], g[n]);
  }
}
