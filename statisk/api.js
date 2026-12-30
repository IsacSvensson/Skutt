/* Den statiska versionen har ingen server. Spelarna, deras svårighet och topplistan sparas i webbläsaren på datorn ni spelar på.
   Bygget lägger filen i stället för public/js/api.js. Svaren är desamma som serverns (server/db.js), och test/statisk.test.js kontrollerar det. */
import { store } from './util.js';
import { cleanFelt, cleanPass, cleanSettings, franFil, MEST, STANDARD } from './traning/format.js';
import { andra, arVan, betala, farFolja, kop, passrader, pung, rader } from './butik/regler.js';

export const TEXT = { players: 'Webbläsaren kan inte spara något här, så poäng försvinner. Det går att spela som gäst.', retry: 'Webbläsaren kunde inte spara. Kontrollera att den får spara data för sidan.', round: 'Webbläsaren kunde inte spara rundan.', pass: 'Webbläsaren kunde inte spara passet.', where: 'Passen sparas bara i den här webbläsaren. Spara dem som fil ibland, så finns de kvar även om du rensar den.' };
const MOST = 1000, LOOK = { hair: 'kort', hairColor: '#4a2c1a', skin: '#f0b48c', foot: 'regular' }, PUNG = ['mynt', 'ager', 'pa', 'mal'], FIELDS = ['jacket', 'hat', ...Object.keys(LOOK), 'limits', 'skill', 'found', 'pal', 'medals'];

/* Versionen som är publicerad nu. Bygget skriver version.json, och den hämtas alltid på nytt. */
export const publishedVersion = async () => { const res = await fetch('version.json', { cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (!res.ok) throw new Error('version.json'); return (await res.json()).version; };

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const read = (key, empty) => { try { return JSON.parse(store.get(key)) ?? empty; } catch { return empty; } };
const write = (key, value) => { const text = JSON.stringify(value); store.set(key, text); if (store.get(key) !== text) throw new Error(TEXT.retry); };      // full eller avstängd lagring
const people = () => { const all = read('spelarna', { next: 1, list: [] }); return { ...all, list: all.list.map(pung) }; }, rounds = () => read('rundor', []);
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
  const p = { id: all.next, name, ...LOOK, limits: null, skill: null, found: [], pal: null, medals: {}, ...only(body, FIELDS), ...pung() };
  write('spelarna', { next: all.next + 1, list: [...all.list, p] }); globalThis.navigator?.storage?.persist?.().catch(() => {});      // be webbläsaren att inte städa bort spelarna
  return p;
}
function changePlayer(id, body) {
  const all = people(), p = find(all.list, id), mine = only(andra(p, body), PUNG); if ('name' in body) p.name = nameFor(body.name, id, all.list);
  if (!farFolja(body.pal, p)) fail(400, 'Ogiltigt värde: pal'); Object.assign(p, only(body, FIELDS), mine); write('spelarna', all); return p;
}
/* Butiken: priset kontrolleras och mynten dras här, som på servern */
function buy(id, body) {
  const all = people(), p = find(all.list, id); Object.assign(p, only(kop(p, body.varor, p.found), PUNG)); p.pal = body.varor.find(arVan) ?? p.pal; write('spelarna', all); return p;
}
/* Lägger mynten i spelarens pung, en gång per runda eller pass. Numren på de senaste sparas, så att samma sak aldrig betalas två gånger. */
function pay(id, what, rows) {
  const paid = read('betalda', []); if (paid.includes(what)) return null; const all = people(), p = find(all.list, id), [mine, receipt] = betala(p, rows);
  Object.assign(p, only(mine, PUNG)); write('spelarna', all); write('betalda', [...paid, what].slice(-300)); return receipt;
}
function removePlayer(id) {
  const all = people(); find(all.list, id); write('rundor', rounds().filter(r => r.profileId !== id)); store.set('pass.' + id, null); store.set('traning.' + id, null); write('spelarna', { ...all, list: all.list.filter(p => p.id !== id) }); return { ok: true };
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
  const rows = rader(b); if (counts && !all.some(r => r.id === b.id)) write('rundor', trim([...all, only(b, ['id', 'profileId', 'startedAt', 'mode', 'score', 'streak', 'level', ...(b.startniva ? ['startniva'] : [])])]));
  const mynt = pay(b.profileId, b.id, rows); return { ...(mynt ? { mynt } : { repeated: true }), counts, place: counts ? same.filter(r => r.score > b.score).length + 1 : null, record: counts && b.score > 0 && (before === null || b.score > before), before };
}
function toplist(mode, scope, now = new Date()) {
  const since = scope === 'vecka' ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)).getTime() : 0, { list } = people();
  return rounds().filter(r => r.mode === mode && r.score > 0 && r.startedAt >= since).sort(byScore).slice(0, 10).map(({ mode, ...r }) => ({ startniva: null, ...r, ...only(find(list, r.profileId), ['name', 'jacket', 'hat', 'pa', ...Object.keys(LOOK)]) }));
}

