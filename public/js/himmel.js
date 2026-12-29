/* Himlarnas målningar: molnen och det som syns vid horisonten. Färgtoningen, solen och stjärnorna räknas fram i grafik/kupol.js.
   Bilden täcker ett halvt varv och upprepas, så vänster och höger kant måste passa ihop. */
import { mix } from './util.js';

const R = Math.random, P = Math.PI;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const blend = (a, b, t) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(mix(v, y[i], t))).join()})`; };

/* Det som syns vid horisonten. Målas på genomskinlig botten, himlen bakom räknas fram i grafik/kupol.js. */
export function paintHorizon(c, w, h, t) {
  const wrap = (x, r, fn) => { for (const d of [-w, 0, w]) if (x + d + r > 0 && x + d - r < w) fn(x + d); };
  const soft = (x, y, r, color, a, core = 0) => wrap(x, r, X => { const q = c.createRadialGradient(X, y, 0, X, y, r); q.addColorStop(0, `rgba(${color},${a})`); q.addColorStop(core, `rgba(${color},${a})`); q.addColorStop(1, `rgba(${color},0)`); c.fillStyle = q; c.fillRect(X - r, y - r, r * 2, r * 2); });
  // Diset lägger sig bara över det som redan är målat
  const haze = (from, to, a = 1) => { const q = c.createLinearGradient(0, from, 0, to), k = rgb(t.sky[4]).join(); q.addColorStop(0, `rgba(${k},0)`); q.addColorStop(1, `rgba(${k},${a})`); c.globalCompositeOperation = 'source-atop'; c.fillStyle = q; c.fillRect(0, from, w, h - from); c.globalCompositeOperation = 'source-over'; };
  if (t.low) soft(w * 0.43, h * 0.86, 430, t.low, 0.45);
  (t.jungle ? paintJungle : t.candy ? paintCandy : t.game ? paintGame : t.music ? paintTown : t.sea ? paintSeafront : t.haunt ? paintHaunted : paintMountains)({ c, w, h, t, wrap, haze, soft });
}

/* Molnen målas en gång i gråskala: ljust = ovansidan, mörkt = undersidan. Färgen läggs på av temat. */
export function paintClouds(c, w, h, style) {
  const wrap = (x, r, fn) => { for (const d of [-w, 0, w]) if (x + d + r > 0 && x + d - r < w) fn(x + d); };
  if (style === 'block') return blockClouds({ c, w, h, wrap, light: '#ffffff', under: '#404040' });
  // Varje moln målas på en egen yta. Undersidan suddas där, annars skulle suddet ta en bit av grannmolnet också.
  const own = document.createElement('canvas'), W = own.width = 760, H = own.height = 260, o = own.getContext('2d'), X0 = W / 2, Y0 = H * 0.68;
  const soft = (x, y, r, v, a, core) => { const q = o.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${v},${v},${v},${a})`); q.addColorStop(core, `rgba(${v},${v},${v},${a * 0.96})`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); o.fillStyle = q; o.fillRect(x - r, y - r, r * 2, r * 2); };
  for (let i = 0; i < 11; i++) {
    const big = i % 3 === 0, x = (i + R() * 0.6) / 11 * w, y = h * (big ? 0.42 + R() * 0.14 : 0.24 + R() * 0.3), s = big ? 30 + R() * 14 : 15 + R() * 13, n = big ? 15 : 9, puffs = [];
    for (let j = 0; j < n; j++) { const k = (j + 0.5) / n, arch = Math.sin(k * P); puffs.push([X0 + (k - 0.5) * s * n * 0.55 + (R() - 0.5) * s * 0.4, Y0 - arch * s * (0.35 + R() * 0.75), s * (0.45 + arch * (0.35 + R() * 0.35))]); if (R() < 0.6) puffs.push([X0 + (k - 0.5) * s * n * 0.4, Y0 - arch * s * (0.9 + R() * 0.7), s * (0.3 + R() * 0.35)]); }
    puffs.sort((a, b) => a[1] - b[1]); o.clearRect(0, 0, W, H);
    for (const [px, py, r] of puffs) soft(px, py + r * 0.34, r * 1.08, 90, 0.8, 0.62);
    for (const [px, py, r] of puffs) soft(px - r * 0.06, py - r * 0.04, r * 0.94, 205, 0.75, 0.5);
    for (const [px, py, r] of puffs) soft(px - r * 0.16, py - r * 0.24, r * 0.66, 255, 0.85, 0.35);
    // Platt, mjuk undersida
    o.globalCompositeOperation = 'destination-out'; const q = o.createLinearGradient(0, Y0 + s * 0.18, 0, Y0 + s * 0.62); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,1)'); o.fillStyle = q; o.fillRect(0, Y0 + s * 0.18, W, H); o.globalCompositeOperation = 'source-over';
    wrap(x, X0, X => c.drawImage(own, X - X0, y - Y0));
  }
}

