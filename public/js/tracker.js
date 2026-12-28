/* Webbkameran och MediaPipe. Bilden tolkas här i webbläsaren och lämnar aldrig datorn.
   Tolkningen tar 35–70 ms per bild på en vanlig bärbar dator. Den sköts därför av en egen tråd, så att spelet kan rita under tiden. */
import { CONFIG } from './config.js';
import { $, clamp, mix, store } from './util.js';
import { PoseReader, measure } from './reader.js';
import { startPose } from './kropp.js';

export const video = $('video'), pipCanvas = $('kamera'), pip = pipCanvas.getContext('2d');

export const on = { seen() {}, lost() {}, unplugged() {} };   // kopplas ihop med spelet i main.js

export const tracker = {
  landmarker: null,  // PoseThread, eller MediaPipes egen när tolkningen får ske på sidan
  stream: null, wasmBytes: null, modelBytes: null,
  lastVideoTime: -1, lastRun: 0, cost: 15, fps: 0, delegate: '', thread: false,
  landmarks: null,   // 33 punkter i bildkoordinater (0–1)
  world: null,       // samma punkter i meter, med djup
  seenAt: -1e9,      // när spelaren senast syntes (ms)
};

/* Hämtar en fil och rapporterar hur många byte som har kommit */
async function fetchBytes(url, report) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} för ${url}`);
  const total = +res.headers.get('content-length') || 0, chunks = []; let size = 0;
  for (const r = res.body.getReader(); ;) {
    const { done, value } = await r.read();
    if (done) break;
    chunks.push(value); size += value.length; report(size, total);
  }
  const out = new Uint8Array(size); let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

/* Tråden som tolkar kamerabilderna, en i taget. ask() skickar en bild och answer är svaret, som hämtas i början av nästa bildruta. */
const START_TIME = 30000, SILENCE = 8000;   // ms: så länge får tråden på sig att starta, och så länge får ett svar dröja
class PoseThread {
  answer = null; asked = null; silent = 0;
  static async start(urls, wasm, model) {
    const t = new PoseThread(), w = t.worker = new Worker(new URL('./kroppstrad.js', import.meta.url), { type: 'module' });
    let timer; try {
      t.delegate = await new Promise((ok, no) => {
        timer = setTimeout(() => no(new Error('Tråden svarar inte.')), START_TIME);
        w.onerror = e => no(new Error(e.message || 'Tråden gick inte att starta.')); w.onmessage = ({ data }) => (data.error ? no(new Error(data.error)) : ok(data.ready)); w.postMessage({ start: { urls, wasm, model } });
      });
    } catch (e) { w.terminate(); throw e; } finally { clearTimeout(timer); }
    w.onerror = e => { t.answer = { error: e.message || 'Tråden stannade.' }; }; w.onmessage = ({ data }) => { t.answer = data; };
    return t;
  }
  /* about = det som ska följa med svaret */
  async ask(video, at, about) {
    this.asked = about; this.silent = 0;
    try { const frame = self.VideoFrame ? new VideoFrame(video, { timestamp: at * 1000 }) : await createImageBitmap(video); this.worker.postMessage({ frame, at }, [frame]); }
    catch { this.asked = null; }           // kameran hann stängas, nästa bild får gå i stället
  }
  /* Svaret om det har kommit, annars null. passed = ms sedan förra bildrutan. Tiden räknas bara medan sidan syns. */
  take(passed) {
    if (!this.answer) { if (this.asked && (this.silent += Math.min(passed, 100)) > SILENCE) throw new Error('Tråden svarar inte.'); return null; }
    const res = { ...this.answer, ...this.asked }; this.answer = this.asked = null; if (res.error) throw new Error(res.error); return res;
  }
  close() { this.worker.terminate(); }
}

/* Laddar kroppsspårningen: i en egen tråd, eller på sidan om det inte går. thread = false när datorn ritar utan grafikkort, för då räcker processorn inte till båda på en gång. */
let stops = 0;                             // så många gånger tråden har stannat mitt i spelet
export async function loadTracker(onProgress, thread = true) {
  if (tracker.landmarker) return;
  const { wasm, model } = CONFIG.mediapipe, got = [[0, 1], [0, 1]];
  const report = i => (n, total) => { got[i] = [n, total || n]; onProgress(clamp((got[0][0] + got[1][0]) / (got[0][1] + got[1][1]), 0, 1)); };
  const [wasmBytes, modelBytes] = await Promise.all([tracker.wasmBytes ?? fetchBytes(wasm, report(0)), tracker.modelBytes ?? fetchBytes(model, report(1))]);
  tracker.wasmBytes = wasmBytes; tracker.modelBytes = modelBytes;
  onProgress(1);

  let pose = null;
  if (thread && stops < 2) try { pose = await PoseThread.start(CONFIG.mediapipe, wasmBytes, modelBytes); } catch (e) { console.info('Spårningen gick inte att starta i en egen tråd.', e); }
  const own = pose ?? await startPose(CONFIG.mediapipe, wasmBytes, modelBytes, ['GPU', 'CPU']);
  Object.assign(tracker, { landmarker: pose ?? own.landmarker, delegate: own.delegate, thread: !!pose });
}

/* Ber om kameran och översätter webbläsarens felkoder till begriplig svenska. */
export async function openCamera() {
  if (tracker.stream?.active) return;
  if (!navigator.mediaDevices?.getUserMedia)
    throw new Error('Den här webbläsaren släpper inte fram kameran. Kontrollera att adressen börjar med https:// och att certifikatet är installerat på datorn.');
  try {
    const size = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, chosen = store.get('kameraId');
    const open = extra => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...size, ...extra } });
    // Är den valda kameran urkopplad används standardkameran
    tracker.stream = chosen ? await open({ deviceId: { exact: chosen } }).catch(e => { if (['OverconstrainedError', 'NotFoundError'].includes(e.name)) return open({ facingMode: 'user' }); throw e; }) : await open({ facingMode: 'user' });
  } catch (e) {
    const text = {
      NotAllowedError: 'Kameran är inte tillåten. Godkänn kameran för sidan i webbläsarens adressfält och försök igen, eller spela utan kamera.',
      NotFoundError: 'Hittar ingen kamera. Anslut en webbkamera och försök igen, eller spela utan kamera.',
      NotReadableError: 'Kameran används av ett annat program. Stäng det och försök igen.',
    }[e.name] ?? `Kameran gick inte att starta (${e.name}).`;
    throw Object.assign(new Error(text), { cause: e });
  }
  video.srcObject = tracker.stream;
  // Om kameran dras ur mitt i spelet
  tracker.stream.getVideoTracks()[0].addEventListener('ended', () => {
    closeCamera();
    on.unplugged();
  });
  await video.play().catch(e => { throw new Error('Kamerabilden gick inte att visa. Försök igen.', { cause: e }); });
  pipCanvas.height = Math.round(pipCanvas.width * video.videoHeight / video.videoWidth) || 360;
  document.body.classList.add('harKamera');
}

export function closeCamera() {
  tracker.stream?.getTracks().forEach(t => t.stop());
  tracker.stream = null; video.srcObject = null;
  tracker.landmarks = tracker.world = null;
  document.body.classList.remove('harKamera');
}

/* Hinner tråden inte med? Då tar ritningen för mycket av datorn, och rörelserna är viktigare än bilden.
   waiting = ett svar dröjer just nu, slow = det tar för lång tid i genomsnitt. */
const LATE = 100, SLOW = 90;               // ms
export const crowded = { get waiting() { const a = tracker.landmarker?.asked; return !!a && performance.now() - a.at > LATE; }, get slow() { return tracker.thread && !!tracker.stream && tracker.cost > SLOW; } };

/* Körs varje bildruta, men analyserar bara nya videobilder. */
let lastTrack = 0;
export function track(now) {
  const lm = tracker.landmarker, thread = lm instanceof PoseThread, passed = now - lastTrack; lastTrack = now;
  if (thread) {
    let res; try { res = lm.take(passed); } catch (e) { stops++; lm.close(); tracker.landmarker = null; throw e; }      // laddas på nytt när kameran startas igen
    if (res && res.stream === tracker.stream) found(res);                                                           // annars har kameran stängts under tiden
    if (lm.asked) return;
  }
  if (!lm || !tracker.stream || video.readyState < 2 || video.currentTime === tracker.lastVideoTime) return;
  if (now - tracker.lastRun < Math.max(28, tracker.cost * 1.25)) return; // låt 3D-grafiken få tid på svaga datorer
  const about = { at: now, since: now - tracker.lastRun, stream: tracker.stream };
  tracker.lastRun = now; tracker.lastVideoTime = video.currentTime;
  if (thread) return void lm.ask(video, now, about);
  const t0 = performance.now(), res = lm.detectForVideo(video, now);
  found({ ...about, points: res.landmarks[0] ?? null, world: res.worldLandmarks[0] ?? null, ms: performance.now() - t0 });
}

/* En tolkad bild. at = när den togs, since = ms sedan den förra, ms = så lång tid tolkningen tog. */
function found({ points: lm, world, at, since, ms }) {
  tracker.cost = mix(tracker.cost, ms, 0.1);
  if (since < 2000) tracker.fps = mix(tracker.fps || 1000 / since, 1000 / since, 0.1);

  const { MIN_VISIBILITY: V } = CONFIG.pose, seen = lm && lm[11].visibility > V && lm[12].visibility > V;
  tracker.landmarks = lm;
  tracker.world = seen ? world : null;
  const dt = Math.min(since / 1000, 0.25);
  if (seen) {
    tracker.seenAt = at;
    const m = measure(lm, video.videoWidth / video.videoHeight);
    on.seen(m, dt, reader.base ? reader.update(m, at / 1000, dt) : null, tracker.world);
  } else on.lost(dt);
  drawPip(lm);
}

export const reader = new PoseReader();

/* Ritar kamerabilden spegelvänd med skelett, filgränser och linjer för hopp och duckning. */
const BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32],[15,19],[16,20]];
function drawPip(lm) {
  const w = pipCanvas.width, h = pipCanvas.height, c = pip;
  c.save(); c.scale(-1, 1); c.drawImage(video, -w, 0, w, h); c.restore();

  if (reader.base) {
    const b = reader.base, dx = reader.edge * b.body / b.aspect * w, x = b.x * w;
    const lanes = [[0, x - dx], [x - dx, x + dx], [x + dx, w]][reader.lane];
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(lanes[0], 0, lanes[1] - lanes[0], h);
    const line = (x1, y1, x2, y2, color, dash) => { c.strokeStyle = color; c.setLineDash(dash); c.lineWidth = 3; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
    line(x - dx, 0, x - dx, h, '#fff', []); line(x + dx, 0, x + dx, h, '#fff', []);
    const up = (b.y - reader.limits.jump * b.body) * h, down = (b.y + reader.limits.duck * b.body) * h;
    line(0, up, w, up, reader.jumping ? '#fff' : '#ff8791', [12, 8]); line(0, down, w, down, reader.ducking ? '#fff' : '#8fd0ff', [12, 8]);
    c.setLineDash([]); c.font = '800 27px Nunito, sans-serif'; c.lineWidth = 6; c.strokeStyle = '#12304f';
    for (const [text, y] of [['Hoppa', up - 7], ['Ducka', down + 27]]) { c.strokeText(text, 8, y); c.fillStyle = '#fff'; c.fillText(text, 8, y); }
  }
  if (lm) {
    const V = 0.4, X = p => (1 - p.x) * w, Y = p => p.y * h;
    c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = '#fff';
    c.beginPath();
    for (const [a, b] of BONES) if (lm[a].visibility > V && lm[b].visibility > V) { c.moveTo(X(lm[a]), Y(lm[a])); c.lineTo(X(lm[b]), Y(lm[b])); }
    c.stroke();
    c.fillStyle = '#d62839';
    for (const i of [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) if (lm[i].visibility > V) { c.beginPath(); c.arc(X(lm[i]), Y(lm[i]), 6, 0, 7); c.fill(); }
  }
  const pose = !lm ? 'Ser ingen' : reader.jumping ? 'Hoppar' : reader.ducking ? 'Duckar' : 'Står';
  $('lageText').textContent = lm && reader.base ? `${['Vänster', 'Mitten', 'Höger'][reader.lane]}, ${pose.toLowerCase()}` : pose;
  $('lageFps').textContent = `${Math.round(tracker.fps)} b/s`;
}

/* Alla kameror. Namnen syns först när en kamera är godkänd. */
export async function listCameras() {
  try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId); } catch { return []; }
}
export const currentCamera = () => tracker.stream?.getVideoTracks()[0]?.getSettings?.().deviceId;
