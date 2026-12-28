/* Ytor: hur allt i spelet tar emot ljus. three.js Lambert-material byggs om en gång för alla, med mjukare skuggkant,
   blänk, himlens färg i kanterna, glitter i snö och socker, och ett dis som tätnar mot marken och ljusnar mot solen.

   Alla material delar samma uniformer (air). Ett temabyte ändrar därför hela världen på en gång.
   Hörnens färg har fyra värden: rött, grönt, blått och yta. Yta 0 till 1 = hur blank delen är. Yta under 0 = delen lyser. */
import * as THREE from '../../vendor/three/three.module.js';

const colour = hex => ({ value: new THREE.Color(hex) });
export const air = {
  bend: { value: new THREE.Vector2(0, 0.0005) },              // världen buktar: x = sidled, y = nedåt
  time: { value: 0 }, wind: { value: 1 }, way: { value: 0 },   // way = hur långt banan har flyttats, så att glittret följer med marken
  rim: colour('#a9cbdc'), sky: colour('#4b88b8'), horizon: colour('#f6cdb0'), ground: colour('#dfe6ee'),
  toSun: { value: new THREE.Vector3(0.2, 0.3, -0.93).normalize() }, mist: colour('#ffd9b0'), haze: { value: 0.35 },   // toSun = mot solen på himlen, där diset glöder. Ljuset på figurerna kommer från andra hållet (se ritare.js).
  glitter: { value: 0 },
  gap: { value: new THREE.Vector4(0, 0, 0, 0) },               // hål i marken: x från, x till, z från, z till. Inget hål när x från = x till.
  path: { value: new THREE.Vector4(0, 0, 0, 0) },              // en väg där det som växer dyker ned och ger plats, till exempel för godiståget. Samma ordning som gap.
  cheer: { value: 0 },                                         // 0 till 1 = så mycket djuren vid vägen hejar
  mask: { value: 1 },                                          // 1 = bildens fjärde kanal är glöd (se bild.js), 0 = vanlig genomskinlighet
};
const shared = { uBend: air.bend, uTime: air.time, uWind: air.wind, uWay: air.way, uRim: air.rim, uSky: air.sky, uHorizon: air.horizon, uGround: air.ground, uToSun: air.toSun, uMist: air.mist, uHaze: air.haze, uGlitter: air.glitter, uGap: air.gap, uPath: air.path, uCheer: air.cheer, uMask: air.mask };

/* ---------- Ändringar som gäller alla material ---------- */
const chunk = THREE.ShaderChunk;
chunk.common += `
uniform vec2 uBend; uniform vec3 uToSun, uMist; uniform float uHaze, uMask;
#ifndef GLOW
#define GLOW 0.
#endif`;
/* Världen buktar: marken rullar över ett krön och vägen svänger mjukt. Det görs på grafikkortet för allt som ritas,
   så reglerna räknar fortfarande med en rak bana. Kameror utan perspektiv (skuggorna) påverkas inte. */
export const BEND = 'if (projectionMatrix[2][3] == -1. && mvPosition.z < 0.) mvPosition.xy += vec2(uBend.x, -uBend.y) * mvPosition.z * mvPosition.z;';
chunk.project_vertex = chunk.project_vertex.replace('gl_Position = projectionMatrix * mvPosition;', `${BEND}\ngl_Position = projectionMatrix * mvPosition;`);

/* Ljuset smyger mjukt runt kanten, och är lite varmare där det tar slut. Blänket är litet och skarpt på blanka ytor. */
chunk.lights_lambert_pars_fragment = `
varying vec3 vViewPosition;
struct LambertMaterial { vec3 diffuseColor; float specularStrength; float gloss; };
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float nl = dot(geometryNormal, directLight.direction), lit = smoothstep(-.2, .94, nl);
  reflectedLight.directDiffuse += directLight.color * lit * mix(vec3(1.1, .84, .78), vec3(1.), smoothstep(.04, .55, lit)) * BRDF_Lambert(material.diffuseColor);
  float nh = saturate(dot(geometryNormal, normalize(directLight.direction + geometryViewDir))), g = material.gloss;
  reflectedLight.directSpecular += directLight.color * pow(nh, exp2(3. + 6.5 * g)) * g * (.05 + .3 * g) * smoothstep(0., .2, nl);
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert(material.diffuseColor);
}
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert
/* Starkt ljus planar ut i stället för att klippas till vitt, och färgen är kvar */
vec3 shoulder(vec3 c) { float m = max(c.r, max(c.g, c.b)); if (m <= .68) return c; float k = .68 + .32 * (1. - exp((.68 - m) / .32)); return mix(c * (k / m), vec3(k), .3 * smoothstep(1., 2.6, m)); }`;
chunk.lights_lambert_fragment += '\nmaterial.gloss = 0.;';
chunk.opaque_fragment = `
#ifdef LAMBERT
  outgoingLight = shoulder(outgoingLight);
#endif
#ifdef OPAQUE
  diffuseColor.a = uMask > .5 ? saturate(GLOW) : 1.;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`;