/* Fjäll med en solsida och en skuggsida, och skog nedanför */
function paintMountains({ c, w, h, t, wrap, haze }) {
  const peak = (x, base, H, W, lit, dark, rock) => {
    const n = 7, edge = s => Array.from({ length: n }, (_, i) => { const k = i / n; return [s * W * (1 - k) * (1 + (R() - 0.5) * 0.12), -H * (k ** 1.15 + (R() - 0.5) * 0.05)]; });
    const left = edge(-1), right = edge(1).reverse(), mid = Array.from({ length: 8 }, (_, i) => [(i % 2 ? 0.16 : -0.05) * W * (i / 8 + 0.2) + W * 0.12 * i / 8, -H * (1 - (i + 1) / 8)]);
    const rocks = Array.from({ length: 6 }, () => { const k = 0.35 + R() * 0.5; return [-W * k * (0.3 + R() * 0.5), -H * (1 - k), W * (0.02 + R() * 0.03), H * (0.06 + R() * 0.09)]; });
    wrap(x, W * 1.2, X => {
      const path = list => { c.beginPath(); list.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](X + a, base + b)); c.closePath(); c.fill(); };
      c.fillStyle = lit; path([...left, [0, -H], ...right, [W, 0]]); c.fillStyle = dark; path([[0, -H], ...right, [W, 0], ...mid.reverse()]); mid.reverse();
      c.fillStyle = rock; for (const [a, b, s, l] of rocks) path([[a + s, b - l], [a + s * 1.2, b - l * 0.3], [a - s * 0.4, b + l * 0.5], [a - s, b + l * 0.4], [a, b - l * 0.2]]);
    });
  };
  const range = (n, base, H, W, far) => { const list = Array.from({ length: n }, (_, i) => [(i + 0.2 + R() * 0.6) / n * w, H * (0.6 + R() * 0.4)]); for (const [x, y] of list.sort(() => R() - 0.5)) peak(x, base, y, W * (0.7 + R() * 0.5), blend(t.ridge[0], t.sky[3], far), blend(t.ridge[1], t.sky[3], far * 0.8), blend(t.ridge[1], '#40566e', 0.16 * (1 - far))); haze(base - H * 0.75, base); };
  range(9, h * 0.98, h * 0.42, w * 0.095, 0.5); range(8, h, h * 0.27, w * 0.085, 0.12);
  // Skogsbryn i två lager, som bleknar i diset
  for (const [base, tall, far] of [[0.93, 17, 0.62], [0.975, 25, 0.42]]) {
    c.fillStyle = blend('#2a5a5c', t.sky[4], far + (t.stars > 0.9 ? 0.12 : 0));
    const line = x => h * base - 9 * Math.sin(x / w * P * 6) - 5 * Math.sin(x / w * P * 14 + 1);
    c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, line(x)); c.lineTo(w, h); c.fill();
    for (let x = 0; x < w; x += tall * 0.42) { const H = tall * (0.6 + R() * 0.7), y = line(x) + 3; for (const k of [0, 0.3, 0.58]) { c.beginPath(); c.moveTo(x, y - H * (k + 0.5)); c.lineTo(x + H * 0.28 * (1 - k * 0.8), y - H * k); c.lineTo(x - H * 0.28 * (1 - k * 0.8), y - H * k); c.fill(); } }
  }
  haze(h * 0.9, h);
}

/* Höga klippor med grönska på toppen, en tempelpyramid och trädkronor i lager */
function paintJungle({ c, w, h, t, wrap, haze }) {
  const tower = (x, base, H, W, far) => {
    const lit = blend(t.ridge[0], t.sky[3], far), dark = blend(t.ridge[1], t.sky[3], far), top = blend('#3f8a45', t.ridge[0], 0.45 + far * 0.5), bumps = Array.from({ length: 11 }, (_, i) => [(i / 10 - 0.5) * 1.7 * W * (0.7 + R() * 0.3), (R() * 0.5 + 0.3) * W * 0.5]), falls = R() < 0.35;
    wrap(x, W * 1.6, X => {
      const body = s => { c.beginPath(); c.moveTo(X + s * W * 0.12, base - H); c.bezierCurveTo(X + W * 0.95, base - H * 1.04, X + W * 0.72, base - H * 0.5, X + W * 1.25, base); c.lineTo(X + (s ? W * 0.2 : -W * 1.25), base); if (s) c.bezierCurveTo(X + W * 0.35, base - H * 0.4, X - W * 0.05, base - H * 0.6, X + W * 0.12, base - H); else c.bezierCurveTo(X - W * 0.72, base - H * 0.5, X - W * 0.95, base - H * 1.04, X, base - H); c.fill(); };
      c.fillStyle = lit; body(0); c.fillStyle = dark; body(1);
      if (falls) { c.fillStyle = 'rgba(235,250,250,.75)'; c.fillRect(X - W * 0.4, base - H * 0.9, W * 0.13, H * 0.8); }
      c.fillStyle = top; for (const [dx, r] of bumps) { c.beginPath(); c.ellipse(X + dx * 0.62, base - H + Math.abs(dx) * 0.3 + r * 0.25, r * 0.95, r * 1.05, 0, 0, 7); c.fill(); }
    });
  };
  for (let i = 0; i < 9; i++) tower((i + R() * 0.7) / 9 * w, h, h * (0.3 + R() * 0.24), w * (0.018 + R() * 0.016), 0.6); haze(h * 0.55, h * 0.98, 0.9);
  for (let i = 0; i < 6; i++) tower((i + 0.15 + R() * 0.5) / 6 * w, h, h * (0.24 + R() * 0.16), w * (0.022 + R() * 0.014), 0.22); haze(h * 0.7, h, 0.85);
  // Pyramiden, med trappa och ljus i dörren
  const X = w * 0.585, base = h * 0.97, H = h * 0.33, W = w * 0.075, stone = t.gold ? '#e2a642' : blend(t.ridge[0], t.sky[3], 0.12), side = t.gold ? '#b57a2c' : blend(t.ridge[1], t.sky[3], 0.18);
  for (let i = 0; i < 7; i++) { const s = W * (1 - i * 0.115), y = base - H * 0.8 * i / 7, k = H * 0.8 / 7 + 1; c.fillStyle = stone; c.fillRect(X - s, y - k, s * 2, k); c.fillStyle = side; c.fillRect(X + s * 0.45, y - k, s * 0.55, k); c.fillStyle = 'rgba(255,255,230,.22)'; c.fillRect(X - s, y - k, s * 2, 2); }
  c.fillStyle = blend('#efe3b8', t.sky[3], 0.3); c.beginPath(); c.moveTo(X - W * 0.16, base); c.lineTo(X - W * 0.1, base - H * 0.8); c.lineTo(X + W * 0.1, base - H * 0.8); c.lineTo(X + W * 0.16, base); c.fill();
  c.fillStyle = stone; c.fillRect(X - W * 0.22, base - H, W * 0.44, H * 0.21); c.fillStyle = side; c.fillRect(X - W * 0.27, base - H * 1.04, W * 0.54, H * 0.06); c.fillStyle = t.gold || t.stars > 0.9 ? '#ffe39a' : 'rgba(40,50,40,.65)'; c.fillRect(X - W * 0.06, base - H * 0.94, W * 0.12, H * 0.14);
  haze(h * 0.78, h, 0.7);
  for (const [at, r, far] of [[0.9, 17, 0.55], [0.95, 23, 0.34], [1, 27, 0.12]]) {
    const list = Array.from({ length: Math.round(w / r * 1.1) }, (_, i) => [i * r / 1.1, h * at + 8 * Math.sin(i * r / w * P * 6) + (R() - 0.5) * r * 0.6, r * (0.7 + R() * 0.6)]);
    for (const [dy, k] of [[0, 0], [-0.32, 0.18]]) { c.fillStyle = blend(blend(t.ridge[1], t.ridge[0], k * 3), t.sky[4], far); for (const [x, y, q] of list) wrap(x, q, xx => { c.beginPath(); c.arc(xx + dy * q * 0.6, y + dy * q, q * (1 + dy * 0.8), 0, 7); c.fill(); }); }
    haze(h * (at - 0.03), h, 0.8);
  }
}

