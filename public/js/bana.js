/* Banan och markens ytstruktur, målade på bilder som upprepas. Filernas gränser är alltid tydliga streck. */
const R = Math.random, P = Math.PI;
const scale = w => { const unit = w / 7.6; return { unit, X: x => (x + 3.8) * unit }; };
/* Ritar även över kanten uppåt och nedåt, så att skarven inte syns */
const wrapY = (h, y, r, fn) => { for (const d of [-h, 0, h]) if (y + d + r > 0 && y + d - r < h) fn(y + d); };
const patch = (c, h, x, y, r, color, squash = 1) => wrapY(h, y, r, Y => { c.save(); c.translate(x, Y); c.scale(1, squash); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore(); });
/* Rundade streck mellan filerna: en mörk kant och en ljus mitt */
function dividers(c, h, X, back, front, wide = 13) { for (const x of [-1.2, 1.2]) for (const y of [h * 0.1, h * 0.6]) for (const [k, col] of [[wide, back], [wide - 7, front]]) { c.fillStyle = col; c.beginPath(); c.roundRect(X(x) - k, y - (k - wide), k * 2, h * 0.3 + (k - wide) * 2, k); c.fill(); } }
/* Kanterna mjuknar ut mot marken bredvid */
const edges = (c, w, h, color, wide) => { for (const s of [0, 1]) { const g = c.createLinearGradient(s ? w : 0, 0, s ? w - wide : wide, 0); g.addColorStop(0, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(s ? w - wide : 0, 0, wide, h); } };

/* Vinter: en pistad bana med manchesterspår och skidspår i varje fil */
export function paintPiste(c, w, h, laneX) {
  const { X, unit } = scale(w); c.fillStyle = '#d3e5f4'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 34; i++) patch(c, h, R() * w, R() * h, 60 + R() * 130, i % 2 ? 'rgba(255,255,255,0.5)' : 'rgba(150,190,222,0.28)', 1.5);
  for (let x = 0; x < w; x += 11) { c.fillStyle = 'rgba(255,255,255,.34)'; c.fillRect(x, 0, 5, h); c.fillStyle = 'rgba(120,165,205,.16)'; c.fillRect(x + 6, 0, 3, h); }
  for (const l of laneX) for (const d of [-0.3, 0.3]) { const x = X(l + d), g = c.createLinearGradient(x - 11, 0, x + 11, 0); g.addColorStop(0, 'rgba(96,148,194,.75)'); g.addColorStop(0.55, 'rgba(138,184,220,.6)'); g.addColorStop(1, 'rgba(255,255,255,.95)'); c.fillStyle = g; c.beginPath(); c.fillRect(x - 11, 0, 22, h); }
  for (let i = 0; i < 60; i++) patch(c, h, R() * w, R() * h, 5 + R() * 15, 'rgba(255,255,255,0.85)', 0.8);
  for (let i = 0; i < 240; i++) { c.fillStyle = R() < 0.6 ? 'rgba(255,255,255,.95)' : 'rgba(110,160,205,.35)'; c.beginPath(); c.arc(R() * w, R() * h, 0.8 + R() * 1.6, 0, 7); c.fill(); }
  dividers(c, h, X, 'rgba(255,255,255,.9)', '#2f76b0'); edges(c, w, h, 'rgba(244,250,255,0.95)', unit * 0.35);
}