/* Diset: tätare långt bort och nära marken, och varmt åt det håll där solen står */
chunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth; varying vec2 vFogAir;\n#endif';
chunk.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z; { vec3 fogWay = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz; vFogAir = vec2(dot(normalize(fogWay), uToSun), fogWay.y + cameraPosition.y); }
#endif`;
chunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; uniform float fogNear, fogFar; varying float vFogDepth; varying vec2 vFogAir;\n#endif';
chunk.fog_fragment = `#ifdef USE_FOG
  float fogFactor = smoothstep( fogNear, fogFar, vFogDepth ); fogFactor = max(fogFactor, uHaze * exp(-max(vFogAir.y, 0.) * .22) * smoothstep(16., 92., vFogDepth));
  float fogSun = saturate(vFogAir.x * .5 + .5); fogSun *= fogSun; fogSun *= fogSun;
  gl_FragColor.rgb = mix( gl_FragColor.rgb, mix(fogColor, uMist, fogSun * .8), fogFactor );
  #ifdef OPAQUE
    if (uMask > .5) gl_FragColor.a *= 1. - fogFactor;
  #endif
#endif`;
THREE.Material.prototype.onBeforeCompile = function (s) { if (!this.isShaderMaterial) Object.assign(s.uniforms, shared); };

/* Det som står på marken försvinner där marken är borta. Platsen är foten på varje kopia, eller sakens egen mittpunkt. */
const FOOT = `vec4 foot = vec4(0., 0., 0., 1.);
  #ifdef USE_INSTANCING
    foot = instanceMatrix * foot;
  #endif
  foot = modelMatrix * foot;`;
const ROOTED = { head: 'uniform vec4 uGap, uPath;\n',
  duck: `if (uPath.y > uPath.x) { ${FOOT} transformed *= 1. - smoothstep(uPath.x - 1., uPath.x, foot.x) * smoothstep(uPath.y + 1., uPath.y, foot.x) * smoothstep(uPath.z, uPath.z + 7., foot.z) * smoothstep(uPath.w, uPath.w - 5., foot.z); }`,
  body: `if (uGap.y > uGap.x) { ${FOOT} if (foot.x > uGap.x && foot.x < uGap.y && foot.z > uGap.z && foot.z < uGap.w) gl_Position = vec4(3., 3., 3., 1.); }` };
/* Ljussken och annat som ritas som punkter: varje punkt är sin egen fot */
export function rootPoints(m) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, shared); s.vertexShader = ROOTED.head + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n{ vec4 foot = modelMatrix * vec4(position, 1.); if (foot.x > uGap.x && foot.x < uGap.y && foot.z > uGap.z && foot.z < uGap.w) gl_Position = vec4(3., 3., 3., 1.); }'); };
  m.customProgramCacheKey = () => 'rotad'; return m;
}

/* ---------- Spelets egna material ---------- */
/* sway = svajar i vinden, flap = vingslag, wings = vingar som kan fällas ihop (aWing: 0 = hopfällda, 1 = flyger), hop = hejar med spelaren (alla kräver instanser). gloss = lägsta blankhet, för ytor utan hörnfärger.
   glitter = hur mycket snö och socker gnistrar. fade = kan tonas bort med m.userData.fade.value, utan att bli genomskinlig på riktigt.
   glow = hela saken glöder lite, som stjärnorna. hole = marken själv, som klipps bort där air.gap är öppet. rooted = står på marken och försvinner om den är borta.
   paint = egen målning på ytan: { key, uniforms, pars, vertex, fragment, functions } (se ansikte.js och vatten.js). */