/* Glassberg med rinnande sås, ett tårtslott, en regnbåge och kullar med klubbor */
function paintCandy({ c, w, h, t, wrap, haze }) {
  const night = t.stars > 0.9, tone = (col, far) => blend(night ? blend(col, '#3a2a6a', 0.45).replace(/rgb\((\d+),(\d+),(\d+)\)/, (_, a, b, d) => '#' + [a, b, d].map(v => (+v).toString(16).padStart(2, '0')).join('')) : col, t.sky[3], far);
  if (t.rainbow) { c.lineWidth = 9; ['#ff6b8b', '#ffab5e', '#ffe066', '#7fe0a0', '#6cc7f5', '#b18cff'].forEach((col, i) => { c.globalAlpha = 0.72; c.strokeStyle = col; c.beginPath(); c.arc(w * 0.52, h * 1.02, h * 0.74 - i * 9, P, P * 2); c.stroke(); }); c.globalAlpha = 1; }
  const scoop = (x, base, r, tall, col, sauce, far) => wrap(x, r * 1.5, X => {
    c.fillStyle = tone(col, far); c.beginPath(); c.moveTo(X - r * 1.25, base); c.bezierCurveTo(X - r * 1.05, base - tall * 0.5, X - r * 0.95, base - tall, X, base - tall); c.bezierCurveTo(X + r * 0.95, base - tall, X + r * 1.05, base - tall * 0.5, X + r * 1.25, base); c.fill();
    c.fillStyle = tone('#ffffff', far); c.globalAlpha = 0.28; c.beginPath(); c.ellipse(X - r * 0.4, base - tall * 0.55, r * 0.3, tall * 0.3, 0.25, 0, 7); c.fill(); c.globalAlpha = 1;
    c.fillStyle = tone(sauce, far); c.beginPath(); c.moveTo(X - r * 0.8, base - tall * 0.66); c.bezierCurveTo(X - r * 0.7, base - tall * 1.03, X + r * 0.7, base - tall * 1.03, X + r * 0.8, base - tall * 0.66); const n = 5; for (let i = 0; i < n; i++) { const a = X + r * 0.8 - (i + 1) * r * 1.6 / n, m = a + r * 0.8 / n; c.quadraticCurveTo(m, base - tall * (0.66 - (i % 2 ? 0.3 : 0.17)), a, base - tall * 0.66); } c.fill();
    c.fillStyle = tone('#ff4766', far); c.beginPath(); c.arc(X, base - tall * 1.02, r * 0.16, 0, 7); c.fill();
  });
  const cols = [['#ffc2dc', '#ff7fb0'], ['#fff0cf', '#8a5234'], ['#bdf0dd', '#5fd0b0'], ['#d9c8ff', '#9b7bf0'], ['#c4ebff', '#5fb8ec']];
  for (let i = 0; i < 9; i++) scoop((i + R() * 0.6) / 9 * w, h, w * (0.045 + R() * 0.02), h * (0.34 + R() * 0.16), ...cols[i % 5], 0.5); haze(h * 0.6, h, 0.75);
  // Slottet: torn med strutar som tak
  const X = w * 0.6, B = h * 0.97, tower = (dx, W, H, roof, wall) => { const x = X + dx; c.fillStyle = tone(wall, 0.12); c.fillRect(x - W, B - H, W * 2, H); c.fillStyle = tone('#d98fb0', 0.2); c.globalAlpha = 0.4; c.fillRect(x + W * 0.3, B - H, W * 0.7, H); c.globalAlpha = 1; c.fillStyle = tone(roof, 0.08); c.beginPath(); c.moveTo(x - W * 1.35, B - H + 3); c.lineTo(x, B - H - W * 3.1); c.lineTo(x + W * 1.35, B - H + 3); c.fill(); c.fillStyle = '#fff6fb'; for (let i = -2; i < 3; i++) { c.beginPath(); c.arc(x + i * W * 0.52, B - H + 4, W * 0.32, 0, 7); c.fill(); } c.fillStyle = night ? '#ffe39a' : tone('#8a5234', 0.2); c.beginPath(); c.roundRect(x - W * 0.25, B - H * 0.82, W * 0.5, W * 0.9, W * 0.25); c.fill(); };
  tower(-62, 13, 78, '#8fdcc6', '#ffe3ee'); tower(62, 13, 86, '#ffd25f', '#ffe3ee'); tower(-34, 17, 104, '#b79bff', '#fff3dd'); tower(34, 17, 98, '#7fd0f2', '#fff3dd'); tower(0, 22, 138, '#ff7fb0', '#ffeef5'); haze(h * 0.8, h, 0.6);
  for (const [at, amp, far, col] of [[0.93, 16, 0.4, '#ffb4d4'], [0.985, 12, 0.14, '#ff9dc6']]) {
    const y = x => h * at - amp * Math.sin(x / w * P * 8 + at * 40) - amp * 0.4 * Math.sin(x / w * P * 18);
    for (let i = 0; i < 26; i++) { const x = (i + R() * 0.7) / 26 * w, H = 16 + R() * 22, r = 6 + R() * 6; wrap(x, r, X2 => { c.strokeStyle = tone('#ffffff', far); c.lineWidth = 2.5; c.beginPath(); c.moveTo(X2, y(x) + 4); c.lineTo(X2, y(x) - H); c.stroke(); c.fillStyle = tone(['#5fd0e8', '#ff6f9f', '#ffd25f', '#9b7bf0', '#6fdc9f'][i % 5], far); c.beginPath(); c.arc(X2, y(x) - H, r, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 1.6; c.beginPath(); c.arc(X2, y(x) - H, r * 0.5, 0, 4.6); c.stroke(); }); }
    c.fillStyle = tone(col, far); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 6) c.lineTo(x, y(x)); c.lineTo(w, h); c.fill();
  }
  haze(h * 0.9, h);
}

