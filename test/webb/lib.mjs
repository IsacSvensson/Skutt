/* Hjälp för webbtesterna: startar servern med en tom databas, en webbläsare och en
   påhittad spelare vars kroppspunkter går genom hela kedjan från tolkning till poäng.
   Kräver Playwright (npm i -g playwright) och att "npm run vendor" har körts. */
import { createRequire } from 'node:module';
import { openDatabase } from '../../server/db.js';
import { createApp } from '../../server/server.js';
const { chromium } = createRequire(import.meta.url)('playwright');

/* gifts = frågebubblor på banan. De är avstängda annars, för då går det inte att veta vad som händer i rundan. */
export async function start({ w = 480, h = 360, body = true, gifts = false, url, args = [] } = {}) {
  let db, app;
  if (!url) { db = openDatabase(':memory:'); app = createApp(db); await new Promise(r => app.listen(0, r)); url = `http://localhost:${app.address().port}`; }
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...args] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, permissions: ['camera'], ignoreHTTPSErrors: true }), page = await ctx.newPage(), log = [], outside = [];
  page.on('console', m => { if (!/GPU stall|GL_CLOSE|Automatic fallback|gl_context|OpenGL|XNNPACK|inference_feedback|landmark_projection|Feedback manager/i.test(m.text())) log.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', e => log.push('FEL ' + String(e.stack ?? e).slice(0, 500)));
  page.on('request', r => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  if (body) await page.addInitScript(fakePlayer);
  if (!gifts) await page.addInitScript(() => { const t = setInterval(() => { if (window.skutt) { skutt.CONFIG.gifts.first = 1e9; clearInterval(t); } }, 10); });
  if (process.env.DJUR) await page.addInitScript(id => { setInterval(async () => { if (!window.skutt) return; const s = await import('/js/samling.js'); if (!s.palOnTrack()) s.setPal(id); }, 300); }, process.env.DJUR);   // DJUR=rav ger en följeslagare i vilket test som helst
  await page.goto(url);
  return { page, db, url, log, outside, close: async () => { await browser.close(); app?.close(); app?.closeAllConnections(); } };
}

/* Körs i webbläsaren. P styr kroppen: P.act = 'jump' | 'duck', P.goal = sidläge, P.up = händerna uppe, P.scale = hur nära, P.low = längre ned i bild, P.leg = står på ett ben, P.lean = lutar sig (−1 vänster, 1 höger) */
function fakePlayer() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d'); setInterval(() => { g.fillStyle = `hsl(${Date.now() / 50 % 360} 40% 60%)`; g.fillRect(0, 0, 640, 480); }, 33);
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => c.captureStream(30) } });
  const P = window.P = { x: 0, goal: 0, act: null, t0: 0, up: false, scale: 0.6, jump: 0.2, duck: 0.3, on: true, play: false, pose: null, power: null, hand: 0, low: 0, leg: false, lean: 0, tilt: 0 }, now = () => performance.now() / 1000;
  P.do = act => { P.act = act; P.t0 = now(); };
  const noise = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.006 * P.scale;
  const landmarker = { close() {}, detectForVideo() {
    if (!P.on) return { landmarks: [], worldLandmarks: [] };
    let sh = 0, hp = 0; const u = now() - P.t0;
    if (P.act === 'jump') { if (u < 0.15) { sh = 0.09 * Math.sin(u / 0.15 * Math.PI); hp = sh * 0.8; } else if (u < 0.6) { const k = (u - 0.15) / 0.45; sh = hp = -P.jump * 4 * k * (1 - k); } else if (u < 0.85) { sh = 0.16 * Math.sin((u - 0.6) / 0.25 * Math.PI); hp = sh * 0.8; } else P.act = null; }
    if (P.act === 'duck') { const end = 0.6 + (P.long || 0), k = u < 0.2 ? u / 0.2 : u < end ? 1 : u < end + 0.2 ? 1 - (u - end) / 0.2 : (P.act = null, 0); sh = P.duck * k; hp = P.duck * 0.73 * k; }
    P.x += (P.goal - P.x) * 0.2; P.tilt += (P.lean * 0.12 - P.tilt) * 0.3;
    const a = 640 / 480, H = 0.55 * P.scale, cx = 0.5 - P.x * H / a, pt = (dx, y) => ({ x: cx + dx * H / a + noise(), y: 0.35 + P.low + y * H + noise(), z: 0, visibility: 0.95 }), lm = Array.from({ length: 33 }, () => pt(0, -0.2 + sh));
    const run = P.pose === 'snoboll' ? Math.sin(now() * 10) : 0, k = (s, y) => y - (run * s > 0.2 ? 0.2 : 0), W = { flyga: [0.45, 0.02, 0.3, 0.01], aka: [0.07, -0.27, 0.22, -0.1] }[P.pose];
    const ay = P.up ? -0.25 : 0.22, wy = P.up ? -0.5 : 0.4, air = P.act === 'jump' ? Math.min(hp, 0) : 0;
    for (const [i, dx, y] of [[7, 0.06, -0.22 + sh], [8, -0.06, -0.22 + sh], [11, 0.13, sh], [12, -0.13, sh], [13, 0.2, ay + sh], [14, -0.2, ay + sh], [15, 0.2, wy + sh], [16, -0.2, wy + sh], [23, 0.08, 0.38 + hp], [24, -0.08, 0.38 + hp], [25, 0.08, k(1, 0.69 + (hp + air) / 2)], [26, -0.08, k(-1, 0.69 + (hp + air) / 2)], [27, 0.08, 1 + air], [28, -0.08, 1 + air]]) lm[i] = pt(dx, y);
    if (P.leg) { lm[25] = pt(0.1, 0.52 + hp); lm[27] = pt(0.08, 0.76 + hp); }
    if (W) { lm[15] = pt(W[0], W[1] + sh); lm[16] = pt(-W[0], W[1] + sh); lm[13] = pt(W[2], W[3] + sh); lm[14] = pt(-W[2], W[3] + sh); } else if (P.hand) { lm[P.hand < 0 ? 15 : 16] = pt(-0.2 * P.hand, -0.45 + sh); lm[P.hand < 0 ? 13 : 14] = pt(-0.2 * P.hand, -0.2 + sh); }
    if (Math.abs(P.tilt) > 0.001) for (let i = 0; i < 23; i++) lm[i].x -= P.tilt * H / a;
    return { landmarks: [lm], worldLandmarks: [lm.map(q => ({ x: (q.x - cx) * 2, y: (q.y - 0.35 - P.low) * 2, z: 0, visibility: q.visibility }))] };
  } };
  addEventListener('load', () => { const t = setInterval(() => { if (window.skutt) { skutt.tracker.landmarker = landmarker; clearInterval(t); } }, 20); });
  // Spelaren följer övningens och spelets signaler med mänsklig fördröjning
  let step = null; const leans = c => { if (!/^luta/.test(c?.cue)) return 0; if (c.left < 0.75) c.id.leaning = true; return c.id.leaning ? (c.cue === 'lutaV' ? -1 : 1) : 0; };   // lutar sig tills figuren är helt rak, annars blir den hängande strax före
  setInterval(() => {
    const S = window.skutt; if (!S || !P.play) return;
    const pr = S.calibration.practice;
    if (pr) { if (step !== pr.i) { step = pr.i; setTimeout(() => { const s = pr.step; if (/hoppa/.test(s)) P.do('jump'); else if (s === 'ducka') P.do('duck'); else P.goal = { vanster: -0.35, hoger: 0.35, mitten: 0 }[s]; }, 700); } return; }
    step = null; if (S.ui.mode !== 'spel') return;
    const own = S.game.bonus ?? S.game.track;
    if (own?.items.length && !P.lazy) {
      const c = S.nextCue(), soon = c && !c.id.acted; P.pose = own.soloing ? 'snoboll' : null; P.hand = c?.cue === 'upp' && c.left < 0.6 ? 1 : 0; P.leg = c?.cue === 'ettben' && c.left < 0.8; P.lean = leans(c); if (!soon || c.cue === 'upp' || c.cue === 'ettben' || P.lean || /^luta/.test(c.cue) || c.cue === 'bra') return;
      const act = { hoppa: [0.2, () => P.do('jump')], ducka: [0.3, () => { P.long = 0; P.do('duck'); }] }[c.cue] ?? [0.65, () => { if (c.lane != null) P.goal = (c.lane - 1) * 0.38; }]; if (c.left < act[0]) { c.id.acted = true; act[1](); } return;
    }
    // Skateboarden: ett ben när kraften är redo och så länge manualen varar, luta emot på räcket, och P.tricks = åk på allt som kommer
    const g = S.game, cue = S.nextCue(); P.leg = !!g.ride?.manual || (P.power === 'manual' && S.powerReady()); P.lean = leans(cue); if (g.grind || P.lean) return;
    const spot = P.tricks && g.tricks.find(s => !s.done && !s.gone && s.z < 0); if (spot && -spot.z / g.speed < 1.8) P.goal = (spot.lane - 1) * 0.38; if (P.tricks && cue?.cue === 'hoppa' && cue.now && !cue.id.acted) { cue.id.acted = true; P.do('jump'); }
    // Bossens final: händerna upp tills bollen är laddad, och så ett hopp
    const end = S.game.boss?.state === 'final' ? S.game.boss.step : null; if (end === 'ladda') { P.up = P.ended = true; return; } if (P.ended) { P.up = P.ended = false; if (end === 'kasta') setTimeout(() => P.do('jump'), 250); } if (end) return;
    const star = S.game.stars.find(s => !s.done && s.side); P.hand = star && -star.z / S.game.speed < 0.8 ? star.side : 0;
    P.pose = S.game.boss?.tired || (S.game.chase?.running && !P.lazy) ? 'snoboll' : P.power && S.powerReady() ? P.power : null;
    const f = S.nextCue(), ahead = S.game.rows.find(r => !r.done), trap = ahead?.type === 'block' && ahead.acted && ahead.blocked.includes(f?.lane); if ((f?.find || f?.gift) && P.finds !== false && !trap && f.lane !== S.player.lane) P.goal = (f.lane - 1) * 0.38;   // kliver till sakerna i samlingen och till frågebubblorna, men inte in i ett hinder hen just har väjt för
    const r = S.game.rows.find(r => !r.done); if (r?.then && !r.jumped && r.acted && -r.z / S.game.speed < 0.5) { r.jumped = true; P.long = 0; P.do(r.then === 'low' ? 'jump' : 'duck'); } if (!r || r.acted || S.game.power) return; const eta = -r.z / S.game.speed;
    if (r.type !== 'block' && eta < 0.45 + Math.random() * 0.1) { r.acted = true; P.long = r.hold || 0; P.do(r.type === 'low' ? 'jump' : 'duck'); }
    if (r.type === 'block' && eta < 1.1) { r.acted = true; const l = S.player.lane; if (r.blocked.includes(l)) P.goal = ([0, 1, 2].filter(x => !r.blocked.includes(x)).sort((a, b) => Math.abs(a - l) - Math.abs(b - l))[0] - 1) * 0.38; }
  }, 16);
}
/* Spelar fram utan att rita, så fort datorn hinner, tills den egna banan är i läget state ('ingen' = över). Bara för stunder då spelaren inte gör något. */
export const forward = (page, state, max = 90) => page.evaluate(([state, max]) => { const S = skutt, now = () => S.game.track?.state ?? 'ingen'; S.loop.held = true; for (let t = 0; t < max && now() !== state; t += 1 / 60) S.loop.tick(1 / 60, performance.now(), false); S.loop.held = false; if (now() !== state) throw new Error(`kom aldrig till ${state}`); }, [state, max]);
export const mode = (page, m, timeout = 20000) => page.waitForFunction(m => document.body.dataset.lage === m, m, { timeout });
export async function newPlayer(page, name) { await page.click('#nySpelare'); await page.fill('#nyNamn', name); await page.click('#nySpara'); await mode(page, 'meny'); }
export const hands = async (page, m) => { await page.waitForTimeout(1300); await page.evaluate(() => { P.up = true; }); await page.waitForFunction(m => m === 'räknar' ? skutt.calibration.running : document.body.dataset.lage === m, m, { timeout: 8000 }); await page.evaluate(() => { P.up = false; }); };

