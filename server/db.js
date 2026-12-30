/* Spelet hette Snöspurten till och med 4.1. Databasfilen och kopiorna heter så än, så att inget går förlorat vid uppdateringen.
   Databasen: SQLite via Nodes inbyggda modul. Allt ligger i en enda fil. */
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { cleanFelt, cleanPass, cleanSettings, franFil, MEST, STANDARD } from '../public/js/traning/format.js';
import { andra, arVan, betala, farFolja, kop, passrader, pung, rader } from '../public/js/butik/regler.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS profiles (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, jacket TEXT NOT NULL, hat TEXT NOT NULL,
  limits TEXT, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rounds (
  id TEXT PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL, mode TEXT NOT NULL, input TEXT NOT NULL,
  score INTEGER NOT NULL, cleared INTEGER NOT NULL, total INTEGER NOT NULL, streak INTEGER NOT NULL,
  level INTEGER NOT NULL, seconds REAL NOT NULL, finished INTEGER NOT NULL, meta TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS rounds_list ON rounds(mode, input, score DESC);
CREATE INDEX IF NOT EXISTS rounds_profile ON rounds(profile_id, started_at);
CREATE TABLE IF NOT EXISTS obstacles (
  round_id TEXT NOT NULL REFERENCES rounds(id) ON DELETE CASCADE, n INTEGER NOT NULL,
  at REAL NOT NULL, type TEXT NOT NULL, kind TEXT NOT NULL, speed REAL NOT NULL, level INTEGER NOT NULL,
  ok INTEGER NOT NULL, why TEXT, action_ms INTEGER, peak REAL, need REAL, curve TEXT,
  PRIMARY KEY (round_id, n)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS passes (
  id TEXT PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL, plan TEXT NOT NULL, kind TEXT NOT NULL, minutes INTEGER NOT NULL, seconds REAL NOT NULL,
  steps INTEGER, reps INTEGER, moves TEXT NOT NULL, level_from INTEGER NOT NULL, level_to INTEGER NOT NULL, paths TEXT NOT NULL,
  felt TEXT, finished INTEGER NOT NULL, journey INTEGER, input TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS passes_profile ON passes(profile_id, started_at);
CREATE TABLE IF NOT EXISTS training (
  profile_id INTEGER PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE, settings TEXT NOT NULL);
`;

export class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }

/* ---------- Kontroll av indata ---------- */
const fail = what => { throw new ApiError(400, `Ogiltigt värde: ${what}`); };
const num = (v, lo, hi, what) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : fail(what));
const int = (v, lo, hi, what) => (Number.isInteger(num(v, lo, hi, what)) ? v : fail(what));
const orNull = (v, fn) => (v === null || v === undefined ? null : fn(v));
const oneOf = (v, list, what) => (list.includes(v) ? v : fail(what));
const match = (v, re, what) => (typeof v === 'string' && re.test(v) ? v : fail(what));
const COLOR = /^#[0-9a-f]{6}$/i;
export const MODE = /^(fjall|tid-(60|90|180)-(lugnt|lagom|snabbt))$/;
export const WHY = ['ingen', 'lag', 'sen', 'tidig', 'fil'];

function cleanName(v) {
  const name = typeof v === 'string' ? v.normalize('NFC').replace(/[\p{C}]/gu, '').trim().replace(/\s+/g, ' ') : '';
  if (!name || [...name].length > 14) throw new ApiError(400, 'Namnet ska ha 1 till 14 tecken.');
  return name;
}
/* Barnets egna gränsvärden, som andelar av kroppslängden */
function cleanLimits(v) {
  if (v === null || v === undefined) return null;
  return JSON.stringify({ jump: num(v.jump, 0.03, 0.3, 'jump'), duck: num(v.duck, 0.05, 0.4, 'duck'), lane: num(v.lane, 0.08, 0.5, 'lane') });
}

/* Spelarens svårighet i Fjälltoppen (se public/js/svarighet.js): top = där hjärtana brukar ta slut, rounds = antal rundor den bygger på */
const cleanSkill = v => orNull(v, s => JSON.stringify({ top: num(s.top, -10, 40, 'skill'), rounds: int(s.rounds, 1, 1e6, 'skill') }));

/* Det spelaren har samlat på sig: fynden, följeslagaren och medaljerna. Allt läggs ihop med det som redan finns, så att två datorer aldrig skriver över varandra. */
const ID = /^[a-z]{1,20}$/, RANKS = ['brons', 'silver', 'guld'], savedOf = text => ({ found: [], pal: null, medals: {}, ...(text && JSON.parse(text)) });
function cleanSaved(b, old) {
  if ('found' in b && (!Array.isArray(b.found) || b.found.length > 100)) fail('found');
  const found = [...new Set([...old.found, ...(b.found ?? []).map(v => match(v, ID, 'found'))])]; if (found.length > 200) fail('found');
  if ('medals' in b && (!b.medals || typeof b.medals !== 'object' || Array.isArray(b.medals))) fail('medals');
  const medals = { ...old.medals }; for (const [world, rank] of Object.entries(b.medals ?? {})) if (RANKS.indexOf(oneOf(rank, RANKS, 'medals')) > RANKS.indexOf(medals[match(world, ID, 'medals')])) medals[world] = rank;
  if (Object.keys(medals).length > 40) fail('medals');
  return JSON.stringify({ found, pal: 'pal' in b ? orNull(b.pal, v => match(v, ID, 'pal')) : old.pal, medals });
}

/* Frisyr, hårfärg, hudton och vilken fot som är fram på en bräda. Det som saknas får standardvärden eller behåller det gamla. */
const HAIR = ['kort', 'lockar', 'flator', 'hastsvans'], LOOK = { hair: 'kort', hairColor: '#4a2c1a', skin: '#f0b48c', foot: 'regular' }, FOOT = ['regular', 'goofy'];
const lookOf = text => ({ ...LOOK, ...(text && JSON.parse(text)) });
const cleanLook = (b, old) => JSON.stringify({ hair: oneOf(b.hair ?? old.hair, HAIR, 'frisyr'), hairColor: match(b.hairColor ?? old.hairColor, COLOR, 'hårfärg'), skin: match(b.skin ?? old.skin, COLOR, 'hudton'), foot: oneOf(b.foot ?? old.foot, FOOT, 'fot') });

export function openDatabase(dir) {
  if (dir !== ':memory:') mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(dir === ':memory:' ? ':memory:' : join(dir, 'snospurten.sqlite'));
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = DELETE; PRAGMA busy_timeout = 3000;');
  db.exec(SCHEMA);
  // Kolumnen kom i version 2.6. Äldre databaser får den vid start, och spelarna behåller sina färger.
  if (!db.prepare('PRAGMA table_info(profiles)').all().some(c => c.name === 'look')) db.exec('ALTER TABLE profiles ADD COLUMN look TEXT');
  // Samlingen kom i version 3.5
  if (!db.prepare('PRAGMA table_info(profiles)').all().some(c => c.name === 'saved')) db.exec('ALTER TABLE profiles ADD COLUMN saved TEXT');
  // Den egna svårigheten kom i version 4.2
  if (!db.prepare('PRAGMA table_info(profiles)').all().some(c => c.name === 'skill')) db.exec('ALTER TABLE profiles ADD COLUMN skill TEXT');
  // Mynten och butiken kom i version 5.2. Den som inte har någon pung än börjar med startsumman i config.js.
  if (!db.prepare('PRAGMA table_info(profiles)').all().some(c => c.name === 'butik')) db.exec('ALTER TABLE profiles ADD COLUMN butik TEXT');
  const q = {}; // förberedda frågor återanvänds
  const sql = text => (q[text] ??= db.prepare(text));
  /* Allt i fn sparas, eller inget */
  const together = fn => { db.exec('BEGIN'); try { const out = fn(); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const pungOf = r => pung(r.butik && JSON.parse(r.butik)), setPung = (id, p) => sql('UPDATE profiles SET butik = ? WHERE id = ?').run(JSON.stringify(p), id);
  /* Lägger mynten i spelarens pung och svarar med kvittot */
  const pay = (id, rows) => { const [p, receipt] = betala(pungOf(needProfile(id)), rows); setPung(id, p); return receipt; };
  const profileRow = r => ({ id: r.id, name: r.name, jacket: r.jacket, hat: r.hat, ...lookOf(r.look), limits: r.limits ? JSON.parse(r.limits) : null, skill: r.skill ? JSON.parse(r.skill) : null, ...savedOf(r.saved), ...pungOf(r) });
  const passRow = r => ({ id: r.id, startedAt: r.started_at, plan: r.plan, kind: r.kind, minutes: r.minutes, seconds: r.seconds, steps: r.steps, reps: r.reps, moves: JSON.parse(r.moves), levelFrom: r.level_from, levelTo: r.level_to, paths: JSON.parse(r.paths), felt: r.felt, finished: r.finished === 1, journey: r.journey, input: r.input });
  const needProfile = id => sql('SELECT * FROM profiles WHERE id = ?').get(id) ?? (() => { throw new ApiError(404, 'Spelaren finns inte.'); })();

  return {
    raw: db,
    close: () => db.close(),

    /* ---------- Spelare ---------- */
    profiles: () => sql('SELECT * FROM profiles ORDER BY id').all().map(profileRow),
    addProfile(b) {
      const name = cleanName(b.name);
      if (sql('SELECT count(*) n FROM profiles').get().n >= 24) throw new ApiError(400, 'Det finns redan 24 spelare.');
      if (this.profiles().some(p => p.name.toLowerCase() === name.toLowerCase())) throw new ApiError(409, 'Det finns redan en spelare med det namnet.');
      const r = sql('INSERT INTO profiles (name, jacket, hat, look, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(name, match(b.jacket, COLOR, 'jacka'), match(b.hat, COLOR, 'mössa'), cleanLook(b, LOOK), Date.now());
      return profileRow(needProfile(Number(r.lastInsertRowid)));
    },
    changeProfile(id, b) {
      const old = needProfile(id), name = 'name' in b ? cleanName(b.name) : old.name, mine = andra(pungOf(old), b);
      if (this.profiles().some(p => p.id !== id && p.name.toLowerCase() === name.toLowerCase())) throw new ApiError(409, 'Det finns redan en spelare med det namnet.');
      if (typeof b.pal === 'string' && !farFolja(b.pal, mine)) fail('pal');
      sql('UPDATE profiles SET name = ?, jacket = ?, hat = ?, look = ?, limits = ?, saved = ?, skill = ?, butik = ? WHERE id = ?').run(name,
        'jacket' in b ? match(b.jacket, COLOR, 'jacka') : old.jacket, 'hat' in b ? match(b.hat, COLOR, 'mössa') : old.hat, cleanLook(b, lookOf(old.look)),
        'limits' in b ? cleanLimits(b.limits) : old.limits, cleanSaved(b, savedOf(old.saved)), 'skill' in b ? cleanSkill(b.skill) : old.skill, 'pa' in b || 'mal' in b ? JSON.stringify(mine) : old.butik, id);
      return profileRow(needProfile(id));
    },
    removeProfile(id) { needProfile(id); sql('DELETE FROM profiles WHERE id = ?').run(id); return { ok: true }; },

    /* ---------- Butiken ----------
       Priset kontrolleras och mynten dras här, i samma steg. */
    buy(id, b) {
      return together(() => {
        const old = needProfile(id), saved = savedOf(old.saved); setPung(id, kop(pungOf(old), b.varor, saved.found));
        const pal = b.varor.find(arVan); if (pal) sql('UPDATE profiles SET saved = ? WHERE id = ?').run(cleanSaved({ pal }, saved), id);      // en köpt följeslagare följer med direkt
        return profileRow(needProfile(id));
      });
    },

    /* ---------- Rundor ---------- */
    addRound(b) {
      const id = match(b.id, /^[0-9a-f-]{36}$/i, 'id');
      needProfile(int(b.profileId, 1, 1e9, 'profileId'));
      // Samma runda kan komma två gånger om nätet hackade. Då räknas den en gång.
      if (sql('SELECT 1 FROM rounds WHERE id = ?').get(id)) return { ...this.placing(id), repeated: true };
      if (!Array.isArray(b.obstacles) || b.obstacles.length > 3000) fail('obstacles');
      const total = int(b.total, 0, 3000, 'total');
      const round = [id, b.profileId, int(b.startedAt, 1.6e12, Date.now() + 864e5, 'startedAt'), match(b.mode, MODE, 'mode'), oneOf(b.input, ['kamera', 'tangent'], 'input'),
        int(b.score, 0, 1e6, 'score'), int(b.cleared, 0, total, 'cleared'), total, int(b.streak, 0, total, 'streak'), int(b.level, 1, 99, 'level'),
        num(b.seconds, 0, 7200, 'seconds'), b.finished ? 1 : 0];
      const start = orNull(b.startniva, v => int(v, 1, 99, 'startniva')), coins = rader(b); round.push(JSON.stringify({ ...(typeof b.meta === 'object' && b.meta), ...(start && { startniva: start }), mynt: coins.reduce((s, r) => s + r[1], 0) }));
      const rows = b.obstacles.map((o, n) => [id, n, num(o.at, 0, 7200, 'at'), oneOf(o.type, ['low', 'high', 'block'], 'type'), match(o.kind, /^[a-zA-Z]{1,20}$/, 'kind'),
        num(o.speed, 0, 60, 'speed'), int(o.level, 1, 99, 'level'), o.ok ? 1 : 0, orNull(o.why, v => oneOf(v, WHY, 'why')), orNull(o.actionMs, v => int(v, -5000, 5000, 'actionMs')),
        orNull(o.peak, v => num(v, -5, 5, 'peak')), orNull(o.need, v => num(v, -5, 5, 'need')),
        orNull(o.curve, v => (Array.isArray(v) && v.length <= 200 ? JSON.stringify(v) : fail('curve')))]);
      // Mynten läggs till i samma steg som rundan. Därför betalas en runda som skickas igen aldrig två gånger.
      const mynt = together(() => {
        sql('INSERT INTO rounds VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...round);
        const add = sql('INSERT INTO obstacles VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
        for (const r of rows) add.run(...r);
        return pay(b.profileId, coins);
      });
      return { ...this.placing(id), mynt };
    },
    /* Hur gick det? Placering bland alla rundor i samma läge, och om det var personligt rekord */
    placing(id) {
      const r = sql('SELECT * FROM rounds WHERE id = ?').get(id);
      const counts = r.input === 'kamera' && r.finished === 1;
      const better = sql("SELECT count(*) n FROM rounds WHERE mode = ? AND input = 'kamera' AND finished = 1 AND score > ?").get(r.mode, r.score).n;
      const before = sql("SELECT max(score) s FROM rounds WHERE mode = ? AND input = 'kamera' AND finished = 1 AND profile_id = ? AND id <> ?").get(r.mode, r.profile_id, id).s;
      return { counts, place: counts ? better + 1 : null, record: counts && r.score > 0 && (before === null || r.score > before), before };
    },
    /* Topplista. scope: alla = genom tiderna, vecka = sedan måndag. Bara färdiga rundor med kamera räknas. */
    toplist(mode, scope, now = new Date()) {
      match(mode, MODE, 'mode'); oneOf(scope, ['alla', 'vecka'], 'scope');
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)).getTime();
      return sql(`SELECT r.id, r.score, r.level, r.streak, r.started_at startedAt, json_extract(r.meta, '$.startniva') startniva, p.id profileId, p.name, p.jacket, p.hat, p.look, p.butik FROM rounds r JOIN profiles p ON p.id = r.profile_id
        WHERE r.mode = ? AND r.input = 'kamera' AND r.finished = 1 AND r.score > 0 AND r.started_at >= ? ORDER BY r.score DESC, r.started_at LIMIT 10`).all(mode, scope === 'vecka' ? monday : 0).map(({ look, butik, ...r }) => ({ ...r, ...lookOf(look), pa: pungOf({ butik }).pa }));
    },

    /* ---------- Träningen för vuxna ----------
       Passen har en egen tabell. De syns inte på topplistan eller föräldrasidan och följer inte med i dess export. */
    training(id) {
      needProfile(id); const row = sql('SELECT settings FROM training WHERE profile_id = ?').get(id);
      return { settings: { ...STANDARD, ...(row && JSON.parse(row.settings)) }, passes: sql(`SELECT * FROM passes WHERE profile_id = ? ORDER BY started_at DESC, id LIMIT ${MEST}`).all(id).map(passRow) };
    },
    changeTraining(id, b) {
      const { settings } = this.training(id), next = cleanSettings(b, settings, fail);
      sql('INSERT INTO training VALUES (?, ?) ON CONFLICT (profile_id) DO UPDATE SET settings = excluded.settings').run(id, JSON.stringify(next)); return next;
    },
    addPass(b) { needProfile(int(b.profileId, 1, 1e9, 'profileId')); const p = cleanPass(b, fail); return together(() => (this.putPass(b.profileId, p) ? { added: true, mynt: pay(b.profileId, passrader(p)) } : { added: false })); },
    /* Samma pass kan komma två gånger, från kön eller från en fil. Då ändras inget. */
    putPass(id, p) {
      return sql('INSERT OR IGNORE INTO passes VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(p.id, id, p.startedAt, p.plan, p.kind, p.minutes, p.seconds, p.steps, p.reps, JSON.stringify(p.moves), p.levelFrom, p.levelTo, JSON.stringify(p.paths), p.felt, p.finished ? 1 : 0, p.journey, p.input).changes > 0;
    },
    changePass(id, b) { const felt = cleanFelt(b.felt, fail); if (!sql('UPDATE passes SET felt = ? WHERE id = ?').run(felt, id).changes) throw new ApiError(404, 'Passet finns inte.'); return { felt }; },
    removePass(id) { if (!sql('DELETE FROM passes WHERE id = ?').run(id).changes) throw new ApiError(404, 'Passet finns inte.'); return { ok: true }; },
    importTraining(id, b) {
      needProfile(id); const { settings, passes } = franFil(b, fail); let added = 0; db.exec('BEGIN');
      try { for (const p of passes) if (this.putPass(id, p)) added++; if (settings) this.changeTraining(id, settings); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
      return { added, skipped: passes.length - added };
    },

    /* ---------- Föräldrasidan ---------- */
    stats(id, days) {
      const profile = profileRow(needProfile(id)), since = Date.now() - int(days, 1, 3650, 'days') * 864e5;
      const rounds = sql(`SELECT id, started_at startedAt, mode, input, score, cleared, total, streak, level, seconds, finished, meta FROM rounds
        WHERE profile_id = ? AND started_at >= ? ORDER BY started_at DESC LIMIT 200`).all(id, since).map(r => ({ ...r, meta: JSON.parse(r.meta) }));
      const base = "FROM obstacles o JOIN rounds r ON r.id = o.round_id WHERE r.profile_id = ? AND r.started_at >= ? AND r.input = 'kamera'";
      return {
        profile, rounds,
        hits: sql(`SELECT o.type, count(*) total, sum(o.ok) ok ${base} GROUP BY o.type`).all(id, since),
        why: sql(`SELECT o.type, o.why, count(*) n ${base} AND o.ok = 0 AND o.why IS NOT NULL GROUP BY o.type, o.why`).all(id, since),
        peaks: sql(`SELECT o.type, o.ok, o.peak, o.need ${base} AND o.peak IS NOT NULL AND o.type IN ('low','high') ORDER BY r.started_at DESC, o.n DESC LIMIT 400`).all(id, since),
      };
    },
    /* Allt i en fil, med smeknamn utbytta mot nummer, för analys */
    exportAll() {
      return {
        exportedAt: new Date().toISOString(), format: 1,
        profiles: this.profiles().map(({ id, limits, skill }) => ({ id, limits, skill })),
        rounds: sql('SELECT * FROM rounds ORDER BY started_at').all().map(r => ({ ...r, meta: JSON.parse(r.meta) })),
        obstacles: sql('SELECT * FROM obstacles ORDER BY round_id, n').all().map(o => ({ ...o, curve: o.curve ? JSON.parse(o.curve) : null })),
      };
    },

    /* En kopia per dag i mappen backup. De sju senaste sparas. */
    backup(now = new Date()) {
      if (dir === ':memory:') return null;
      const folder = join(dir, 'backup'), day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
      const file = join(folder, `snospurten-${day}.sqlite`);
      mkdirSync(folder, { recursive: true });
      if (!existsSync(file)) sql('VACUUM INTO ?').run(file);
      readdirSync(folder).filter(f => /^snospurten-\d{4}-\d\d-\d\d\.sqlite$/.test(f)).sort().slice(0, -7).forEach(f => rmSync(join(folder, f)));
      return file;
    },
  };
}