/* Moln av fyrkanter */
function blockClouds({ c, w, h, wrap, light, under }) {
  const s = 12; for (let i = 0; i < 10; i++) {
    const x = Math.round((i + R() * 0.6) / 10 * w / s) * s, y = Math.round(h * (0.14 + R() * 0.32) / s) * s, n = 5 + Math.floor(R() * 5), tops = Array.from({ length: n }, (_, j) => 1 + Math.round(Math.sin((j + 0.5) / n * P) * (1.4 + R() * 1.6)));
    wrap(x, n * s, X => { c.fillStyle = light; tops.forEach((q, j) => c.fillRect(X + (j - n / 2) * s, y - q * s, s + 0.5, q * s + 0.5)); c.fillStyle = under; c.fillRect(X - n / 2 * s, y, n * s, s * 0.8); });
  }
}
/* En rykande vulkan, blockberg, en stad av tv-apparater och långhalsar i silhuett */
function paintGame({ c, w, h, t, wrap, haze, soft }) {
  const night = t.stars > 0.9, hex = s => (s[0] === '#' ? s : '#' + s.match(/\d+/g).map(v => (+v).toString(16).padStart(2, '0')).join('')), tone = (col, far) => blend(night ? hex(blend(col, '#2a1f66', 0.5)) : t.lava ? hex(blend(col, '#8a3a4a', 0.3)) : col, t.sky[3], far), s = 8;
  if (t.neon) { const X = w * 0.6, Y = h * 0.72, r = 92; for (let y = -r; y < r * 0.7; y += 4) { if (y > 0 && (y / 4) % 5 < 1 + y / 26) continue; const q = Math.sqrt(r * r - y * y); c.fillStyle = blend('#ffd84f', '#ff3f9a', (y + r) / (r * 1.8)); c.fillRect(X - q, Y + y, q * 2, 4); } soft(X, Y, 210, '255,110,190', 0.35); }
  // Vulkanen
  const vx = w * 0.27, base = h, H = h * 0.46; for (let i = 0; i < 14; i++) soft(vx + 18 + i * 11 + (R() - 0.5) * 16, base - H - 12 - i * 9, 20 + i * 4.4, t.storm ? '84,98,108' : t.lava ? '96,54,70' : night ? '92,72,140' : '196,200,212', 0.6, 0.35);
  soft(vx, base - H, 88, '255,140,60', 0.65); for (let y = 0; y < H; y += s) { const k = 1 - y / H, q = Math.round((24 + 210 * k ** 1.7) / s) * s; c.fillStyle = tone('#7a5a66', 0.25 + k * 0.2); c.fillRect(vx - q, base - y - s, q * 2, s + 0.5); c.fillStyle = tone('#5a404e', 0.25 + k * 0.2); c.fillRect(vx + q * 0.35, base - y - s, q * 0.65, s + 0.5); }
  for (const [d, long, k] of [[-10, 0.75, 0.25], [4, 1, -0.06], [14, 0.5, 0.42]]) for (let y = 0; y < H * long; y += s) { c.fillStyle = y % 24 ? '#ff7a2a' : '#ffd24a'; c.fillRect(Math.round((vx + d + k * y + Math.sin(y / 17) * 5) / s) * s, base - H + y, s * (y > H * 0.4 ? 1.6 : 1), s + 0.5); } haze(h * 0.62, h, 0.7);
  if (t.storm) for (const X of [w * 0.08, w * 0.72]) { c.fillStyle = '#5a6f7c'; for (let y = 0; y < h * 0.66; y += 5) { const k = y / (h * 0.66), q = 6 + 62 * (1 - k) ** 1.9, x = X + Math.sin(y / 26) * 9 * k; c.globalAlpha = 0.72; c.fillRect(x - q, h * 0.32 + y, q * 2, (y / 5) % 3 ? 5 : 3); } c.globalAlpha = 1; }
  // Blockberg i två lager
  for (const [n, top, far, a, b] of [[11, 0.3, 0.55, t.ridge[0], t.ridge[1]], [9, 0.2, 0.26, t.ridge[0], t.ridge[1]]]) { for (let i = 0; i < n; i++) { const X = Math.round((i + R() * 0.6) / n * w / s) * s, T = h * top * (0.6 + R() * 0.5), W = 70 + R() * 60; wrap(X, W * 1.3, x => { for (let y = 0; y < T; y += s * 2) { const q = Math.round(W * (1 - (y / T) ** 1.4) / s) * s + s; c.fillStyle = blend(a, t.sky[3], far); c.fillRect(x - q, h - y - s * 2, q * 2, s * 2 + 0.5); c.fillStyle = blend(b, t.sky[3], far); c.fillRect(x + q * 0.3, h - y - s * 2, q * 0.7, s * 2 + 0.5); } }); } haze(h * (1 - top * 0.8), h, 0.7); }
  // Tv-stapeln vid horisonten, med tända rutor
  const set = (x, y, W, H, body, glass) => { c.fillStyle = tone(body, 0.12); c.beginPath(); c.roundRect(x - W / 2, y - H, W, H, 5); c.fill(); c.fillStyle = tone('#2a2d42', 0.15); c.fillRect(x - W * 0.42, y - H * 0.88, W * 0.66, H * 0.72); c.fillStyle = glass; c.fillRect(x - W * 0.37, y - H * 0.8, W * 0.56, H * 0.56); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x - W * 0.33, y - H * 0.74, W * 0.14, H * 0.1); c.fillStyle = tone('#ffd24a', 0.1); c.fillRect(x + W * 0.32, y - H * 0.8, W * 0.09, W * 0.09); c.fillRect(x + W * 0.32, y - H * 0.55, W * 0.09, W * 0.09); };
  const X = w * 0.57, B = h * 0.97; for (const q of [[-66, 0, 74, 56, '#f0413c', '#7ae0ff'], [12, 0, 72, 60, '#2f7df0', '#ffe27a'], [86, 0, 66, 50, '#35b558', '#ff9ac8'], [-28, 58, 68, 52, '#ffcb2e', '#b8ff9a'], [50, 60, 72, 54, '#8a5cf0', '#ffb45a'], [10, 113, 62, 48, '#ff8a2e', '#7ae0ff']]) set(X + q[0], B - q[1], ...q.slice(2)); c.strokeStyle = tone('#c9d2e0', 0.1); c.lineWidth = 3; for (const a of [-1, 1]) { c.beginPath(); c.moveTo(X + 10, B - 161); c.lineTo(X + 10 + a * 20, B - 190); c.stroke(); } haze(h * 0.84, h, 0.6);
  // Långhalsar
  for (const [x, k, d, far] of [[0.4, 1, 1, 0.3], [0.435, 0.72, 1, 0.34], [0.83, 0.95, -1, 0.3], [0.96, 0.7, -1, 0.36]]) { const Q = x * w, y = h * 0.965; c.strokeStyle = c.fillStyle = tone('#2f7f86', far); c.lineCap = c.lineJoin = 'round'; const L = (list, lw) => { c.lineWidth = lw * k; c.beginPath(); list.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](Q + a * d * k, y - b * k)); c.stroke(); }; c.beginPath(); c.ellipse(Q, y - 40 * k, 30 * k, 17 * k, 0, 0, 7); c.fill(); L([[-17, 30], [-17, 0]], 10); L([[16, 30], [16, 0]], 10); L([[22, 46], [36, 72], [42, 104]], 10); L([[42, 106], [54, 104]], 10); L([[-26, 42], [-48, 26], [-66, 22]], 6); }
  for (const [at, amp, far, col] of [[0.94, 14, 0.38, '#7fce66'], [0.985, 10, 0.12, '#5cb548']]) { c.fillStyle = tone(col, far); for (let x = 0; x < w; x += s) { const y = Math.round((h * at - amp * Math.sin(x / w * P * 8 + at * 40) - amp * 0.5 * Math.sin(x / w * P * 18)) / s) * s; c.fillRect(x, y, s + 0.5, h - y); if (R() < 0.13) { c.fillStyle = tone('#8f6440', far); c.fillRect(x, y - s, s, s); c.fillStyle = tone(['#3f8f3a', '#f08ab4', '#e8962e'][Math.floor(R() * 3)], far); c.fillRect(x - s, y - s * 3, s * 3, s * 2); c.fillRect(x, y - s * 4, s, s); c.fillStyle = tone(col, far); } } }
  haze(h * 0.9, h);
}

