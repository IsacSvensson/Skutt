/* Alla himlar och ljus på ett ställe. Varje värld har fyra teman, som byts under klättringen i Fjälltoppen.

   sky = himlens färger uppifrån och ned, ridge = bergen vid horisonten (solsida, skuggsida), stars = hur många stjärnor.
   sun = solens färg och styrka, fill = ljuset från himlen och från marken och dess styrka (det som syns i skuggorna).
   from = riktningen till solen: vänster är minus, bakom kameran är plus. Låg sol ger långa skuggor.
   mist = disets färg mot solen, haze = hur tätt det ligger längs marken. grade = färgtonen på hela bilden (se bild.js).
   Övriga flaggor väljer vad som målas på himlen (himmel.js). */
const day = [-0.62, 0.66, 0.36], low = [-0.8, 0.4, 0.3], dusk = [-0.76, 0.54, 0.32], moon = [-0.5, 0.74, 0.34];

export const THEMES = {
  /* ---------- Vinter ---------- */
  dag: { sky: ['#1f6fc0', '#58a6e0', '#a9d6f0', '#d9edf8', '#e2f0fa'], ridge: ['#ffffff', '#a9c6e0'], stars: 0, sun: ['#ffeecb', 3.25], fill: ['#a2c8f6', '#c4d8f0', 1.3], from: day, mist: '#fffaf0', haze: 0.3,
    grade: { sat: 1.12, contrast: 1.07, gain: [1.01, 1, 1], lift: [0, 0.004, 0.012], vignette: 0.3, edge: [0.35, 0.45, 0.7] } },
  skymning: { sky: ['#274f93', '#6a78b8', '#e0a0a8', '#ffc296', '#ffd0a4'], ridge: ['#ffe2d2', '#a48fb8'], stars: 0.5, sun: ['#ffba80', 3.6], fill: ['#a2b4f0', '#d9b6d6', 1.35], from: low, mist: '#ffdca0', haze: 0.42,
    grade: { sat: 1.14, contrast: 1.07, gain: [1.03, 0.99, 0.98], lift: [0.008, 0, 0.02], vignette: 0.42, edge: [0.4, 0.28, 0.55] } },
  natt: { sky: ['#081a3a', '#123464', '#25569a', '#4c86c0', '#6a9ccc'], ridge: ['#9fc2ea', '#36588a'], stars: 1, sun: ['#c4dcff', 2], fill: ['#7ea6ee', '#6d86bc', 1.25], from: moon, mist: '#b4d8ff', haze: 0.4,
    grade: { sat: 1.12, contrast: 1.06, gain: [0.97, 1, 1.05], lift: [0, 0.004, 0.018], vignette: 0.5, edge: [0.16, 0.2, 0.45], glow: 1.2 } },
  norrsken: { sky: ['#041226', '#08264a', '#104a68', '#2a7480', '#4a9a9a'], ridge: ['#a8dcdc', '#2f6878'], stars: 1, aurora: true, sun: ['#d4f0ff', 1.95], fill: ['#84a8ec', '#5f82b4', 1.25], from: moon, mist: '#8cecd4', haze: 0.42,
    grade: { sat: 1.12, contrast: 1.07, gain: [0.98, 1.01, 1.03], lift: [0, 0.008, 0.016], vignette: 0.5, edge: [0.12, 0.24, 0.42], glow: 1.3 } },
  /* ---------- Djungel ---------- */
  djungel: { jungle: true, sky: ['#2f97c8', '#7fcfdc', '#c8ecd4', '#e4f2c0', '#d2e8ae'], ridge: ['#74b070', '#38784e'], stars: 0, sun: ['#fff0b8', 3.7], fill: ['#bfe8d8', '#8fae5c', 1.15], from: day, mist: '#fff6c0', haze: 0.5, rays: 1,
    grade: { sat: 1.16, contrast: 1.09, gain: [1.02, 1.01, 0.96], lift: [0, 0.006, 0.004], vignette: 0.4, edge: [0.22, 0.4, 0.25] } },
  solnedgang: { jungle: true, sky: ['#3a4a94', '#b8648e', '#f79a62', '#ffc474', '#ffc488'], ridge: ['#a8685c', '#5a4a5c'], stars: 0.2, sun: ['#ffac58', 3.9], fill: ['#d8a8c4', '#94804c', 1.15], from: low, mist: '#ffd890', haze: 0.55, rays: 1.2,
    grade: { sat: 1.15, contrast: 1.09, gain: [1.05, 0.98, 0.94], lift: [0.012, 0.002, 0.01], vignette: 0.46, edge: [0.42, 0.24, 0.32] } },
  djungelnatt: { jungle: true, sky: ['#04121e', '#08303c', '#125648', '#28786a', '#2f7a68'], ridge: ['#1f5c4c', '#0c322e'], stars: 1, moon: true, sun: ['#bfe8ff', 2], fill: ['#6cc4b8', '#4a7a58', 1.2], from: moon, mist: '#8cf0d0', haze: 0.55, rays: 0.5,
    grade: { sat: 1.18, contrast: 1.08, gain: [0.94, 1.02, 1.02], lift: [0, 0.01, 0.012], vignette: 0.55, edge: [0.08, 0.24, 0.26], glow: 1.35 } },
  guldstaden: { jungle: true, sky: ['#2c1c52', '#643a78', '#c06c5c', '#f4b450', '#e8b458'], ridge: ['#b8803c', '#64483c'], stars: 0.7, gold: true, sun: ['#ffd05c', 3.5], fill: ['#c09ad0', '#94783c', 1.2], from: low, mist: '#ffe08c', haze: 0.5, rays: 1.3,
    grade: { sat: 1.16, contrast: 1.09, gain: [1.05, 1, 0.92], lift: [0.012, 0.004, 0.006], vignette: 0.5, edge: [0.4, 0.26, 0.2], glow: 1.2 } },
  /* ---------- Godis ---------- */
  sockerhimmel: { candy: true, cotton: '#fff4fa', sky: ['#48b4f2', '#90daf8', '#ffd4ea', '#ffe4f0', '#ffd8ea'], ridge: ['#ffffff', '#ffb4d8'], stars: 0, sun: ['#fff2d4', 3.3], fill: ['#c4e2ff', '#ffb8dc', 1.45], from: day, mist: '#fff4e4', haze: 0.35,
    grade: { sat: 1.16, contrast: 1.05, gain: [1.01, 1, 1.01], lift: [0.012, 0, 0.012], vignette: 0.26, edge: [0.75, 0.4, 0.75], glow: 1 } },
  persika: { candy: true, cotton: '#ffe0c8', sky: ['#7a70e0', '#dc88d4', '#ffac94', '#ffd49c', '#ffcfa8'], ridge: ['#ffffff', '#ffac98'], stars: 0.2, sun: ['#ffc488', 3.6], fill: ['#d0b4ff', '#ffa8bc', 1.35], from: low, mist: '#ffe4a8', haze: 0.4,
    grade: { sat: 1.14, contrast: 1.07, gain: [1.03, 0.99, 0.98], lift: [0.014, 0, 0.012], vignette: 0.36, edge: [0.6, 0.3, 0.55] } },
  lakritsnatt: { candy: true, cotton: '#6a58b0', sky: ['#160e42', '#34207a', '#6440b0', '#9a64d0', '#b47cd4'], ridge: ['#d0b4ff', '#7a54bc'], stars: 1, sun: ['#e4d0ff', 2.1], fill: ['#a48cff', '#b06cc4', 1.35], from: moon, mist: '#f0b8ff', haze: 0.42,
    grade: { sat: 1.18, contrast: 1.07, gain: [1.01, 0.97, 1.06], lift: [0.01, 0, 0.024], vignette: 0.5, edge: [0.24, 0.12, 0.45], glow: 1.35 } },
  regnbage: { candy: true, rainbow: true, cotton: '#ffffff', sky: ['#2f9fee', '#84d4fa', '#d0f2fa', '#fff2dc', '#ffe8e0'], ridge: ['#ffffff', '#ffc4dc'], stars: 0, sun: ['#fff2c8', 3.5], fill: ['#c4ecff', '#ffc8d8', 1.45], from: day, mist: '#fff8dc', haze: 0.32,
    grade: { sat: 1.2, contrast: 1.06, gain: [1.01, 1, 1], lift: [0.01, 0.002, 0.012], vignette: 0.24, edge: [0.7, 0.45, 0.75], glow: 1.15 } },
  /* ---------- TV-spel ---------- */
  pixelhimmel: { game: true, sky: ['#2478e8', '#52aefa', '#a0dcff', '#d8f4f8', '#d4f4e8'], ridge: ['#88dc84', '#40a078'], stars: 0, sun: ['#fff2c8', 3.6], fill: ['#b4dcff', '#b4d48c', 1.25], from: day, mist: '#fffce0', haze: 0.3,
    grade: { sat: 1.18, contrast: 1.08, gain: [1.01, 1.01, 0.99], lift: [0, 0.004, 0.01], vignette: 0.28, edge: [0.35, 0.4, 0.75] } },
  lavahimmel: { game: true, lava: true, sky: ['#42184e', '#a82c50', '#fb6c34', '#ffb850', '#ffb870'], ridge: ['#b8505c', '#5c2850'], stars: 0.3, sun: ['#ffa860', 3.7], fill: ['#d890c4', '#d8785c', 1.2], from: low, mist: '#ffc060', haze: 0.55, heat: 1,
    grade: { sat: 1.16, contrast: 1.1, gain: [1.06, 0.97, 0.93], lift: [0.018, 0.002, 0.008], vignette: 0.48, edge: [0.45, 0.15, 0.25], glow: 1.25 } },
  neonnatt: { game: true, neon: true, sky: ['#0a0630', '#24105e', '#5c1c9c', '#c040b8', '#a850c4'], ridge: ['#5cf0ff', '#5028a0'], stars: 1, sun: ['#d4c4ff', 2.1], fill: ['#8c84ff', '#a054d0', 1.3], from: moon, mist: '#ff8cf0', haze: 0.45,
    grade: { sat: 1.22, contrast: 1.09, gain: [1, 0.97, 1.07], lift: [0.008, 0, 0.026], vignette: 0.52, edge: [0.2, 0.08, 0.5], glow: 1.5 } },
  ovader: { game: true, storm: true, sky: ['#26384e', '#466478', '#7ca0ac', '#b4d0cc', '#bcd4cc'], ridge: ['#7ca49c', '#406470'], stars: 0, sun: ['#eefae0', 2.5], fill: ['#a8c4d4', '#88a088', 1.45], from: moon, mist: '#e8fff0', haze: 0.55,
    grade: { sat: 0.98, contrast: 1.1, gain: [0.98, 1.01, 1.01], lift: [0, 0.006, 0.01], vignette: 0.5, edge: [0.2, 0.28, 0.36] } },
  /* ---------- Musik ---------- */
  blatimmen: { music: true, low: '255,142,120', cotton: '#4b4f80', sky: ['#0c1540', '#203478', '#5058a4', '#c46c90', '#8c68a4'], ridge: ['#5464a0', '#283468'], stars: 0.6, sun: ['#ffa884', 2.7], fill: ['#8ca4ff', '#8468b0', 1.55], from: dusk, mist: '#ff9cb0', haze: 0.45,
    grade: { sat: 1.16, contrast: 1.08, gain: [1.02, 0.98, 1.04], lift: [0.01, 0, 0.022], vignette: 0.5, edge: [0.22, 0.14, 0.42], glow: 1.35 } },
  regnkvall: { music: true, rain: true, low: '150,176,190', cotton: '#3b4a5c', sky: ['#0e1828', '#20364c', '#3c566c', '#648090', '#54707e'], ridge: ['#46606c', '#22343e'], stars: 0, sun: ['#ffdca4', 2.3], fill: ['#8cb8e4', '#60789a', 1.7], from: moon, mist: '#ffd8a0', haze: 0.6,
    grade: { sat: 1.08, contrast: 1.1, gain: [0.98, 1, 1.05], lift: [0, 0.004, 0.018], vignette: 0.55, edge: [0.14, 0.2, 0.36], glow: 1.5 } },
  dimma: { music: true, low: '255,160,86', disc: '#ffcf96', cotton: '#74484f', sky: ['#1c1230', '#482c54', '#8c5058', '#d8885c', '#a86c64'], ridge: ['#805460', '#40284c'], stars: 0.1, sun: ['#ff9c50', 2.8], fill: ['#d49cc4', '#8c607c', 1.45], from: dusk, mist: '#ffb870', haze: 0.7,
    grade: { sat: 1.12, contrast: 1.08, gain: [1.05, 0.98, 0.98], lift: [0.014, 0.002, 0.016], vignette: 0.52, edge: [0.32, 0.16, 0.28], glow: 1.35 } },
  scenljus: { music: true, beams: true, sky: ['#05041c', '#140c44', '#341c74', '#8c2c94', '#5c308c'], ridge: ['#5c44a0', '#221648'], stars: 1, sun: ['#d8c0ff', 2], fill: ['#8c7cff', '#8054b8', 1.4], from: moon, mist: '#e88cff', haze: 0.5,
    grade: { sat: 1.22, contrast: 1.09, gain: [1.02, 0.96, 1.08], lift: [0.012, 0, 0.028], vignette: 0.55, edge: [0.18, 0.06, 0.42], glow: 1.6 } },
  /* ---------- Skateboard ---------- */
  strand: { sea: true, cotton: '#ffffff', sky: ['#1c84d8', '#4fb4ee', '#9fdcf4', '#dff4f4', '#d8f2f0'], ridge: ['#8fd0c0', '#4f9fb0'], stars: 0, sun: ['#fff0cc', 3.3], fill: ['#a8dcff', '#ffe0b8', 1.35], from: day, mist: '#fffbe8', haze: 0.22,
    grade: { sat: 1.16, contrast: 1.07, gain: [1.02, 1, 0.98], lift: [0.004, 0.004, 0.008], vignette: 0.28, edge: [0.3, 0.42, 0.6] } },
  flamingokvall: { sea: true, low: '255,190,110', disc: '#ffe2a0', cotton: '#ff9a9c', sky: ['#5a3fa8', '#b45cb8', '#ff8a92', '#ffc58a', '#ffc79c'], ridge: ['#c8709c', '#8a4f9c'], stars: 0.1, sun: ['#ffb878', 3.1], fill: ['#e8a8e0', '#ffb090', 1.4], from: dusk, mist: '#ffd9a0', haze: 0.4,
    grade: { sat: 1.15, contrast: 1.08, gain: [1.05, 0.98, 0.99], lift: [0.012, 0.002, 0.014], vignette: 0.42, edge: [0.42, 0.18, 0.4], glow: 1.15 } },
  strandnatt: { sea: true, cotton: '#33508a', sky: ['#07143c', '#12306c', '#235a94', '#4590b0', '#3b7c9e'], ridge: ['#3a6a94', '#1a3a64'], stars: 1, sun: ['#cfe0ff', 2.3], fill: ['#7ca4f0', '#4f80a8', 1.5], from: moon, mist: '#bfe4ff', haze: 0.35,
    grade: { sat: 1.12, contrast: 1.08, gain: [0.98, 1, 1.05], lift: [0, 0.006, 0.02], vignette: 0.5, edge: [0.1, 0.2, 0.45], glow: 1.45 } },
  neonstrand: { sea: true, neon: true, low: '255,90,190', cotton: '#5a2c9c', sky: ['#14063c', '#3c1278', '#8c24a4', '#ff5fa8', '#b0489c'], ridge: ['#8a3cb0', '#3c1a74'], stars: 0.7, sun: ['#ffb8e8', 2.3], fill: ['#a884ff', '#c060c0', 1.5], from: moon, mist: '#ff9cdc', haze: 0.42,
    grade: { sat: 1.22, contrast: 1.09, gain: [1.03, 0.96, 1.06], lift: [0.012, 0, 0.026], vignette: 0.52, edge: [0.26, 0.06, 0.45], glow: 1.6 } },
  /* ---------- Halloween ---------- */
  fullmane: { haunt: true, cotton: '#2e3560', sky: ['#04061a', '#0b1238', '#1c2a5c', '#3c4c84', '#3a4674'], ridge: ['#2c3560', '#10142c'], stars: 1, sun: ['#cfe0ff', 2.7], fill: ['#8494e8', '#565080', 1.6], from: moon, mist: '#a9bcff', haze: 0.6,
    grade: { sat: 1.1, contrast: 1.12, gain: [0.97, 0.99, 1.05], lift: [0.002, 0, 0.016], vignette: 0.62, edge: [0.05, 0.06, 0.2], glow: 1.5 } },
  rodmane: { haunt: true, low: '255,70,30', disc: '#ff6a3a', cotton: '#4a1624', sky: ['#120410', '#34091e', '#701828', '#b8382c', '#7c2a30'], ridge: ['#4a1a2c', '#1c0a18'], stars: 0.4, sun: ['#ffa07c', 2.9], fill: ['#c480a4', '#7c4458', 1.6], from: dusk, mist: '#ff7a4a', haze: 0.55,
    grade: { sat: 1.12, contrast: 1.12, gain: [1.05, 0.96, 0.97], lift: [0.014, 0, 0.008], vignette: 0.62, edge: [0.2, 0.03, 0.08], glow: 1.45 } },
  spokdimma: { haunt: true, low: '120,200,130', cotton: '#2a4a44', sky: ['#06140f', '#0f2a24', '#24503f', '#4f8a62', '#44765a'], ridge: ['#2c5244', '#10241f'], stars: 0, sun: ['#dcffd8', 2.5], fill: ['#84c4a4', '#4c6c58', 1.65], from: moon, mist: '#a4ffb0', haze: 0.95,
    grade: { sat: 1.06, contrast: 1.1, gain: [0.96, 1.03, 0.97], lift: [0, 0.01, 0.004], vignette: 0.62, edge: [0.03, 0.12, 0.08], glow: 1.5 } },
  haxnatt: { haunt: true, witch: true, cotton: '#432060', sky: ['#0a0418', '#200a40', '#441468', '#7c2c98', '#5a2478'], ridge: ['#3e1c5c', '#160a28'], stars: 1, sun: ['#e0c8ff', 2.6], fill: ['#a47cf4', '#6c4488', 1.6], from: moon, mist: '#d070ff', haze: 0.6,
    grade: { sat: 1.16, contrast: 1.11, gain: [1.01, 0.96, 1.07], lift: [0.008, 0, 0.022], vignette: 0.62, edge: [0.12, 0.03, 0.26], glow: 1.55 } },
};