/* Djungel: ojämna stenplattor med mossa i fogarna */
export function paintStones(c, w, h, laneX) {
  const { X, unit } = scale(w); c.fillStyle = '#6d7f45'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) patch(c, h, R() * w, R() * h, 40 + R() * 70, i % 2 ? 'rgba(98,130,58,0.6)' : 'rgba(70,86,48,0.5)');
  laneX.forEach((l, lane) => {
    const left = X(l - 1.08), wide = 2.16 * unit, rows = 5, H = h / rows;
    for (let j = 0; j < rows; j++) { const split = (j + lane) % 2 ? 0.36 + R() * 0.08 : 0.58 + R() * 0.08; for (const [a, b] of [[0, split], [split, 1]]) {
      const x = left + a * wide + 5, W = (b - a) * wide - 10, y = j * H + ((lane * 0.35) % 1) * H + 5, T = H - 10, col = [[205, 189, 146], [194, 176, 132], [214, 200, 160], [186, 170, 130]][Math.floor(R() * 4)], wob = Array.from({ length: 8 }, () => (R() - 0.5) * 9), cracks = R() < 0.3, sx = x + W * (0.25 + R() * 0.5);
      wrapY(h, y + T / 2, T, Y => { const t = Y - T / 2, shape = (o, dy) => { const r = 20, q = wob; c.beginPath(); c.moveTo(x + r + o, t + o + dy + q[0]); c.lineTo(x + W - r - o, t + o + dy + q[1]); c.quadraticCurveTo(x + W - o, t + o + dy, x + W - o + q[2], t + r + o + dy); c.lineTo(x + W - o + q[3], t + T - r - o + dy); c.quadraticCurveTo(x + W - o, t + T - o + dy, x + W - r - o, t + T - o + dy + q[4]); c.lineTo(x + r + o, t + T - o + dy + q[5]); c.quadraticCurveTo(x + o, t + T - o + dy, x + o + q[6], t + T - r - o + dy); c.lineTo(x + o + q[7], t + r + o + dy); c.quadraticCurveTo(x + o, t + o + dy, x + r + o, t + o + dy + q[0]); c.closePath(); };
        c.fillStyle = 'rgba(52,58,32,.75)'; shape(-2, 4); c.fill(); c.fillStyle = `rgb(${col.map(v => v * 0.8).join()})`; shape(0, 0); c.fill(); c.fillStyle = `rgb(${col.map(v => Math.min(255, v * 1.12)).join()})`; shape(3, -2); c.fill();
        const g = c.createLinearGradient(0, t, 0, t + T); g.addColorStop(0, `rgb(${col.map(v => Math.min(255, v * 1.03)).join()})`); g.addColorStop(1, `rgb(${col.map(v => v * 0.93).join()})`); c.fillStyle = g; shape(8, 1); c.fill();
        if (cracks) { c.strokeStyle = 'rgba(95,82,52,.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(sx, t + 8); c.lineTo(sx + 14, t + T * 0.3); c.lineTo(sx - 4, t + T * 0.55); c.stroke(); } });
    } }
  });
  for (let i = 0; i < 90; i++) patch(c, h, R() * w, R() * h, 8 + R() * 22, i % 3 ? 'rgba(255,246,212,0.35)' : 'rgba(110,146,60,0.55)');
  for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h; wrapY(h, y, 12, Y => { for (let j = 0; j < 5; j++) { c.fillStyle = ['#7fb04a', '#96c65a'][j % 2]; c.beginPath(); c.ellipse(x + (j - 2) * 4, Y, 2.6, 9, (j - 2) * 0.35, 0, 7); c.fill(); } }); }
  for (const x of [-1.2, 1.2]) { c.fillStyle = '#5b7f36'; c.fillRect(X(x) - 15, 0, 30, h); for (let i = 0; i < 40; i++) patch(c, h, X(x) + (R() - 0.5) * 30, R() * h, 6 + R() * 8, i % 2 ? 'rgba(140,184,80,0.9)' : 'rgba(64,98,42,0.8)'); }
  dividers(c, h, X, '#6b5a24', '#ffdf78', 12); edges(c, w, h, 'rgba(150,140,82,0.95)', unit * 0.3);
}

/* Godis: rutiga kex med glasyr mellan filerna och strössel */
export function paintBiscuit(c, w, h, laneX) {
  const { X, unit } = scale(w); c.fillStyle = '#fff3f7'; c.fillRect(0, 0, w, h);
  laneX.forEach((l, lane) => {
    const left = X(l - 1.07), wide = 2.14 * unit, rows = 3, H = h / rows, base = ['#f0bd77', '#eab36b', '#f3c583'];
    for (let j = 0; j < rows; j++) wrapY(h, j * H + (lane % 2) * H / 2 + H / 2, H, Y => {
      const t = Y - H / 2 + 6, T = H - 12; c.fillStyle = '#c98d4b'; c.beginPath(); c.roundRect(left, t + 5, wide, T, 26); c.fill(); c.fillStyle = '#ffdca4'; c.beginPath(); c.roundRect(left, t - 1, wide, T, 26); c.fill(); c.fillStyle = base[(j + lane) % 3]; c.beginPath(); c.roundRect(left + 5, t + 4, wide - 10, T - 8, 22); c.fill();
      // Våfflans rutor: en mörk kant uppe till vänster och en ljus nere till höger
      const n = 4, m = 5, sx = (wide - 44) / n, sy = (T - 44) / m; for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) { const x = left + 22 + a * sx + 5, y = t + 22 + b * sy + 5; c.fillStyle = 'rgba(166,104,42,.42)'; c.beginPath(); c.roundRect(x, y, sx - 10, sy - 10, 8); c.fill(); c.fillStyle = '#e2a95e'; c.beginPath(); c.roundRect(x + 4, y + 5, sx - 15, sy - 16, 6); c.fill(); }
    });
  });
  for (const x of [-1.2, 1.2]) { c.fillStyle = '#fff6fa'; c.beginPath(); c.moveTo(X(x) - 16, 0); for (let y = 0; y <= h; y += 8) c.lineTo(X(x) - 19 - 7 * Math.sin(y / h * P * 16), y); for (let y = h; y >= 0; y -= 8) c.lineTo(X(x) + 19 + 7 * Math.sin(y / h * P * 14 + 1), y); c.fill(); }
  const jimmies = ['#ff5d8f', '#4cc9e8', '#ffd23f', '#8b6cf0', '#5fd38d']; for (let i = 0; i < 46; i++) { const x = R() * w, y = R() * h, a = R() * 3; wrapY(h, y, 14, Y => { c.save(); c.translate(x, Y); c.rotate(a); c.fillStyle = 'rgba(120,60,30,.3)'; c.beginPath(); c.roundRect(-9, -2, 20, 8, 4); c.fill(); c.fillStyle = jimmies[i % 5]; c.beginPath(); c.roundRect(-10, -4, 20, 8, 4); c.fill(); c.restore(); }); }
  dividers(c, h, X, '#ffffff', '#e5327c'); edges(c, w, h, 'rgba(255,240,247,0.98)', unit * 0.3);
}

