/* Förberedelser: bossen, banorna, portalerna och allt annat som annars hade byggts mitt i spelet byggs redan i menyn.
   En sak i taget, när datorn har tid över. Hinner det inte bli klart byggs resten när det behövs, precis som förut. */
import { chunks, env, giveBack, kinds, scene, takeObstacle } from './world.js';
import { preload } from './grafik/ritare.js';
import { prepareSky } from './grafik/kupol.js';
import { warm as warmBoss } from './boss/figur.js';
import { prepareAttacks } from './boss/anfall.js';
import { warmBonus } from './bonus.js';
import { warmChaser } from './jakt.js';
import { warmFlock } from './liv/flock.js';
import { warmShows } from './liv/liv.js';
import { warmGifts } from './gavor/gavor.js';
import { portalImage, warmPortals } from './portal.js';
import { warmBoard } from './bradan/brada.js';
import { warmPowers } from './krafter.js';
import { warmTrack } from './scener/scener.js';
import { CONFIG } from './config.js';

/* Det som kan synas först i en runda ligger först. Varje rad svarar med det som ska ritas en gång i förväg. */
const obstacles = (world, boss) => Object.keys(kinds).filter(k => kinds[k].miljo === world && !!kinds[k].boss === boss).map(k => () => { const o = takeObstacle(k); giveBack(o); return o; });
export const jobs = world => [
  warmBoard, ...obstacles(world, false), warmGifts, () => warmFlock(world), () => warmPowers(world), warmPortals, ...['bonus', 'jakt', 'egen'].map(k => () => void portalImage(k)),
  () => warmTrack(world), () => warmBonus(world), () => prepareSky(CONFIG.miljo[world].glow), ...CONFIG.miljo[world].chase.map(k => () => warmChaser(k)), () => warmShows(world), () => { warmBoss(world); prepareAttacks(world); }, () => obstacles(world, true).map(f => f()),
];
/* Allt annat som är dolt just nu, till exempel norrskenet, vingarna och bossen. Omgivningen i de andra världarna får vänta tills de väljs. */
const hidden = o => (chunks.includes(o) || o.isLight ? [] : o.visible ? o.children.flatMap(hidden) : [o]);

/* Allt som går att rita i ett svar, även om det ligger i listor eller fack */
export function drawable(x, seen = new Set()) {
  if (!x || typeof x !== 'object' || seen.has(x)) return []; seen.add(x);
  if (x.isObject3D) return [x]; if (x.isMaterial || x.isBufferGeometry || x.isTexture || ArrayBuffer.isView(x)) return [];
  return Object.values(x).flatMap(v => drawable(v, seen));
}
const rest = ms => new Promise(ok => setTimeout(ok, ms)), idle = () => (globalThis.requestIdleCallback ? new Promise(ok => requestIdleCallback(ok, { timeout: 350 })) : rest(90));

let turn = 0; const ready = new Set(), drawn = new WeakSet();
/* Är allt klart för världen som är vald? */
export const prepared = () => ready.has(env.name);
/* Börjar förbereda världen som är vald. may = svarar om det går bra att arbeta just nu, till exempel inte mitt i en runda. Väljs en annan värld börjar det om med den. */
export async function prepare(may) {
  const mine = ++turn, world = env.name; if (ready.has(world)) return;
  const next = async job => { await idle(); while (!may()) await rest(400); if (mine !== turn) return; const list = drawable(job()).filter(o => !drawn.has(o)); list.forEach(o => drawn.add(o)); await preload(list); };
  for (const job of jobs(world)) { await next(job); if (mine !== turn) return; }
  const left = scene.children.flatMap(hidden); while (left.length) { await next(() => left.splice(0, 4)); if (mine !== turn) return; }
  ready.add(world);
}