/* En engelsk stad: hedar, skorstenar, en gasklocka, ett pariserhjul, strålkastare och rader av hus med tända fönster */
function paintTown({ c, w, h, t, wrap, haze, soft }) {
  const night = t.stars > 0.9, tone = (col, far) => blend(night ? '#' + rgb(col).map((v, i) => Math.round(mix(v, [42, 32, 96][i], 0.6)).toString(16).padStart(2, '0')).join('') : '#' + rgb(col).map((v, i) => Math.round(mix(v, [34, 40, 78][i], 0.55)).toString(16).padStart(2, '0')).join(''), t.sky[3], far * 0.8), lamp = '#ffd27a';
  if (t.beams) for (const [x, a, col] of [[0.18, -0.35, '255,200,90'], [0.24, 0.1, '255,110,160'], [0.42, 0.3, '120,230,255'], [0.5, -0.2, '255,200,90'], [0.56, 0.12, '190,150,255'], [0.76, -0.12, '120,230,255'], [0.82, 0.34, '255,110,160']]) { const X = x * w, len = h * 0.95, q = c.createLinearGradient(X, h, X + Math.sin(a) * len, h - Math.cos(a) * len); q.addColorStop(0, `rgba(${col},.5)`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; wrap(X, len, d => { c.save(); c.translate(d - X, 0); c.beginPath(); c.moveTo(X - 5, h); c.lineTo(X + Math.sin(a - 0.07) * len, h - Math.cos(a - 0.07) * len); c.lineTo(X + Math.sin(a + 0.07) * len, h - Math.cos(a + 0.07) * len); c.lineTo(X + 5, h); c.fill(); c.restore(); }); }
  // Hedarna
  for (const [at, amp, far, k] of [[0.74, 34, 0.62, 0], [0.82, 24, 0.42, 1]]) { c.fillStyle = blend(t.ridge[k], t.sky[3], far); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * at - amp * Math.sin(x / w * P * 4 + k * 2) - amp * 0.4 * Math.sin(x / w * P * 10 + k)); c.lineTo(w, h); c.fill(); haze(h * at, h * 1.05, 0.55); }
  const windows = (x, y, W, H, n, m, chance) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if (R() < chance) { c.fillStyle = lamp; c.fillRect(x + (i + 0.28) * W / n, y + (j + 0.25) * H / m, W / n * 0.44, H / m * 0.5); } };
  // Fabriker, höghus och skorstenar
  for (let i = 0; i < 16; i++) { const x = (i + R() * 0.6) / 16 * w, kind = i % 4, far = 0.36, base = h * 0.95; if (kind === 0) { const H = 90 + R() * 50, W = 9; wrap(x, 40, X => { c.fillStyle = tone('#a0584a', far); c.beginPath(); c.moveTo(X - W, base); c.lineTo(X - W * 0.6, base - H); c.lineTo(X + W * 0.6, base - H); c.lineTo(X + W, base); c.fill(); c.fillStyle = tone('#f0dcc0', far); c.fillRect(X - W * 0.68, base - H, W * 1.36, 6); }); for (let j = 0; j < 7; j++) soft(x + 6 + j * 9, base - H - 8 - j * 6, 9 + j * 2.6, night ? '92,74,132' : t.rain ? '92,108,120' : '120,104,132', 0.42, 0.3); }
    else { const W = kind === 1 ? 74 : 40, H = kind === 1 ? 34 + R() * 12 : 60 + R() * 34; wrap(x, W, X => { c.fillStyle = tone(kind === 1 ? '#9c5a4a' : kind === 2 ? '#b8b2a8' : '#8a8ea2', far); c.fillRect(X, base - H, W, H); c.fillStyle = tone('#5a5870', far); c.globalAlpha = 0.35; c.fillRect(X + W * 0.72, base - H, W * 0.28, H); c.globalAlpha = 1; if (kind === 1) for (let j = 0; j < 3; j++) { c.fillStyle = tone('#6a6478', far); c.beginPath(); c.moveTo(X + j * W / 3, base - H); c.lineTo(X + j * W / 3, base - H - 13); c.lineTo(X + (j + 1) * W / 3, base - H); c.fill(); } }); windows(x, base - H + 4, W, H - 6, kind === 1 ? 6 : 4, kind === 1 ? 2 : 6, 0.55); } }
  // Pariserhjulet och gasklockan
  { const X = w * 0.6, r = 62, Y = h * 0.95 - r - 16; c.strokeStyle = tone('#f6ead2', 0.12); c.lineWidth = 4; c.beginPath(); c.arc(X, Y, r, 0, 7); c.stroke(); c.lineWidth = 1.8; c.beginPath(); c.arc(X, Y, r * 0.7, 0, 7); c.stroke(); for (let i = 0; i < 14; i++) { const a = i / 14 * P * 2; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); c.stroke(); c.fillStyle = ['#ff6f9c', '#ffd24a', '#7fe0ee'][i % 3]; c.beginPath(); c.arc(X + Math.cos(a) * r, Y + Math.sin(a) * r, 5.5, 0, 7); c.fill(); } c.lineWidth = 5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(X, Y); c.lineTo(X + s * 34, h * 0.96); c.stroke(); } }
  { const X = w * 0.31, W = 104, H = 74, Y = h * 0.95; c.strokeStyle = tone('#4f7f8a', 0.22); c.lineWidth = 3; for (let i = 0; i <= 8; i++) { const x = X + W * (0.5 - 0.5 * Math.cos(i / 8 * P)); c.beginPath(); c.moveTo(x, Y); c.lineTo(x, Y - H); c.stroke(); } for (const k of [0, 0.5, 1]) { c.beginPath(); c.ellipse(X + W / 2, Y - H * k, W / 2, 7, 0, 0, 7); c.stroke(); } c.fillStyle = tone('#6fa0a8', 0.3); c.fillRect(X + 3, Y - H * 0.55, W - 6, H * 0.55); }
  // Strålkastarna vid fotbollsplanen
  for (const x of [0.86, 0.94]) { const X = x * w, Y = h * 0.95; c.strokeStyle = tone('#6a7088', 0.2); c.lineWidth = 4; c.beginPath(); c.moveTo(X, Y); c.lineTo(X, Y - 112); c.stroke(); c.fillStyle = tone('#4a4f68', 0.15); c.fillRect(X - 18, Y - 130, 36, 22); for (let i = 0; i < 8; i++) { c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(X - 13 + (i % 4) * 8.6, Y - 124 + Math.floor(i / 4) * 10, 3.2, 0, 7); c.fill(); } soft(X, Y - 119, 40, '255,250,210', night || t.rain ? 0.55 : 0.25); }
  haze(h * 0.84, h, 0.55);
  // Radhusen närmast, tak vid tak
  for (const [at, H, far, W] of [[0.965, 26, 0.26, 24], [1.005, 34, 0.08, 32]]) for (let i = 0; i * W < w; i++) { const x = i * W, y = h * at - 7 * Math.sin(x / w * P * 6), wall = tone(['#b0604c', '#a55443', '#bb6e56', '#c9a98c'][Math.floor(R() * 4)], far); c.fillStyle = wall; c.fillRect(x, y - H, W + 0.5, H + 40); c.fillStyle = tone('#525a72', far); c.beginPath(); c.moveTo(x - 1, y - H); c.lineTo(x + 3, y - H - W * 0.34); c.lineTo(x + W - 2, y - H - W * 0.34); c.lineTo(x + W + 1, y - H); c.fill(); c.fillStyle = tone('#8f4a3a', far); c.fillRect(x + W * 0.68, y - H - W * 0.56, W * 0.2, W * 0.36); windows(x + 2, y - H + 2, W - 4, H - 4, 2, 2, 0.62); }
  haze(h * 0.93, h, 0.8);
}