/* TV-spel: stenblock i stora pixlar, med lysande knappar här och där */
export function paintPixels(c, w, h, laneX) {
  const { X, unit } = scale(w), s = w / 128, put = (k, x, y, a = 1, b = 1) => { c.fillStyle = k; c.fillRect(Math.round(x * s), Math.round(((y % 128) + 128) % 128 * s), Math.ceil(a * s), Math.ceil(b * s)); }; c.fillStyle = '#6d6a92'; c.fillRect(0, 0, w, h);
  const tones = ['#b3b1cf', '#bdbbd8', '#a9a7c6', '#c6c4df'];
  laneX.forEach((l, lane) => {
    const left = Math.round(X(l - 1.08) / s), wide = Math.round(2.16 * unit / s), H = 16;
    for (let j = 0; j < 8; j++) for (const [a, b] of j % 2 ? [[0, 0.5], [0.5, 1]] : [[0, 1]]) {
      const x = left + Math.round(a * wide) + 0.5, W = Math.round((b - a) * wide) - 1, y = j * H + lane * 5, base = tones[Math.floor(R() * 4)];
      for (let q = 0; q < H - 1; q++) put(base, x, y + q, W); put('#dad8ee', x, y, W); for (let q = 0; q < H - 1; q++) put('#cfcde6', x, y + q); put('#8a87ae', x, y + H - 2, W); for (let q = 1; q < H - 1; q++) put('#9391b5', x + W - 1, y + q);
      for (let i = 0; i < W * 0.5; i++) put(i % 2 ? 'rgba(255,255,255,.28)' : 'rgba(110,106,150,.26)', x + 1 + Math.floor(R() * (W - 3)), y + 1 + Math.floor(R() * (H - 4)), 1 + (R() < 0.3), 1);
    }
  });
  for (const [x, y, k] of [[0, 1, '#f0665f'], [1, 3, '#5a9bf5'], [2, 0, '#ffd45a'], [0, 6, '#5fd07c'], [2, 5, '#b48af5']]) { const l = Math.round(X(laneX[x]) / s) + [-9, 6, 8, 7, -8][y % 5], t = y * 16 + x * 5 + 5; for (let q = 0; q < 5; q++) put(k, l - 2, t + q, 5); put('rgba(255,255,255,.6)', l - 2, t, 5); put('rgba(40,30,80,.35)', l - 2, t + 4, 5); }
  dividers(c, h, X, '#241f4a', '#7af0ff', 12); edges(c, w, h, 'rgba(217,201,138,0.95)', unit * 0.25);
}