/* ---------- Träningen för vuxna. Varje spelares pass ligger för sig, nyast först. ---------- */
const passes = id => read('pass.' + id, []), newest = (a, b) => b.startedAt - a.startedAt || (a.id < b.id ? -1 : 1), known = id => find(people().list, id);
const settingsOf = id => ({ ...STANDARD, ...read('traning.' + id, {}) });
function training(id) { known(id); return { settings: settingsOf(id), passes: passes(id) }; }
function changeTraining(id, body) { known(id); const next = cleanSettings(body, settingsOf(id)); write('traning.' + id, next); return next; }
const ownerOf = pass => people().list.map(p => p.id).find(id => passes(id).some(p => p.id === pass)) ?? fail(404, 'Passet finns inte.');
function putPasses(id, list) { const all = passes(id), had = new Set(people().list.flatMap(p => passes(p.id).map(q => q.id))), fresh = list.filter(p => !had.has(p.id) && had.add(p.id)); write('pass.' + id, [...all, ...fresh].sort(newest).slice(0, MEST)); return fresh.length; }
function addPass(body) { known(body.profileId); const p = cleanPass(body); return putPasses(body.profileId, [p]) > 0 ? { added: true, mynt: pay(body.profileId, p.id, passrader(p)) } : { added: false }; }
function changePass(pass, body) { const felt = cleanFelt(body.felt), id = ownerOf(pass); write('pass.' + id, passes(id).map(p => (p.id === pass ? { ...p, felt } : p))); return { felt }; }
function removePass(pass) { const id = ownerOf(pass); write('pass.' + id, passes(id).filter(p => p.id !== pass)); return { ok: true }; }
function importTraining(id, body) { known(id); const file = franFil(body), added = putPasses(id, file.passes); if (file.settings) changeTraining(id, file.settings); return { added, skipped: file.passes.length - added }; }

/* Samma anrop som till servern */
export async function api(method, path, body) {
  const url = new URL(path, 'http://x'), [what, id] = url.pathname.slice(1).split('/');
  switch (`${method} ${what}`) {
    case 'GET profiles': { const all = people(); write('spelarna', all); return all.list; }      // provar samtidigt att det går att spara
    case 'POST profiles': return addPlayer(body);
    case 'PATCH profiles': return changePlayer(+id, body);
    case 'DELETE profiles': return removePlayer(+id);
    case 'POST butik': return buy(+id, body);
    case 'POST rounds': return addRound(body);
    case 'GET training': return training(+id);
    case 'PATCH training': return changeTraining(+id, body);
    case 'POST training': return importTraining(+id, body);
    case 'POST passes': return addPass(body);
    case 'PATCH passes': return changePass(id, body);
    case 'DELETE passes': return removePass(id);
    case 'GET toplist': return toplist(url.searchParams.get('mode'), url.searchParams.get('scope') ?? 'alla');
    default: return fail(404, 'Finns inte.');
  }
}
/* Svarar med placeringen, eller null om det inte gick att spara */
export async function saveRound(round) { try { return await api('POST', 'rounds', round); } catch (e) { console.warn('Rundan sparades inte:', e.message); return null; } }
export async function savePass(pass) { try { return await api('POST', 'passes', pass); } catch (e) { console.warn('Passet sparades inte:', e.message); return false; } }
export const dropPasses = () => {}, sendQueue = async () => 0;