/* Skateboardvärldens horisont: havet med segelbåtar och öar, och strandstaden med palmer, hotell och bergochdalbana */
function paintSeafront({ c, w, h, t, wrap, haze, soft }) {
  const night = t.stars > 0.5, tone = (col, far) => blend(night ? blend2(col, t.neon ? '#4a1a80' : '#14305c', 0.6) : t.low ? blend2(col, '#b8508c', 0.3) : col, t.sky[3], far), sea = h * 0.875, lamps = ['#ffe39a', '#ff9cc8', '#8cf0f4'];
  // Öarna längst bort
  for (const [x, W, H, k] of [[0.08, 190, 34, 0], [0.3, 250, 52, 1], [0.62, 160, 30, 0], [0.86, 270, 46, 1]]) wrap(x * w, W, X => { c.fillStyle = blend(t.ridge[k], t.sky[3], 0.45); c.beginPath(); c.moveTo(X - W, sea + 4); c.bezierCurveTo(X - W * 0.6, sea - H * 0.5, X - W * 0.35, sea - H * 1.25, X, sea - H); c.bezierCurveTo(X + W * 0.3, sea - H * 0.75, X + W * 0.5, sea - H * 0.2, X + W, sea + 4); c.fill(); });
  // Havet, ljusast vid horisonten, med glitter
  { const q = c.createLinearGradient(0, sea, 0, h); q.addColorStop(0, tone('#4fd0d8', 0.3)); q.addColorStop(1, tone('#1fa8bc', 0.1)); c.fillStyle = q; c.fillRect(0, sea, w, h - sea); }
  for (let i = 0; i < 260; i++) { const y = sea + 3 + (h - sea) * R() ** 1.3, k = (y - sea) / (h - sea), W = 5 + 26 * k * R(), x = R() * w; c.fillStyle = `rgba(255,255,255,${0.2 + 0.35 * R()})`; wrap(x, W, X => c.fillRect(X, y, W, 1.4 + 1.6 * k)); }
  // Segelbåtar
  for (const [x, s, k] of [[0.06, 1, '#ff6a4d'], [0.2, 0.7, '#ffffff'], [0.47, 1.15, '#ffc62e'], [0.7, 0.75, '#ff8fb8'], [0.93, 0.9, '#ffffff']]) wrap(x * w, 40, X => { const Y = sea + 6 + 9 * s; c.fillStyle = tone('#ffffff', 0.05); c.beginPath(); c.moveTo(X - 13 * s, Y); c.lineTo(X + 15 * s, Y); c.lineTo(X + 10 * s, Y + 6 * s); c.lineTo(X - 9 * s, Y + 6 * s); c.fill(); c.fillStyle = tone(k, 0.08); c.beginPath(); c.moveTo(X, Y - 2); c.lineTo(X, Y - 36 * s); c.quadraticCurveTo(X + 17 * s, Y - 14 * s, X + 15 * s, Y - 2); c.fill(); c.beginPath(); c.moveTo(X - 2, Y - 2); c.lineTo(X - 2, Y - 28 * s); c.lineTo(X - 12 * s, Y - 2); c.fill(); });
  const windows = (x, y, W, H, n, m) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if (!night || R() < 0.62) { c.fillStyle = night ? lamps[Math.floor(R() * (t.neon ? 3 : 1.3))] : tone('#5fb8d0', 0.25); c.fillRect(x + (i + 0.26) * W / n, y + (j + 0.25) * H / m, W / n * 0.48, H / m * 0.5); } };
  // Staden ligger på två uddar, så att havet syns emellan
  const palm = (X, Y, H, far) => { c.strokeStyle = tone('#8a6244', far); c.lineWidth = H * 0.05; c.lineCap = 'round'; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + H * 0.02, Y - H * 0.6, X + H * 0.1, Y - H); c.stroke(); c.strokeStyle = tone('#2f9a56', far); c.lineWidth = H * 0.055; for (let i = 0; i < 7; i++) { const a = -P * 1.12 + i / 6 * P * 1.24, L = H * 0.4; c.beginPath(); c.moveTo(X + H * 0.1, Y - H); c.quadraticCurveTo(X + H * 0.1 + Math.cos(a) * L * 0.7, Y - H + Math.sin(a) * L * 0.6 - H * 0.05, X + H * 0.1 + Math.cos(a) * L, Y - H + Math.sin(a) * L * 0.5 + H * 0.12); c.stroke(); } };
  for (const [from, to] of [[0.1, 0.42], [0.55, 0.9]]) {
    const x0 = from * w, W = (to - from) * w, base = h * 0.945; c.fillStyle = tone('#f0d09a', 0.2); c.beginPath(); c.moveTo(x0 - 60, h); c.quadraticCurveTo(x0 + 10, base - 10, x0 + 70, base - 8); c.lineTo(x0 + W - 70, base - 8); c.quadraticCurveTo(x0 + W - 10, base - 10, x0 + W + 60, h); c.fill();
    for (let i = 0; i < 13; i++) { const H = 34 + 74 * Math.sin((i + 0.6) / 13 * P) * (0.5 + 0.5 * R()), B = W * 0.052, x = x0 + 60 + i / 13 * (W - 130), col = ['#ff9f86', '#fff0d2', '#7fd8d0', '#ffd66e', '#c8a8f4', '#ffb4cc'][Math.floor(R() * 6)]; c.fillStyle = tone(col, 0.32); c.beginPath(); c.roundRect(x, base - H - 6, B, H + 8, i % 3 ? 4 : [B / 2, B / 2, 0, 0]); c.fill(); c.fillStyle = tone('#5a4a80', 0.35); c.globalAlpha = 0.22; c.fillRect(x + B * 0.74, base - H + 12, B * 0.26, H - 14); c.globalAlpha = 1; windows(x + 3, base - H + 10, B - 8, H - 18, 3, Math.max(2, Math.round(H / 13))); }
    for (let i = 0; i < 9; i++) palm(x0 + 30 + i / 8 * (W - 60) + R() * 14, base + 4, 30 + R() * 20, 0.16);
  }
  // Bergochdalbanan och pariserhjulet på piren
  { const Y = h * 0.945, X0 = w * 0.36, rail = i => Y - 34 - 40 * Math.abs(Math.sin(i * 0.52)) * (1 - i / 26); c.strokeStyle = tone('#ffffff', 0.12); c.lineWidth = 1.8; for (let i = 0; i <= 20; i++) { c.beginPath(); c.moveTo(X0 + i * 9, Y); c.lineTo(X0 + i * 9, rail(i)); c.stroke(); } c.strokeStyle = tone('#ff6a4d', 0.05); c.lineWidth = 5; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(X0 + i * 4.5, rail(i / 2)); c.stroke(); c.fillStyle = tone('#c98f5a', 0.15); c.fillRect(X0 - 12, Y, 330, 8); for (let i = 0; i < 17; i++) c.fillRect(X0 - 8 + i * 20, Y, 4, h); }
  { const X = w * 0.36 + 258, r = 46, Y = h * 0.945 - r - 8; c.strokeStyle = tone('#ffffff', 0.05); c.lineWidth = 4; c.beginPath(); c.arc(X, Y, r, 0, 7); c.stroke(); c.lineWidth = 1.6; for (let i = 0; i < 12; i++) { const a = i / 12 * P * 2; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); c.stroke(); c.fillStyle = night ? lamps[i % 3] : ['#ff6a4d', '#ffc62e', '#1fb8bd', '#7a56e8'][i % 4]; c.beginPath(); c.arc(X + Math.cos(a) * r, Y + Math.sin(a) * r, 5, 0, 7); c.fill(); } c.lineWidth = 5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(X, Y); c.lineTo(X + s * 26, h * 0.945); c.stroke(); } if (night) soft(X, Y, 90, t.neon ? '255,110,200' : '255,226,150', 0.3); }
  haze(h * 0.93, h, 0.85);
}
const blend2 = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(mix(v, rgb(b)[i], t)).toString(16).padStart(2, '0')).join('');