/* Musik: en våt gata med pianotangenter längs kanterna och noter målade på asfalten */
export function paintStreet(c, w, h, laneX) {
  const { X, unit } = scale(w); c.fillStyle = '#4e5470'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) patch(c, h, R() * w, R() * h, 40 + R() * 90, i % 2 ? 'rgba(104,114,150,0.42)' : 'rgba(48,52,78,0.42)', 1.3);
  for (let i = 0; i < 2600; i++) { c.fillStyle = ['rgba(255,255,255,.2)', 'rgba(40,42,62,.2)', 'rgba(214,206,190,.24)'][i % 3]; c.fillRect(R() * w, R() * h, 2 + R() * 3, 2 + R() * 3); }
  // Lagningar och sprickor i asfalten
  for (const [l, y, W, H] of [[0, 0.12, 0.9, 0.2], [2, 0.52, 1.1, 0.16], [1, 0.8, 0.8, 0.13]]) { const x = X(laneX[l] - W / 2); c.fillStyle = 'rgba(44,47,70,.55)'; c.beginPath(); c.roundRect(x, y * h, W * unit, H * h, 10); c.fill(); c.strokeStyle = 'rgba(32,34,54,.6)'; c.lineWidth = 4; c.stroke(); }
  // Blänkande pölar
  for (const [l, y, r] of [[0, 0.58, 34], [1, 0.3, 26], [2, 0.18, 30]]) for (const [k, col] of [[1.12, 'rgba(66,70,96,.55)'], [1, 'rgba(128,160,206,.85)']]) { c.fillStyle = col; c.beginPath(); c.ellipse(X(laneX[l]) + 30, y * h, r * 1.5 * k, r * k, 0.2, 0, 7); c.fill(); }
  for (const [l, y, r] of [[0, 0.575, 14], [1, 0.297, 11], [2, 0.177, 12]]) { c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(X(laneX[l]) + 14, y * h, r * 1.3, r * 0.45, 0.2, 0, 7); c.fill(); }
  // Målade noter
  for (const [l, y, col] of [[1, 0.56, '#ffd86a'], [0, 0.86, '#ff9ab8'], [2, 0.8, '#a8e4ee']]) { const x = X(laneX[l]) - 14, Y = y * h; c.globalAlpha = 0.85; c.fillStyle = c.strokeStyle = col; c.lineWidth = 9; c.lineCap = 'round'; for (const d of [0, 46]) { c.beginPath(); c.ellipse(x - 12 + d, Y + 34, 17, 12, -0.35, 0, 7); c.fill(); c.beginPath(); c.moveTo(x + 2 + d, Y + 30); c.lineTo(x + 2 + d, Y - 34); c.stroke(); } c.lineWidth = 15; c.beginPath(); c.moveTo(x + 2, Y - 34); c.lineTo(x + 48, Y - 34); c.stroke(); c.globalAlpha = 1; }
  edges(c, w, h, 'rgba(120,116,128,0.95)', unit * 0.12);
  for (const s of [0, 1]) { const W = unit * 0.36, x = s ? w - W - unit * 0.06 : unit * 0.06, n = 14; for (let i = 0; i < n; i++) { c.fillStyle = '#2b2d3d'; c.fillRect(x, i * h / n, W, h / n + 1); c.fillStyle = '#fbf7ea'; c.fillRect(x + 4, i * h / n + 3, W - 8, h / n - 5); } for (let i = 0; i < n; i++) if (i % 7 !== 2 && i % 7 !== 6) { c.fillStyle = '#22212e'; c.fillRect(s ? x + 4 : x + W * 0.42, (i + 0.72) * h / n, W * 0.55, h / n * 0.56); } }
  dividers(c, h, X, '#2b2d3d', '#ffe08a', 12);
}

