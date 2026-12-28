/* Väljer själv hur fin bilden ska vara. Sänker direkt när datorn inte hinner med, och provar en högre nivå igen i menyn.
   En nivå som har misslyckats får vänta längre och längre innan den provas på nytt. Vet inget om grafiken, så den kan testas i Node. */
export const LEVELS = [
  { name: 'enkel', scale: 0.62, samples: 0, bloom: false, shadow: 0, detail: 0 },
  { name: 'låg', scale: 0.72, samples: 0, bloom: true, shadow: 1024, detail: 0 },
  { name: 'mellan', scale: 0.85, samples: 4, bloom: true, shadow: 1024, detail: 1 },
  { name: 'hög', scale: 1, samples: 4, bloom: true, shadow: 2048, detail: 1 },
];
const SLOW = 1 / 40, FAST = 1 / 54, WINDOW = 80, PATIENCE = 45, SPIKES = 0.1;       // SPIKES = så stor del av bilderna får ta lång tid utan att räknas. Enstaka stopp beror på annat än grafiken.

export class Kvalitet {
  /* level = nivån från förra gången. change(nivå) anropas när den byts. */
  constructor({ level = LEVELS.length - 1, max = LEVELS.length - 1, change = () => {} } = {}) { Object.assign(this, { max, change, level: Math.min(max, Math.max(0, level)), locked: false, time: 0, sum: 0, n: 0, good: 0, failed: {}, list: new Float32Array(WINDOW) }); }
  get now() { return LEVELS[this.level]; }
  set(level) { level = Math.min(this.max, Math.max(0, level)); this.sum = this.n = this.good = 0; if (level === this.level) return; this.level = level; this.change(this.now, level); }
  /* dt = sekunder sedan förra bilden. calm = det gör inget om bilden hackar till, till exempel i menyn. */
  frame(dt, calm = false) {
    if (this.locked) return; this.time += dt; if (dt > 1) return;                                        // fliken har varit gömd
    this.sum += this.list[this.n] = Math.min(dt, 0.2); if (++this.n < WINDOW && this.sum < 2.5) return;
    const l = this.list.subarray(0, this.n).sort(), keep = this.n - Math.floor(this.n * SPIKES), avg = l.subarray(0, keep).reduce((s, x) => s + x, 0) / keep; this.sum = this.n = 0;
    if (avg > SLOW) { if (this.level > 0) { const f = this.failed[this.level] ??= { times: 0, at: 0 }; f.times++; f.at = this.time; this.set(this.level - (avg > SLOW * 2 ? 2 : 1)); } return; }
    this.good = avg < FAST ? this.good + 1 : 0;
    const f = this.failed[this.level + 1], wait = f ? PATIENCE * 3 ** Math.min(4, f.times - 1) : 0;
    if (calm && this.good >= 4 && this.level < this.max && (!f || this.time - f.at > wait)) this.set(this.level + 1);
  }
}
/* Ritar datorn utan grafikkort? Då börjar vi på den enklaste nivån i stället för att hacka oss dit. */
export function softwareGpu(gl) { try { const x = gl.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|softpipe|basic render/i.test(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''); } catch { return false; } }
