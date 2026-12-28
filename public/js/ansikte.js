/* Ansiktet: ögon, ögonlock, bryn och mun räknas fram på grafikkortet i stället för att målas som bilder.
   Därför kan blicken flytta sig, ögonen blinka och munnen öppnas steglöst, och allt är skarpt på vilket avstånd som helst.
   Måtten är de samma som på en teckning som är 512 punkter bred och hög, med ögonen på höjden 258 och munnen på 372. */
import { THREE, makeMatte } from './world.js';
import { clamp, damp } from './util.js';

/* Varje min är en uppsättning mått, och ansiktet glider mjukt mellan dem.
   open = ögonen (0 blundar, 1 öppna, 1.2 uppspärrade), squint = undre ögonlocket, happy = blundar glatt, pupil = pupillens storlek,
   lift = brynens höjd, tilt = brynens lutning (+ = bister), odd = ett bryn högre än det andra,
   width/gap/smile/skew = munnens bredd, öppning, leende och snedhet, round = rund som ett o, teeth = tänder, blush = kindernas färg */
const base = { open: 1, squint: 0.1, happy: 0, pupil: 1, lift: 6, tilt: 0, odd: 0, width: 62, gap: 42, smile: 15, skew: 0, round: 0, teeth: 1, blush: 1 };
export const MOODS = {
  glad: base,
  oj: { ...base, open: 1.16, squint: 0, pupil: 0.72, lift: 24, tilt: -5, width: 27, gap: 31, smile: 0, round: 1, teeth: 0 },
  nojd: { ...base, open: 0.94, squint: 0.25, lift: 3, width: 55, gap: 0, smile: 36 },
  skratt: { ...base, open: 0, happy: 1, squint: 0.5, lift: 13, width: 72, gap: 64, smile: 13, blush: 1.25 },
  bus: { ...base, open: 0.86, squint: 0.3, lift: -8, tilt: 12, odd: 9, width: 54, gap: 0, smile: 24, skew: -13 },
  fokus: { ...base, open: 0.88, squint: 0.24, lift: -9, tilt: 13, width: 40, gap: 9, smile: 6 },
  kampar: { ...base, open: 0.8, squint: 0.42, lift: -12, tilt: 19, width: 58, gap: 20, smile: -3, teeth: 1.7 },
  radd: { ...base, open: 1.14, squint: 0, pupil: 0.7, lift: 21, tilt: -16, width: 52, gap: 24, smile: -9, teeth: 1.6 },
  ledsen: { ...base, open: 0.82, squint: 0.1, lift: 9, tilt: -19, width: 42, gap: 0, smile: -20, blush: 0.7 },
  trott: { ...base, open: 0.5, squint: 0.16, lift: 2, tilt: -7, width: 36, gap: 6, smile: 5 },
  sjunger: { ...base, open: 0, happy: 1, lift: 17, width: 38, gap: 40, smile: 4, round: 0.7, teeth: 0.4 },
  stolt: { ...base, open: 0.7, squint: 0.35, lift: 4, tilt: 3, width: 62, gap: 0, smile: 34, skew: -4, blush: 1.2 },
  wow: { ...base, open: 1.12, squint: 0.05, pupil: 1.3, lift: 21, tilt: -2, width: 46, gap: 48, smile: 9, round: 0.35, teeth: 0.8 },
};