/* Skateboard: slät betong med fogar, målade figurer och svarta streck efter hjulen */
export function paintConcrete(c, w, h, laneX) {
  const { X, unit } = scale(w); c.fillStyle = '#b3abc4'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) patch(c, h, R() * w, R() * h, 50 + R() * 110, i % 2 ? 'rgba(206,198,220,0.5)' : 'rgba(142,132,166,0.3)', 1.3);
  for (let i = 0; i < 1500; i++) { c.fillStyle = ['rgba(255,255,255,.2)', 'rgba(84,72,112,.16)'][i % 2]; c.fillRect(R() * w, R() * h, 2 + R() * 2, 2 + R() * 2); }
  // Fogarna mellan plattorna
  for (let i = 0; i < 4; i++) for (const [d, col] of [[0, 'rgba(92,80,122,.5)'], [6, 'rgba(255,255,255,.32)']]) { c.fillStyle = col; c.fillRect(0, i * h / 4 + d, w, 5); }
  // Spår efter hjul, i svepande par
  c.lineCap = 'round'; for (const [l, y, bend] of [[0, 0.3, 40], [1, 0.62, -50], [2, 0.86, 34], [1, 0.12, 30]]) for (const d of [-13, 13]) wrapY(h, y * h, 200, Y => { c.strokeStyle = 'rgba(70,58,98,.24)'; c.lineWidth = 7; c.beginPath(); c.moveTo(X(laneX[l]) + d - bend, Y - 130); c.quadraticCurveTo(X(laneX[l]) + d + bend, Y, X(laneX[l]) + d - bend * 0.4, Y + 130); c.stroke(); });
  // Målade figurer: stjärna, blixt och glad mun
  c.globalAlpha = 0.82; { const x = X(laneX[0]), Y = h * 0.66; c.fillStyle = '#ffd25a'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * P * 2 - P / 2, r = i % 2 ? 27 : 60; c.lineTo(x + Math.cos(a) * r, Y + Math.sin(a) * r); } c.closePath(); c.fill(); }
  { const x = X(laneX[2]), Y = h * 0.4; c.fillStyle = '#ff7a62'; c.beginPath(); for (const [a, b] of [[14, -74], [-44, 12], [-6, 12], [-16, 74], [44, -16], [6, -16]]) c.lineTo(x + a, Y + b); c.closePath(); c.fill(); }
  { const x = X(laneX[1]), Y = h * 0.88; c.strokeStyle = c.fillStyle = '#3cc4c8'; c.lineWidth = 11; c.beginPath(); c.arc(x, Y, 52, 0, 7); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 18, Y - 14, 7, 11, 0, 0, 7); c.fill(); } c.beginPath(); c.arc(x, Y + 2, 27, 0.25, P - 0.25); c.stroke(); } c.globalAlpha = 1;
  edges(c, w, h, 'rgba(222,196,160,0.95)', unit * 0.14);
  // Kantstenen är målad i korall och vitt
  for (const s of [0, 1]) { const W = unit * 0.26, x = s ? w - W - unit * 0.07 : unit * 0.07, n = 10; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#fffaf2' : ['#ff6a4d', '#1fb8bd'][s]; c.fillRect(x, i * h / n, W, h / n + 1); } c.fillStyle = 'rgba(74,58,104,.35)'; c.fillRect(s ? x - 4 : x + W, 0, 5, h); }
  dividers(c, h, X, '#6b5f86', '#fff4d8', 12);
}

