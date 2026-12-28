/* Den statiska versionen har ingen server. Spelarna, deras svårighet och topplistan sparas i webbläsaren på datorn ni spelar på.
   Bygget lägger filen i stället för public/js/api.js. Svaren är desamma som serverns (server/db.js), och test/statisk.test.js kontrollerar det. */
import { store } from './util.js';

export const TEXT = { players: 'Webbläsaren kan inte spara något här, så poäng försvinner. Det går att spela som gäst.', retry: 'Webbläsaren kunde inte spara. Kontrollera att den får spara data för sidan.', round: 'Webbläsaren kunde inte spara rundan.' };
const MOST = 1000, LOOK = { hair: 'kort', hairColor: '#4a2c1a', skin: '#f0b48c', foot: 'regular' }, FIELDS = ['jacket', 'hat', ...Object.keys(LOOK), 'limits', 'skill', 'found', 'pal', 'medals'];

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const read = (key, empty) => { try { return JSON.parse(store.get(key)) ?? empty; } catch { return empty; } };
const write = (key, value) => { const text = JSON.stringify(value); store.set(key, text); if (store.get(key) !== text) throw new Error(TEXT.retry); };      // full eller avstängd lagring
const people = () => read('spelarna', { next: 1, list: [] }), rounds = () => read('rundor', []);
const only = (from, keys) => Object.fromEntries(keys.filter(k => k in from).map(k => [k, from[k]]));

function nameFor(value, id, list) {
  const name = String(value ?? '').normalize('NFC').replace(/[\p{C}]/gu, '').trim().replace(/\s+/g, ' ');
  if (!name || [...name].length > 14) fail(400, 'Namnet ska ha 1 till 14 tecken.');
  if (list.some(p => p.id !== id && p.name.toLowerCase() === name.toLowerCase())) fail(409, 'Det finns redan en spelare med det namnet.');
  return name;
}
const find = (list, id) => list.find(p => p.id === id) ?? fail(404, 'Spelaren finns inte.');

function addPlayer(body) {
  const all = people(), name = nameFor(body.name, null, all.list); if (all.list.length >= 24) fail(400, 'Det finns redan 24 spelare.');
  const p = { id: all.next, name, ...LOOK, limits: null, skill: null, found: [], pal: null, medals: {}, ...only(body, FIELDS) };
  write('spelarna', { next: all.next + 1, list: [...all.list, p] }); globalThis.navigator?.storage?.persist?.().catch(() => {});      // be webbläsaren att inte städa bort spelarna
  return p;
}
function changePlayer(id, body) {
  const all = people(), p = find(all.list, id); if ('name' in body) p.name = nameFor(body.name, id, all.list);
  Object.assign(p, only(body, FIELDS)); write('spelarna', all); return p;
}
function removePlayer(id) {
  const all = people(); find(all.list, id); write('rundor', rounds().filter(r => r.profileId !== id)); write('spelarna', { ...all, list: all.list.filter(p => p.id !== id) }); return { ok: true };
}

const byScore = (a, b) => b.score - a.score || a.startedAt - b.startedAt;
/* Blir listan för lång försvinner de äldsta, men aldrig någons rekord eller det som syns på topplistan */
function trim(list) {
  if (list.length <= MOST) return list; const keep = new Set(), seen = new Map();
  for (const r of [...list].sort(byScore)) { const n = seen.get(r.mode) ?? 0, own = r.mode + r.profileId; if (n < 10 || !seen.has(own)) keep.add(r.id); seen.set(r.mode, n + 1); seen.set(own, 1); }
  let extra = list.length - MOST; return list.filter(r => keep.has(r.id) || extra-- <= 0);
}
/* Bara det som topplistan behöver sparas, och bara rundor som räknas där */
function addRound(b) {
  find(people().list, b.profileId); const all = rounds(), same = all.filter(r => r.mode === b.mode && r.id !== b.id), own = same.filter(r => r.profileId === b.profileId).map(r => r.score);
  const counts = b.input === 'kamera' && !!b.finished, before = own.length ? Math.max(...own) : null;
  if (counts && !all.some(r => r.id === b.id)) write('rundor', trim([...all, only(b, ['id', 'profileId', 'startedAt', 'mode', 'score', 'streak', 'level'])]));
  return { counts, place: counts ? same.filter(r => r.score > b.score).length + 1 : null, record: counts && b.score > 0 && (before === null || b.score > before), before };
}
function toplist(mode, scope, now = new Date()) {
  const since = scope === 'vecka' ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)).getTime() : 0, { list } = people();
  return rounds().filter(r => r.mode === mode && r.score > 0 && r.startedAt >= since).sort(byScore).slice(0, 10).map(({ mode, ...r }) => ({ ...r, ...only(find(list, r.profileId), ['name', 'jacket', 'hat', ...Object.keys(LOOK)]) }));
}

/* Samma anrop som till servern */
export async function api(method, path, body) {
  const url = new URL(path, 'http://x'), [what, id] = url.pathname.slice(1).split('/');
  switch (`${method} ${what}`) {
    case 'GET profiles': { const all = people(); write('spelarna', all); return all.list; }      // provar samtidigt att det går att spara
    case 'POST profiles': return addPlayer(body);
    case 'PATCH profiles': return changePlayer(+id, body);
    case 'DELETE profiles': return removePlayer(+id);
    case 'POST rounds': return addRound(body);
    case 'GET toplist': return toplist(url.searchParams.get('mode'), url.searchParams.get('scope') ?? 'alla');
    default: return fail(404, 'Finns inte.');
  }
}
/* Svarar med placeringen, eller null om det inte gick att spara */
export async function saveRound(round) { try { return await api('POST', 'rounds', round); } catch (e) { console.warn('Rundan sparades inte:', e.message); return null; } }
export const sendQueue = () => {};