const pars = 'varying vec2 vFace;';
const functions = `
uniform vec3 uSkin, uDark, uWarm, uBrow, uLip, uIris; uniform vec4 uEyes, uBrows, uMouth, uExtra, uGaze;
float inside(float d, float w) { return smoothstep(-w, w, d); }
float line(vec2 p, vec2 a, vec2 b, float r) { vec2 k = b - a; return r - length(p - a - k * clamp(dot(p - a, k) / dot(k, k), 0., 1.)); }
float halo(vec2 p, float r) { float d = clamp(1. - length(p) / r, 0., 1.); return d * d * (3. - 2. * d); }
/* Ögonlockens kanter vid x, där ögat går från -1 till 1. open = 0 ger en enda båge, lugn eller glad. */
vec2 lids(float a, float open) {
  float arch = pow(max(0., 1. - a * a), .56), slant = -4. * a, shut = slant + 12. + mix(15., -33., uExtra.x) * arch;
  return vec2(mix(shut, slant - 61. * arch, open), mix(shut, slant + 57. * arch * (1. - .6 * uEyes.z), smoothstep(0., .3, open)));
}`;
const fragment = `
{
  vec2 q = vec2((vFace.x - .5) * 512., (1. - vFace.y) * 512.); float w = max(.8, .75 * length(vec2(dFdx(q.y), dFdy(q.y)))), eyes = 0., spark = 0.;
  vec3 c = uSkin;
  c = mix(c, uWarm, .12 * halo(q - vec2(0., 330.), 150.));
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? -1. : 1., open = i == 0 ? uEyes.x : uEyes.y; vec2 e = vec2(q.x * s - 90., q.y - 258.);       // +x är utåt
    c = mix(c, uWarm, uExtra.w * halo(e - vec2(52., 72. - 14. * uEyes.z), 60.));                                     // rosiga kinder
    c = mix(c, uDark, .34 * halo(e - vec2(0., 4.), 84.));
    if (abs(e.x) < 84. && e.y > -130. && e.y < 90.) {
      float a = (e.x - 1.) / 52., in01 = 1. - step(1., abs(a)); vec2 lid = lids(clamp(a, -1., 1.), open), near = lids(clamp(a + .03, -1., 1.), open), full = lids(clamp(a, -1., 1.), 1.);
      float steep = inversesqrt(1. + pow((near.x - lid.x) / 1.56, 2.)), eye = inside(min(e.y - lid.x, lid.y - e.y) * steep, w) * in01 * smoothstep(0., .12, open);
      if (e.y > full.x && e.y < lid.x) c = mix(c, uDark, .3 * in01);                                                // ögonlocket
      vec2 at = vec2(-3. + uGaze.x * s * 17., 1. + uGaze.y * 15.), d2 = e - at; float d = length(d2 * vec2(1., .93));
      float ray = atan(d2.y, d2.x), lowGlow = halo(d2 - vec2(0., 15.), 44.);
      vec3 ball = vec3(1., .985, .95) * mix(.62, 1., smoothstep(lid.x, lid.x + 40., e.y)), iris = mix(uIris * .16, uIris * 1.5, lowGlow) * (.86 + .14 * sin(ray * 17. + sin(ray * 5.) * 2.));
      iris *= mix(.62, 1., smoothstep(lid.x + 4., lid.x + 38., e.y)); iris = mix(iris, uIris * .05, smoothstep(33., 42., d)); iris = mix(iris, vec3(.004, .002, .002), inside(21.5 * uEyes.w - d, w + .6));
      ball = mix(ball, iris, inside(42.5 - d, w));
      float gleam = max(inside(13. - length(d2 * vec2(1.06, .92) - vec2(-14. * s, -16.)), w), .8 * inside(6. - length(d2 - vec2(14. * s, 17.)), w)); ball = mix(ball, vec3(1.), gleam);
      c = mix(c, ball, eye); eyes += eye; spark += gleam * eye;
      c = mix(c, uDark, .55 * inside((1.8 - abs(e.y - full.x + 13.)) * steep, w) * in01 * open);                     // vecket ovanför
      c = mix(c, uDark, .3 * inside((1.6 - abs(e.y - lid.y - 4.)) * steep, w) * step(abs(a), .7) * open);
      vec3 ink = vec3(.022, .008, .006); float thick = mix(4., 7.8, smoothstep(-1., .5, a)); vec2 corner = vec2(49., lids(.92, open).x);
      float lash = max(inside((thick - abs(e.y - lid.x)) * steep, w) * in01, inside(line(e, corner, corner + mix(vec2(15., -6.), vec2(14., -13.), clamp(open, 0., 1.)), 3.4), w));
      c = mix(c, ink, lash);
    }
    // Brynet är tjockast mot näsan
    { float b = (e.x - 3.) / 51., k = 1. - b * b, up = i == 0 ? uBrows.x : uBrows.y, y = -84. - up - uBrows.z * b - 24. * k + 5., hill = (-uBrows.z + 48. * b) / 51.;
      if (abs(b) < 1.2) { float r = mix(9.6, 4.6, smoothstep(-.9, 1., b)), dy = (e.y - y) / sqrt(1. + hill * hill), dx = max(0., abs(e.x - 3.) - 44.); c = mix(c, uBrow, inside(r - length(vec2(dx, dy)), w)); } }
  }
  c = mix(c, uWarm, .35 * halo(q - vec2(0., 322.), 30.));                                                            // näsan
  // Munnen
  { float x = q.x / uMouth.x, k = max(0., 1. - x * x), r = sqrt(k), mid = 374. + uMouth.z * (k - .5) + uMouth.w * x, lipTop = mid - uMouth.y * uBrows.w * r, lipLow = mid + uMouth.y * pow(k, .52), on = 1. - step(1., abs(x));
    float slope = inversesqrt(1. + pow((2. * uMouth.z * x) / uMouth.x, 2.)), hole = inside(min(q.y - lipTop, lipLow - q.y), w) * on * smoothstep(1., 6., uMouth.y);
    vec3 m = mix(vec3(.105, .008, .014), vec3(.02, .002, .006), smoothstep(lipLow, lipTop, q.y)); m = mix(m, vec3(.72, .13, .15), inside(1. - length((q - vec2(0., 374. + uMouth.z * .5 + uMouth.y * .98)) / vec2(uMouth.x * .56, 7. + uMouth.y * .3)), w * .06));
    m = mix(m, vec3(1., .98, .93) * mix(1., .8, smoothstep(.6, 1., abs(x))), inside(lipTop + uExtra.y * min(16., uMouth.y * .42) * pow(k, .3) - q.y, w)); c = mix(c, m, hole);
    float edge = max(inside((3.1 - abs(q.y - lipTop)) * slope, w), inside(2.7 - abs(q.y - lipLow) * inversesqrt(1. + pow(uMouth.y * x / (uMouth.x * max(.25, r)), 2.)), w)) * on;
    float ends = 0.; for (int i = 0; i < 2; i++) { float s = i == 0 ? -1. : 1.; vec2 p = vec2(uMouth.x * s, 374. - uMouth.z * .5 + uMouth.w * s); ends = max(ends, inside(3.1 - length(q - p), w)); ends = max(ends, (1. - uBrows.w) * smoothstep(4., 14., uMouth.z) * inside(line(q, p + vec2(4. * s, -6.), p + vec2(-3. * s, 2.), 2.8), w)); }
    c = mix(c, uLip, max(edge, ends));
  }
  c = mix(c, uDark, .3 * inside(line(q, vec2(-12., 447.), vec2(12., 447.), 2.2), w));
  // Fräknar över näsan
  if (uExtra.z > 0.) { vec2 f = vec2(abs(q.x + 3.), q.y); float spots = 0.; spots = max(spots, inside(3.2 - length(f - vec2(48., 312.)), w)); spots = max(spots, inside(2.6 - length(f - vec2(66., 324.)), w)); spots = max(spots, inside(2.8 - length(f - vec2(34., 326.)), w)); spots = max(spots, inside(2.4 - length(f - vec2(82., 314.)), w)); spots = max(spots, inside(2.5 - length(f - vec2(54., 338.)), w)); c = mix(c, uDark, .6 * uExtra.z * spots); }
  diffuseColor.rgb = c; shine = mix(.05, .22, eyes); if (spark > .5) glowing = max(glowing, .03);
}`;