export function makeMatte({ sway = false, flap = false, wings = false, hop = false, gloss = 0, glitter = 0, fade = false, wet = 0, glow = 0, hole = false, rooted = false, paint = null, ...rest } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...rest }), own = { uGloss: { value: gloss }, uGlint: { value: glitter }, uFade: { value: 1 }, uWet: { value: wet }, uOwnGlow: { value: glow } };
  m.userData.fade = own.uFade; m.userData.gloss = own.uGloss; m.userData.wet = own.uWet; m.userData.glint = own.uGlint; m.userData.glow = own.uOwnGlow;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, own, paint?.uniforms);
    if (paint?.vertex) s.vertexShader = s.vertexShader.replace('void main() {', `${paint.pars ?? ''}\nvoid main() {\n${paint.vertex}`);
    if (sway || flap || wings || hop) s.vertexShader = `uniform float uTime, uWind, uCheer;\n${wings ? 'attribute float aWing;\n' : ''}` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float phase = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .4;
      ${sway ? `float lean = position.y * position.y * .0045 * uWind; transformed.x += (sin(uTime * (1. + uWind * .5) + phase) + .35 * sin(uTime * 2.7 + phase * 3.) + .4 * (uWind - 1.)) * lean; transformed.z += cos(uTime * 1.1 + phase) * lean * .6;`
        : hop ? `if (uCheer > .01) { float up = abs(sin(uTime * 7.2 + phase * 2.3)); transformed.y *= 1. + uCheer * .16 * (up - .45); transformed.y += uCheer * up * .42; }`
        : wings ? `float span = max(0., abs(position.x) - .1); transformed.x -= sign(position.x) * span * .84 * (1. - aWing); transformed.z += span * .5 * (1. - aWing); transformed.y += span * (aWing * (.15 + .85 * sin(uTime * 24. + phase * 9.)) - .12 * (1. - aWing));`
        : `float span = abs(position.x), beat = uTime * (8. + .6 * sin(phase * 5.)) + phase * 9., rest = smoothstep(-.35, .5, sin(uTime * .7 + phase * 3.)); transformed.y += span * mix(.22, sin(beat) * .6, rest) + max(0., span - .5) * mix(-.2, sin(beat - .9) * .7, rest);`}`);
    if (rooted) s.vertexShader = ROOTED.head + s.vertexShader.replace('#include <project_vertex>', `${ROOTED.duck}\n#include <project_vertex>`).replace('#include <fog_vertex>', `#include <fog_vertex>\n${ROOTED.body}`);
    if (hole || paint?.flat) s.vertexShader = 'varying vec2 vFlat;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvFlat = (modelMatrix * vec4(transformed, 1.)).xz;');
    s.fragmentShader = `uniform vec3 uRim, uSky, uHorizon, uGround; uniform float uGloss, uGlint, uGlitter, uFade, uWay, uTime, uWet, uOwnGlow;\nfloat glowing = 0.;\n#define GLOW glowing\n${hole || paint?.flat ? 'varying vec2 vFlat;' : ''}${hole ? 'uniform vec4 uGap;' : ''}\n${paint?.pars ?? ''}\n${paint?.functions ?? ''}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `
        ${hole ? 'if (vFlat.x > uGap.x && vFlat.x < uGap.y && vFlat.y > uGap.z && vFlat.y < uGap.w) discard;' : ''}
        float shine = uGloss;
        #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR )
          diffuseColor.rgb *= vColor.rgb;
          #ifdef USE_COLOR_ALPHA
            glowing = max(0., -vColor.a); shine = max(shine, vColor.a);
          #endif
        #endif
        ${paint?.fragment ?? ''}
        ${fade ? '{ vec2 p = floor(mod(gl_FragCoord.xy, 4.)); float grid = mod(p.x * 5. + p.y * 9. + p.x * p.y * 3., 16.) / 16.; if (uFade <= grid + .02) discard; }' : ''}`)
      .replace('#include <lights_lambert_fragment>', '#include <lights_lambert_fragment>\nmaterial.gloss = shine;')
      .replace('#include <opaque_fragment>', `
        vec3 eye = normalize(vViewPosition), up = viewMatrix[1].xyz, mirror = reflect(-eye, normal);
        float side = 1. - saturate(dot(normal, eye)), edge = side * side * side, high = dot(normal, up);
        // Himlens färg speglar sig, mest i kanten och på blanka ytor
        float upward = dot(mirror, up); vec3 heaven = upward > 0. ? mix(uHorizon, uSky, sqrt(upward)) : mix(uHorizon, uGround, min(1., -upward * 3.));
        outgoingLight += reflectedLight.directSpecular + heaven * shine * (.05 + .2 * shine + .55 * edge * shine) * (1. - .75 * uWet);
        outgoingLight += uRim * edge * (.1 + diffuseColor.rgb * .42) * (.55 + .45 * high);
        ${wet ? `{ float pool = shine * uWet; outgoingLight = mix(outgoingLight, heaven, pool * (.12 + .75 * edge)); }` : ''}
        if (uGlitter * uGlint > 0.) {   // enstaka korn i snön och sockret som blixtrar till när man rör sig, bara där solen når
          vec3 spot = (vec4(-vViewPosition, 0.) * viewMatrix).xyz + cameraPosition; vec2 q = vec2(spot.x + spot.y * .7, spot.z - uWay) * 9. + sin(vec2(spot.z - uWay, spot.x) * 3.7), cell = floor(q);
          float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453), k = fract(h * 91.7); vec2 at = fract(q) - .5 - (vec2(k, fract(h * 31.3)) - .5) * .7;
          float flash = step(.8, h) * pow(.5 + .5 * sin(h * 6283. + dot(eye, vec3(23., 11., 17.)) + uTime * (.6 + k)), 14.), sunny = smoothstep(.12, .4, reflectedLight.directDiffuse.g);
          float grain = flash * sunny * smoothstep(.05 + .07 * k, .0, length(at)) * smoothstep(26., 7., vViewPosition.z) * uGlitter * uGlint * smoothstep(.5, .85, min(diffuseColor.r, diffuseColor.b));
          outgoingLight += grain * 2.; glowing = max(glowing, grain);
        }
        if (glowing > 0.) outgoingLight = max(outgoingLight, diffuseColor.rgb * (.85 + .4 * glowing));
        glowing = max(glowing, uOwnGlow);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `matte${sway}${flap}${wings}${hop}${fade}${wet > 0}${hole}${rooted}${paint?.key ?? ''}`;
  return m;
}

