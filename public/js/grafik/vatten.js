/* Vatten i tecknad stil: floderna på de egna banorna och dikena som man hoppar över. Ytan målas på grafikkortet utifrån platsen på marken,
   så att den följer med när världen rör sig. Skummet är kanterna mellan celler som sakta flyter omkring. */
import { Color, PlaneGeometry, Vector4 } from '../../vendor/three/three.module.js';
import { air, makeMatte } from './yta.js';

const FUNCTIONS = `
  vec2 cellAt(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return .5 + .42 * sin(uTime * 1.2 + 6.2831 * fract(sin(p) * 43758.5453)); }
  float foamLine(vec2 p) { vec2 n = floor(p), f = fract(p); float a = 8., b = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); float d = length(g + cellAt(n + g) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }`;
const RINGS = 6;
/* deep, light och foam = färger. flow = meter per sekund mot kameran. bank = halva bredden, där skummet slår mot kanten. fizz = bubblor, för läsk.
   ripple(x, z, styrka) på materialet startar en ring som växer där något har plaskat. */
export function makeWater({ deep, light, foam = '#ffffff', flow = 1.6, bank = 6.4, fizz = 0, glow = 0 }) {
  const uniforms = { uDeep: { value: new Color(deep) }, uLight: { value: new Color(light) }, uFoam: { value: new Color(foam) }, uFlow: { value: flow }, uBank: { value: bank }, uFizz: { value: fizz }, uRings: { value: Array.from({ length: RINGS }, () => new Vector4(0, 0, -99, 0)) } }; let next = 0;
  const m = makeMatte({ vertexColors: false, gloss: 0.72, glow, paint: { key: 'vatten', flat: true, uniforms, pars: 'uniform vec3 uDeep, uLight, uFoam; uniform float uFlow, uBank, uFizz; uniform vec4 uRings[' + RINGS + '];', functions: FUNCTIONS, fragment: `{
    vec2 q = vec2(vFlat.x, vFlat.y - uWay - uTime * uFlow); float swell = sin(q.x * .6 + uTime * .8 + sin(q.y * .35)) * sin(q.y * .42 - uTime * .6), far = smoothstep(18., 70., -vFlat.y);
    float line = smoothstep(.13, .03, foamLine(q * vec2(.42, .27) + .22 * vec2(sin(q.y * .7 + uTime), cos(q.x * .8 + uTime * .7)))) * (1. - .6 * far);
    float shore = smoothstep(1.25, .35, uBank - abs(vFlat.x) + .3 * sin(q.y * 1.3 + uTime * 2.) + .16 * sin(q.y * 3.1 - uTime * 3.));
    vec3 c = mix(uDeep, uLight, .42 + .4 * swell); c = mix(c, uLight * 1.12, line * .55); c = mix(c, uFoam, max(line * smoothstep(-.1, .75, swell) * .9, shore * .92));
    if (uFizz > 0.) { vec2 p = q * 1.7, n = floor(p), o = fract(sin(vec2(dot(n, vec2(12.9, 78.2)), dot(n, vec2(39.3, 11.1)))) * 43758.5); float age = fract(uTime * (.5 + o.x * .6) + o.y), r = .08 + .26 * age, d = length(fract(p) - .3 - .4 * o); c = mix(c, uFoam, uFizz * step(.35, o.x) * smoothstep(.07, .02, abs(d - r * .8)) * (1. - age)); }
    for (int i = 0; i < ${RINGS}; i++) { vec4 r = uRings[i]; float age = (uTime - r.z) / 1.5; if (age > 0. && age < 1.) { float d = distance(vFlat, vec2(r.x, r.y + uWay)), out1 = r.w * (1. - (1. - age) * (1. - age)) * 3.4, w = .1 + .16 * (1. - age); c = mix(c, uFoam, (smoothstep(w, w * .4, abs(d - out1)) + .7 * smoothstep(w, w * .4, abs(d - out1 * .58)) + smoothstep(.9 * r.w, .2, d) * smoothstep(.35, .0, age)) * (1. - age) * .95); } }
    diffuseColor.rgb = c; shine = mix(shine, .1, max(shore, line * .5)); }` } });
  m.ripple = (x, z, power = 1) => uniforms.uRings.value[next = (next + 1) % RINGS].set(x, z - air.way.value, air.time.value, power);
  return m;
}
/* Ytan ligger platt i rutor på ungefär fyra meter, så att den böjer sig med marken */
export const waterShape = (wide, long) => new PlaneGeometry(wide, long, 4, Math.max(2, Math.round(long / 4))).rotateX(-Math.PI / 2);