const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), hex = v => '#' + v.map(x => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, '0')).join('');
export const mul = (c, f) => hex(rgb(c).map(x => x * f)), blend = (a, b, t) => { const q = rgb(b); return hex(rgb(a).map((x, i) => x + (q[i] - x) * t)); };
const lightness = c => new THREE.Color(c).getHSL({}).l;
/* Ögonfärgen följer hårfärgen om inget annat är sagt */
const eyesFor = hair => { const { h, l } = new THREE.Color(hair).getHSL({}); return l > 0.5 ? '#3f86c8' : h < 0.07 && l > 0.2 ? '#4f9a58' : l < 0.03 ? '#6b3f22' : '#8a5024'; };

export function makeFace() {
  const v4 = () => ({ value: new THREE.Vector4() }), col = () => ({ value: new THREE.Color() }), u = { uSkin: col(), uDark: col(), uWarm: col(), uBrow: col(), uLip: col(), uIris: col(), uEyes: v4(), uBrows: v4(), uMouth: v4(), uExtra: v4(), uGaze: v4() };
  const material = makeMatte({ vertexColors: false, paint: { key: 'ansikte', uniforms: u, pars, vertex: 'vFace = uv;', functions, fragment } });
  const now = { ...base }, gaze = { x: 0, y: 0, wx: 0, wy: 0 }, dart = { x: 0, y: 0, t: 1 }; let want = base, name = 'glad', shut = 0, wait = 2, wink = 0, freckles = 0;
  const write = () => {
    const n = now, lid = Math.max(0, 1 - shut), one = wink > 0 ? 0 : lid;
    u.uEyes.value.set(n.open * lid, n.open * one, n.squint, n.pupil); u.uBrows.value.set(n.lift, n.lift + n.odd, n.tilt, n.round); u.uMouth.value.set(n.width, n.gap, n.smile, n.skew); u.uExtra.value.set(n.happy, n.teeth, freckles, n.blush * (lightness(skin) > 0.4 ? 0.7 : 0.45)); u.uGaze.value.set(gaze.x + dart.x, gaze.y + dart.y, 0, 0);
  };
  let skin = '#f0b48c';
  return {
    material,
    paint(skinColor, hair, { eyes = eyesFor(hair), spots = 0 } = {}) {
      skin = skinColor; freckles = spots; u.uSkin.value.set(skin); u.uDark.value.set(mul(skin, 0.62)); u.uWarm.value.set(blend(skin, '#d8452f', 0.42)); u.uBrow.value.set(mul(hair, lightness(hair) > 0.45 ? 0.62 : 0.85)); u.uLip.value.set(blend(skin, '#8a2a22', 0.62)); u.uIris.value.set(eyes); write();
    },
    get mood() { return name; },
    feel(mood) { if (mood === name) return; name = mood; want = MOODS[mood] ?? base; },
    /* Blicken: x åt höger på bilden, y nedåt, båda mellan -1 och 1 */
    look(x, y) { gaze.wx = clamp(x, -1, 1); gaze.wy = clamp(y, -1, 1); },
    wink(seconds = 0.4) { wink = seconds; },
    update(dt, talk = 0) {
      const k = damp(13, dt); for (const key in now) now[key] += (want[key] - now[key]) * k;
      now.gap = Math.max(0, now.gap + talk);
      gaze.x += (gaze.wx - gaze.x) * damp(16, dt); gaze.y += (gaze.wy - gaze.y) * damp(16, dt);
      if ((dart.t -= dt) < 0) { dart.t = 0.5 + Math.random() * 1.8; dart.x = (Math.random() - 0.5) * 0.16; dart.y = (Math.random() - 0.5) * 0.1; }   // blicken är aldrig helt stilla
      wink = Math.max(0, wink - dt); wait -= dt; if (wait < 0) { shut = Math.min(1, shut + dt * 15); if (shut === 1) wait = 1.4 + Math.random() * 3.2 + (Math.random() < 0.15 ? -1.3 : 0); } else shut = Math.max(0, shut - dt * 9);
      write();
    },
    /* Direkt till minen, utan övergång. Används för porträtt. */
    snap(mood = name) { name = mood; want = MOODS[mood]; Object.assign(now, want); shut = wink = 0; gaze.x = gaze.wx; gaze.y = gaze.wy; dart.x = dart.y = 0; write(); },
  };
}