/* Halloween: gammal kullersten med mossa och sprickor, klösmärken och fotspår som släpar */
export function paintCobbles(c, w, h, laneX) {
  const { X, unit } = scale(w); c.fillStyle = '#2f2b3c'; c.fillRect(0, 0, w, h); const n = 17, rows = 14, W = w / n, H = h / rows, tones = [[124, 120, 146], [110, 106, 134], [136, 131, 154], [100, 98, 124]];
  for (let j = 0; j < rows; j++) for (let i = -1; i <= n; i++) { const [r, g, b] = tones[Math.floor(R() * 4)], x = (i + (j % 2) / 2) * W + W / 2 + (R() - 0.5) * 5, y = j * H + H / 2 + (R() - 0.5) * 4, a = W * 0.44, q = H * 0.42, turn = (R() - 0.5) * 0.16; for (const [d, k, s] of [[4, 0.5, 1], [0, 1, 1], [-4, 1.17, 0.76]]) { c.fillStyle = `rgb(${r * k},${g * k},${b * k})`; c.save(); c.translate(x, y + d); c.rotate(turn); c.beginPath(); c.roundRect(-a * s, -q * s, a * 2 * s, q * 2 * s, 17 * s); c.fill(); c.restore(); } }
  for (let i = 0; i < 1000; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(20,14,34,.2)'; c.fillRect(R() * w, R() * h, 2 + R() * 2, 2 + R() * 2); } for (let i = 0; i < 26; i++) patch(c, h, R() * w, R() * h, 18 + R() * 40, i % 2 ? 'rgba(96,132,66,0.5)' : 'rgba(26,18,38,0.4)', 1.2);
  // Fyra klor har rivit upp stenen
  for (const [l, y, turn] of [[0, 0.3, 0.3], [2, 0.78, -0.35]]) for (let i = -1.5; i < 2; i++) wrapY(h, y * h, 160, Y => { c.save(); c.translate(X(laneX[l]) + i * 27, Y); c.rotate(turn); for (const [col, d, k] of [['rgba(18,12,26,.85)', 0, 9], ['rgba(190,184,210,.5)', 7, 3]]) { c.fillStyle = col; c.beginPath(); c.moveTo(d, -92 + Math.abs(i) * 16); c.quadraticCurveTo(d + k, 0, d, 92 - Math.abs(i) * 12); c.quadraticCurveTo(d - k, 0, d, -92 + Math.abs(i) * 16); c.fill(); } c.restore(); });
  // Bara fötter, där den ena släpar
  c.fillStyle = 'rgba(141,190,96,.42)'; for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, x = X(laneX[1]) + s * 26, y = (i + 0.5) * h / 4; c.beginPath(); c.ellipse(x, y, 13, 25, s * 0.12, 0, 7); c.fill(); for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x - 14 + k * 7, y - 32 + Math.abs(k - 2) * 3, 4.4, 0, 7); c.fill(); } if (s > 0) { c.beginPath(); c.ellipse(x + 3, y + 44, 8, 34, 0.05, 0, 7); c.fill(); } }
  edges(c, w, h, 'rgba(58,46,52,0.95)', unit * 0.3); dividers(c, h, X, '#17121f', '#ffe3a0', 12);
}