/* ---------- Diken ---------- */
/* Ett dike med riktigt djup, fast det bara är en platt ruta: grafikkortet följer blicken ned i gropen och räknar ut om den träffar väggen eller ytan.
   wide och long = öppningens halva bredd och halva längd i meter, depth = hur långt det är ned till ytan. lip och wall = kanten och väggen, layers = ränder i väggen.
   flow = meter per sekund i sidled, cells = hur tätt mönstret är, lines = strecken på ytan, froth = skummet mot väggen, swirl = tjocka virvlar som i choklad,
   crust = färgen på skorpan när det är lava, heat = hur mycket det lyser, neon = färgade lampor som speglar sig i ytan, pixel = rutor per meter i TV-spelsvärlden.
   m.userData.who = den som bor där: x, z, radie och styrka på ringarna. */
const TRENCH = `${FUNCTIONS}
  float rim(float x, float s) { return .06 * sin(x * 2.3 + s * 4.) + .035 * sin(x * 5.9 + s * 9.); }`;
export function makeTrench({ deep, light, foam = '#ffffff', wall, lip, wide = 3.95, long = 1.25, depth = 0.2, flow = 0.4, cells = 1.6, lines = 0.6, froth = 0.9, swirl = 0, crust = null, heat = 0, neon = 0, layers = 0, pixel = 0, gloss = 0.72 }) {
  const c = v => ({ value: new Color(v) }), who = { value: new Vector4(0, 0, 0, 0) };
  const uniforms = { uDeep: c(deep), uLight: c(light), uFoam: c(foam), uWall: c(wall), uLip: c(lip), uCrust: c(crust ?? deep), uSize: { value: new Vector4(wide, long, depth, pixel) }, uFlow: { value: new Vector4(flow, cells, lines, froth) }, uKind: { value: new Vector4(swirl, crust ? 1 : 0, layers, heat) }, uWho: who, uSheen: { value: gloss }, uNeon: { value: neon } };
  const m = makeMatte({ vertexColors: false, paint: { key: 'dike', flat: true, uniforms, vertex: 'vIn = position.xz;', pars: 'varying vec2 vIn; uniform vec3 uDeep, uLight, uFoam, uWall, uLip, uCrust; uniform vec4 uSize, uFlow, uKind, uWho; uniform float uSheen, uNeon;', functions: TRENCH, fragment: `{
    vec2 p = vIn; if (uSize.w > 0.) p = (floor(p * uSize.w) + .5) / uSize.w;
    vec3 ray = vec3(vFlat.x, 0., vFlat.y) - cameraPosition; vec2 go = ray.xz / max(.05, -ray.y); go += vec2(1e-4) * vec2(go.x < 0. ? -1. : 1., go.y < 0. ? -1. : 1.);      // meter i sidled för varje meter nedåt
    float away = smoothstep(34., 12., vViewPosition.z), soft = max(fwidth(vIn.x), fwidth(vIn.y)), farZ = -uSize.y + rim(p.x, 1.), nearZ = uSize.y + rim(p.x, 2.7), out1 = max(max(farZ - p.y, p.y - nearZ), abs(p.x) - uSize.x);
    if (out1 > .15 + .04 * sin(p.x * 7.)) discard;
    float down = min(((go.y < 0. ? farZ : nearZ) - p.y) / go.y, ((go.x > 0. ? uSize.x : -uSize.x) - p.x) / go.x), h = clamp(down / uSize.z, 0., 1.), wet = smoothstep(-1., 1., (down - uSize.z) / clamp(fwidth(down), 1e-4, .08));   // wet: 0 = väggen, 1 = ytan
    // Väggen
    vec3 side = mix(uLip, uWall, smoothstep(0., .3, h)); if (uKind.z > 0.) side = mix(side, uLip, .7 * step(.5, fract(h * uKind.z + .1 * sin(p.x * 2.)))); side *= mix(1., .62, h); side = mix(side, uLight, uKind.w * h * h * .85);
    // Ytan
    vec2 w = p + go * uSize.z, q = vec2(w.x - uTime * uFlow.x, w.y); float swell = .5 + .5 * sin(q.x * 1.3 + uTime * .9 + sin(q.y * 2.1 + uTime * .5)), web = foamLine(q * uFlow.y + .18 * vec2(sin(q.y * 2.3 + uTime), cos(q.x * 1.7 + uTime * .7)));
    float fold = sin(q.x * 1.25 + 2.6 * sin(q.y * 1.9 + .7 * sin(q.x * .8 + uTime * .3))), curl = smoothstep(.2, .75, fold), shore = w.y - farZ, hot = 1.;
    vec3 c = mix(uDeep, uLight, uKind.x > 0. ? curl * uKind.x : .2 + .5 * swell); c = mix(c, uFoam, smoothstep(.17, .05, web) * away * uFlow.z * (.35 + .65 * swell));
    if (uKind.y > 0.) { float plate = smoothstep(.2, .34, web) * (.75 + .25 * swell); c = mix(mix(uFoam, uLight, smoothstep(.02, .13, web)), uDeep, smoothstep(.1, .24, web)); c = mix(c, uCrust, plate); hot = 1. - .85 * plate; }
    else c *= mix(.66, 1., smoothstep(0., .8, shore));
    if (uKind.x > 0.) c = mix(c, uFoam, uKind.x * .55 * smoothstep(.13, .03, abs(fold - .36)) * smoothstep(-.4, .6, sin(q.x * 2.1 + q.y * 3.)));          // en ljus kant på virvlarna, som på blank choklad
    if (uNeon > 0.) { float at = w.x * .72 + .1 * sin(w.y * 7. + uTime * 2.3) + .05 * sin(w.y * 17. - uTime * 3.1), n = floor(at), streak = smoothstep(.3, .06, abs(fract(at) - .5)) * (.55 + .45 * sin(w.y * 9. + n * 2. + uTime * 1.7)); c = mix(c, .35 + .65 * cos(6.2832 * (n * .38 + vec3(.0, .67, .33))), streak * uNeon); hot = streak; }
    c = mix(c, uFoam, smoothstep(.2 + .07 * sin(q.x * 4. + uTime * 2.2), .06, shore) * uFlow.w);
    if (uWho.w > 0.) { float d = length((p - uWho.xy) * vec2(1., 1.2)) - uWho.z, g = fract(d * 1.9 - uTime * 1.1); c = mix(c, uFoam, uWho.w * min(1., smoothstep(.09, .0, abs(d)) + step(0., d) * smoothstep(.2, .0, abs(g - .5)) * exp(-d * 2.2))); }
    c = mix(side, c, wet); c *= mix(.74, 1., smoothstep(0., .25, nearZ - p.y));
    float lipped = smoothstep(-soft, soft, out1); c = mix(c, uLip * (.95 + .05 * sin(p.x * 9. + p.y * 14.)), lipped);
    diffuseColor.rgb = c; shine = mix(mix(.06, uSheen, wet), .05, lipped); glowing = max(uKind.w, uNeon * .45) * mix(h * h * .5 * uKind.w, hot, wet) * (1. - lipped); }` } });
  m.userData.who = who.value; return m;
}
/* Rutan som diket målas på, med en liten kant utanför öppningen */
export const trenchShape = (wide = 3.95, long = 1.25) => new PlaneGeometry((wide + 0.2) * 2, (long + 0.3) * 2, 8, 2).rotateX(-Math.PI / 2).translate(0, 0.016, 0);
