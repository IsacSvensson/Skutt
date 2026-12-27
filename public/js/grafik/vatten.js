/* Rinnande vatten med skum i tecknad stil: floden i djungeln och läskfloden i godislandet. Ytan målas i skärmkortet utifrån platsen på marken,
   så att den följer med när världen rör sig. Skummet är kanterna mellan celler som sakta flyter omkring. */
import { Color, PlaneGeometry, Vector4 } from '/vendor/three/three.module.js';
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