/* En såpbubbla som skimrar i alla färger längs kanten. body = hur tät den bortre väggen är (0-1), så att det som är i bubblan syns mot en mörk botten.
   wobble = hur mycket den gungar. Den skriver inget i glödmasken, annars skulle hela bubblan lysa. */
export function makeBubble({ body = 0, wobble = 1 } = {}) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: body > 0 ? THREE.DoubleSide : THREE.FrontSide, forceSinglePass: false, uniforms: { uBend: air.bend, uTime: air.time, uBody: { value: body }, uWobble: { value: wobble } },
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform vec2 uBend; uniform float uTime, uWobble; varying vec3 vN, vV, vP;
      void main() { vec3 p = position * (1. + uWobble * .025 * (sin(uTime * 5. + position.y * 4.) + sin(uTime * 4.1 + position.x * 5.))); vec4 mvPosition = modelViewMatrix * vec4(p, 1.); vV = -mvPosition.xyz; vN = normalMatrix * normal; vP = position; ${BEND} gl_Position = projectionMatrix * mvPosition; }`,
    fragmentShader: `uniform float uTime, uBody; varying vec3 vN, vV, vP;
      void main() { vec3 n = normalize(vN); float side = 1. - abs(dot(n, normalize(vV))), edge = smoothstep(.25, .95, side), h = side * 1.3 + vP.y * .3 + .1 * sin(uTime * 1.7 + vP.x * 4.) + uTime * .07;
        #ifdef FLIP_SIDED
          gl_FragColor = vec4(mix(vec3(.1, .02, .5), vec3(.75, .03, .5), smoothstep(-.7, .9, vP.y + .25 * sin(uTime * 1.3 + vP.x * 3.))), uBody);
          #include <colorspace_fragment>
          return;
        #endif
        vec3 film = .5 + .5 * cos(6.2832 * (h + vec3(0., .33, .67)));
        float shine = smoothstep(.93, .975, dot(n, normalize(vec3(-.45, .62, .62)))) + .5 * smoothstep(.965, .985, dot(n, normalize(vec3(.5, -.45, .74))));
        gl_FragColor = vec4(film + shine, clamp(mix(.09, .92, edge * edge) + shine, 0., 1.));
        #include <colorspace_fragment>
      }` });
}
/* En jämntjock kant runt en form: samma form en gång till, lite större och vänd ut och in. width i meter. */
export const makeEdge = (color = '#ffffff', width = 0.045) => new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uBend: air.bend, uColor: colour(color), uWidth: { value: width } },
  vertexShader: `uniform vec2 uBend; uniform float uWidth; void main() { vec4 mvPosition = modelViewMatrix * vec4(position, 1.); mvPosition.xyz += normalize(normalMatrix * normal) * uWidth; ${BEND} gl_Position = projectionMatrix * mvPosition; }`,
  fragmentShader: `uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, .12);
    #include <colorspace_fragment>
  }` });
/* Ljuskägla: tätast i mitten och närmast lampan, mjuk i kanten. Den tonar ut när kameran kommer nära, så att den aldrig bländar. */
export function makeBeam(color, opacity = 0.4) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uBend: air.bend, uColor: colour(color), uOpacity: { value: opacity } },
    vertexShader: `varying float vAlong; varying vec3 vSide, vEye; uniform vec2 uBend; void main() { vAlong = uv.y; vSide = normalMatrix * normal; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); vEye = -mvPosition.xyz; ${BEND} gl_Position = projectionMatrix * mvPosition; }`,
    fragmentShader: 'varying float vAlong; varying vec3 vSide, vEye; uniform vec3 uColor; uniform float uOpacity; void main() { float f = abs(dot(normalize(vSide), normalize(vEye))), far = length(vEye); gl_FragColor = vec4(uColor, uOpacity * f * f * vAlong * smoothstep(4., 15., far) * smoothstep(120., 60., far)); }' });
}