/* Markens yta bredvid banan. Ljus, eftersom färgerna ligger i marken och multipliceras. */
export function paintGround(c, w, h, name) {
  c.fillStyle = '#f4f4f4'; c.fillRect(0, 0, w, h);
  const wrap = (x, y, r, fn) => { for (const a of [-w, 0, w]) for (const b of [-h, 0, h]) if (x + a + r > 0 && x + a - r < w && y + b + r > 0 && y + b - r < h) fn(x + a, y + b); };
  const soft = (x, y, r, col) => wrap(x, y, r, (X, Y) => { const g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); });
  for (let i = 0; i < 44; i++) soft(R() * w, R() * h, 26 + R() * 60, i % 2 ? 'rgba(255,255,255,0.8)' : name === 'vinter' ? 'rgba(196,216,238,0.45)' : name === 'godis' ? 'rgba(255,205,226,0.45)' : name === 'spel' ? 'rgba(206,226,190,0.4)' : name === 'skate' ? 'rgba(236,204,160,0.45)' : name === 'halloween' ? 'rgba(170,160,190,0.5)' : 'rgba(196,220,170,0.6)');
  if (name === 'djungel' || name === 'musik') for (let i = 0; i < 620; i++) { const x = R() * w, y = R() * h, a = (R() - 0.5) * 0.9, l = 5 + R() * 8; wrap(x, y, l, (X, Y) => { c.strokeStyle = i % 2 ? 'rgba(255,255,225,.6)' : 'rgba(130,170,100,.55)'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(X, Y + l * 0.5); c.lineTo(X + a * l, Y - l * 0.5); c.stroke(); }); }
  else if (name === 'godis') for (let i = 0; i < 70; i++) { const x = R() * w, y = R() * h, a = R() * 3; wrap(x, y, 9, (X, Y) => { c.save(); c.translate(X, Y); c.rotate(a); c.fillStyle = ['#ff7fae', '#7fdcf2', '#ffe06e', '#b19bff', '#92e8b4'][i % 5]; c.beginPath(); c.roundRect(-7, -2.4, 14, 5, 2.5); c.fill(); c.restore(); }); }
  // Vissna löv och kvistar på grå jord
  else if (name === 'halloween') for (let i = 0; i < 380; i++) { const x = R() * w, y = R() * h, a = R() * 6, l = 5 + R() * 6; wrap(x, y, l * 2, (X, Y) => { c.save(); c.translate(X, Y); c.rotate(a); if (i % 3) { c.fillStyle = ['rgba(214,140,84,.6)', 'rgba(150,120,130,.55)', 'rgba(110,100,120,.5)'][i % 5 % 3]; c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, -l * 0.7, l, 0); c.quadraticCurveTo(0, l * 0.7, -l, 0); c.fill(); } else { c.strokeStyle = 'rgba(90,74,96,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-l * 1.6, 0); c.lineTo(l, 1); c.lineTo(l * 1.6, -5); c.stroke(); } c.restore(); }); }
  // Sand: små vågor efter vinden och ljusa korn
  else if (name === 'skate') { for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, W = 26 + R() * 40; wrap(x, y, W, (X, Y) => { c.strokeStyle = i % 2 ? 'rgba(255,255,255,.55)' : 'rgba(206,164,112,.32)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(X - W, Y); c.quadraticCurveTo(X, Y - 9, X + W, Y + 2); c.stroke(); }); } for (let i = 0; i < 700; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.7)' : 'rgba(190,146,96,.35)'; c.fillRect(R() * w, R() * h, 2.4, 2.4); } }
  else if (name === 'spel') { const s = 16; for (let i = 0; i < 520; i++) { c.fillStyle = ['rgba(255,255,230,.55)', 'rgba(150,196,120,.42)', 'rgba(255,255,255,.4)', 'rgba(120,170,100,.32)'][i % 4]; c.fillRect(Math.floor(R() * w / s) * s, Math.floor(R() * h / s) * s, s, s); } }
  else for (let i = 0; i < 300; i++) { c.fillStyle = i % 3 ? 'rgba(255,255,255,.95)' : 'rgba(175,203,232,.55)'; c.beginPath(); c.arc(R() * w, R() * h, 0.8 + R() * 1.4, 0, 7); c.fill(); }
}