/* Halloweenvärldens horisont: ett slott på en klippa, sneda kors på kullarna, döda träd i lager och ögon som lyser inne i skogen */
function paintHaunted({ c, w, h, t, wrap, haze, soft }) {
  const lamp = '#ffb13a', ridge = (k, far) => blend(t.ridge[k], t.sky[3], far), line = (at, amp, k) => x => h * at - amp * Math.sin(x / w * P * 4 + k) - amp * 0.45 * Math.sin(x / w * P * 14 + k * 3) - amp * 0.2 * Math.sin(x / w * P * 34 + k);
  const fill = (fn, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 6) c.lineTo(x, fn(x)); c.lineTo(w, h); c.fill(); };
  // Spetsiga klippor, som trasiga tänder
  const JAG = [[[-0.9, 0.3], [-0.72, 0.62], [-0.52, 0.4], [-0.3, 0.56], [-0.06, 1], [0.1, 0.66], [0.3, 0.8], [0.46, 0.42], [0.8, 0.5], [0.96, 0.2]], [[-1, 0.22], [-0.66, 0.36], [-0.5, 0.74], [-0.32, 0.5], [0.12, 0.92], [0.2, 0.6], [0.52, 0.66], [0.66, 0.34], [1, 0.26]]];
  for (const [n, H, far] of [[11, 0.36, 0.62], [9, 0.26, 0.42]]) { c.fillStyle = ridge(0, far); for (let i = 0; i < n; i++) { const x = (i + R() * 0.7) / n * w, T = h * H * (0.6 + R() * 0.5), W = w * 0.07; wrap(x, W * 1.5, X => { c.beginPath(); c.moveTo(X - W * 1.4, h); for (const [q, y] of JAG[i % 2]) c.lineTo(X + W * q, h - T * y); c.lineTo(X + W * 1.4, h); c.fill(); }); } haze(h * (1 - H), h, 0.6); }
  // Slottet på sin klippa, med tända fönster
  { const X = w * 0.57, B = h * 0.72, k = ridge(1, 0.1); c.fillStyle = k; c.beginPath(); c.moveTo(X - 210, h); c.lineTo(X - 120, B + 44); c.lineTo(X - 92, B + 4); c.lineTo(X + 96, B); c.lineTo(X + 116, B + 34); c.lineTo(X + 230, h); c.fill();
    for (const [x, W, H, tilt] of [[-74, 15, 74, -0.04], [-40, 24, 52, 0], [-8, 17, 118, 0.03], [30, 26, 60, 0], [62, 14, 92, 0.05], [84, 9, 58, 0.02]]) { c.save(); c.translate(X + x, B + 8); c.rotate(tilt); c.fillStyle = k; c.fillRect(-W, -H, W * 2, H); c.beginPath(); c.moveTo(-W * 1.3, -H); c.lineTo(0, -H - W * 3.2); c.lineTo(W * 1.3, -H); c.fill(); c.fillStyle = lamp; for (let i = 0; i < 4; i++) if (R() < 0.6) { c.beginPath(); c.roundRect(-3 + (i % 2 ? 5 : -5), -H + 10 + i * 13, 5, 9, 2.5); c.fill(); } c.restore(); } soft(X - 8, B - 96, 60, '255,170,70', 0.25); }
  haze(h * 0.7, h, 0.5);
  // En rad kors och gravstenar på kullen
  const hill = line(0.9, 17, 1); fill(hill, ridge(1, 0.34)); for (let i = 0; i < 34; i++) { const x = (i + R() * 0.6) / 34 * w, H = 12 + R() * 13, y = hill(x) + 3; c.save(); c.translate(x, y); c.rotate((R() - 0.5) * 0.4); if (i % 3) { c.fillRect(-1.7, -H, 3.4, H); c.fillRect(-H * 0.3, -H * 0.76, H * 0.6, 3.4); } else { c.beginPath(); c.roundRect(-H * 0.3, -H * 0.72, H * 0.6, H, [H * 0.3, H * 0.3, 0, 0]); c.fill(); } c.restore(); }
  // Döda träd i två lager
  const branch = (x, y, a, l, k) => { const X = x + Math.sin(a) * l, Y = y - Math.cos(a) * l; c.lineWidth = Math.max(0.8, k); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + X) / 2 + l * 0.12, (y + Y) / 2, X, Y); c.stroke(); if (k > 1.1) for (const d of [-0.55, 0.2, 0.62]) if (R() < 0.86) branch(x + (X - x) * (0.6 + R() * 0.4), y + (Y - y) * (0.6 + R() * 0.4), a + d + (R() - 0.5) * 0.4, l * (0.52 + R() * 0.16), k * 0.56); };
  c.lineCap = 'round'; for (const [at, amp, far, n, H] of [[0.95, 11, 0.22, 26, 42], [1, 8, 0.03, 19, 62]]) { const y = line(at, amp, at * 9); c.strokeStyle = ridge(1, far); for (let i = 0; i < n; i++) { const x = (i + 0.2 + R() * 0.6) / n * w; if (x < 70 || x > w - 70) continue; branch(x, y(x) + 6, (R() - 0.5) * 0.3, H * (0.7 + R() * 0.5), H * 0.12); } fill(y, ridge(1, far)); haze(h * (at - 0.06), h, 0.45); }
  // Ögonpar mellan stammarna
  for (let i = 0; i < 9; i++) { const x = (i + 0.3 + R() * 0.5) / 9 * w, y = h * (0.945 + R() * 0.03), s = 1.7 + R(); c.fillStyle = i % 3 ? '#ffd23a' : '#ff4a2a'; for (const d of [-1, 1]) { c.save(); c.translate(x + d * s * 2.3, y); c.rotate(d * 0.4); c.beginPath(); c.ellipse(0, 0, s * 1.5, s * 0.7, 0, 0, 7); c.fill(); c.restore(); } }
}