/* ---------- Träningen ----------
   En påhittad kropp som gör som figuren visar. Tiden spelas fram utan att rita, så ett pass på tio minuter tar några sekunder.
   T.kor(sekunder, { x, borta, still, visa, tid }) = x är sidsteget i kroppslängder, + åt höger, tid = sluta när passet har kommit så långt. Svarar när tiden har gått, eller när läget har bytts. */
export const trana = page => page.evaluate(async () => {
  const H = await import('/js/traning/hallningar.js'), { pass } = await import('/js/traning/pass.js'), { andning } = await import('/js/traning/stallningar.js'), { RORELSER } = await import('/js/traning/rorelselista.js'), S = skutt, o = H.hallning(), r = H.leder(), n = () => (Math.random() + Math.random() - 1) * 0.003;
  const POINTS = { axel: [12, 11], armbage: [14, 13], hand: [16, 15], hoft: [24, 23], kna: [26, 25], ankel: [28, 27] }, size = 0.36;
  const points = x => { H.led(o, r); const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.25, z: 0, visibility: 0.95 })); for (const k in POINTS) POINTS[k].forEach((i, j) => { const q = r.at[k + 'HV'[j]]; lm[i] = { x: 0.5 - (-q.x * size + x * 0.33) / (4 / 3) + n(), y: 0.7 - q.y * size + n(), z: 0, visibility: 0.95 }; }); return lm; };
  S.tracker.landmarker = null; S.loop.held = true;
  window.T = { pass, x: 0, slag: 0, per: {}, kor(time, { x = 0, borta = false, still = false, visa = false, tid = null } = {}) {
    const mode = S.ui.mode, dt = 1 / 20;
    for (let t = 0; t < time && S.ui.mode === mode; t += dt) {
      const g = pass.gang; if (S.ui.mode === 'pass' && pass.count <= 0 && !borta && RORELSER[g.now.id]?.mat === 'steg') { T.slag += g.bpm * dt / 60; const q = T.per[g.now.id + g.now.v] ??= [0, 0]; q[0] += g.bpm * dt / 60; T.nu = q; } else T.nu = null; const had = pass.steps; T.x += (x - T.x) * 0.25; if (still || S.ui.mode !== 'pass' || pass.count > 0) H.nolla(o); else if (g.now.yoga) H.stallning(o, g.now.id, g.now.g, andning(g.into, g.del.breath), g.into / 10); else H.rorelse(o, g.now.id, g.beat - g.moveBeat, g.now.v, g.now.per, g.now.half);
      if (pass.camera) if (borta) { S.tracker.seenAt = -1e9; S.traning.lost(dt); } else { S.tracker.landmarks = points(T.x); S.tracker.seenAt = performance.now(); S.traning.seen(dt); if (T.nu) T.nu[1] += pass.steps - had; }
      S.loop.tick(dt, performance.now(), false); if (tid && pass.gang.t >= tid) break;
    }
    if (visa) S.loop.tick(0.001, performance.now(), true); return S.ui.mode;
  } };
});
