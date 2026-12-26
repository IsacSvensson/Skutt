/* Vinterns omgivning: granar, björkar, stugor, frusna fall och berg. Hindren finns i world.js. */
export function makeWinter({ THREE, build, matte, box, ball, blob, cyl, cone }) {
  const R = Math.random, P = Math.PI, side = n => (n % 2 ? 1 : -1), SNOW = '#f4f9fd', SHADE = '#cfdcec';
  const rough = new THREE.IcosahedronGeometry(1, 0), thin = new THREE.CylinderGeometry(0.75, 1, 1, 6), spike = new THREE.ConeGeometry(1, 1, 6), disc = new THREE.CircleGeometry(1, 14).rotateX(-P / 2);
  const spot = r => [disc, SHADE, [0, 0.02, 0], [0, 0, 0], [r, 1, r], 1, true];           // skuggan på marken, utan extra ritanrop
  // Granar: varje våning lutar lite åt sitt håll, så att siluetten blir ojämn
  const pine = (tiers, wide, tall, greens, lean) => build([spot(wide * 1.25), [cyl, '#6b4a35', [0, 0.45, 0], [0, 0, 0], [0.17, 1, 0.17]],
    ...Array.from({ length: tiers }, (_, i) => { const k = i / tiers, r = wide * (1 - k * 0.78), h = tall / tiers * 1.75, y = 0.75 + h / 2 + k * tall * 0.86, a = i * 2.1; return [
      [cone, greens[i % greens.length], [Math.sin(a) * lean, y, Math.cos(a) * lean], [Math.sin(a) * 0.07, i, Math.cos(a) * 0.07], [r, h, r]],
      [cone, i % 2 ? SNOW : '#e3eef7', [Math.sin(a) * lean + 0.05, y + h * 0.19, Math.cos(a) * lean], [Math.sin(a) * 0.1, i + 0.5, Math.cos(a) * 0.1], [r * 0.7, h * 0.68, r * 0.7]]]; }).flat()]);
  const pines = [pine(4, 1.55, 4.1, ['#1c5447', '#246655', '#2a7260'], 0.05), pine(6, 1.15, 5.8, ['#1f5a4c', '#2b6f58'], 0.04), pine(3, 1.35, 2.3, ['#2f7a62', '#38876b'], 0.09)];
  const birch = build([spot(0.8), [thin, '#eee9df', [0, 2.1, 0], [0, 0, 0.05], [0.14, 4.3, 0.14]], ...[0.7, 1.4, 2.3, 3.1].map((y, i) => [box, '#39424a', [0.05 - y * 0.05, y, i % 2 ? 0.1 : -0.1], [0, i, 0], [0.16, 0.07, 0.12]]),
    ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, y = 2.2 + i * 0.26, l = 1.3 - i * 0.07; return [[thin, '#cfc6b8', [Math.cos(a) * l * 0.35 - 0.12, y + l * 0.3, Math.sin(a) * l * 0.35], [Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85], [0.035, l, 0.035]], [rough, SNOW, [Math.cos(a) * l * 0.7 - 0.12, y + l * 0.62, Math.sin(a) * l * 0.7], [i, i, 0], [0.34, 0.2, 0.34]]]; }).flat()]);
  const bush = build([[rough, '#2f6b52', [0, 0.25, 0], [0.4, 0, 0], [0.55, 0.42, 0.5]], [rough, '#3a7a5c', [0.42, 0.2, 0.15], [0, 1, 0], [0.36, 0.3, 0.34]], [rough, SNOW, [0.05, 0.52, 0], [0, 0.5, 0], [0.5, 0.2, 0.44]], ...[0, 1, 2, 3, 4].map(i => [rough, '#d62839', [Math.cos(i * 1.4) * 0.48, 0.3 + (i % 2) * 0.12, Math.sin(i * 1.4) * 0.46], [0, 0, 0], [0.065, 0.065, 0.065]])]);
  const rock = build([[rough, '#7f93a5', [0, 0.3, 0], [0.3, 0.6, 0.1], [0.85, 0.62, 0.7]], [rough, '#94a7b7', [0.62, 0.15, 0.3], [0, 1, 0.4], [0.42, 0.34, 0.4]], [rough, SNOW, [-0.02, 0.72, 0], [0.1, 0.4, 0], [0.7, 0.24, 0.58]]]);
  const crystal = build([[1.7, 0, 0, 0.3], [1.1, 0.35, 0.35, 0.22], [0.9, -0.34, -0.4, 0.2], [0.7, 0.1, 0.6, 0.16]].map(([h, x, r, w], i) => [spike, ['#8fd8f5', '#b9ecff', '#74c4e8'][i % 3], [x, h / 2 - 0.05, r * 0.4], [r * 0.3, i, -r * 0.8], [w, h, w], 1.15]));
  const drift = build([[blob, '#f5faff', [0, 0, 0], [0, 0, 0], [1, 0.55, 1.5]]]);
  const stick = build([[cyl, '#e4572e', [0, 0.75, 0], [0, 0, 0], [0.055, 1.5, 0.055]], [cyl, '#ffffff', [0, 1.3, 0], [0, 0, 0], [0.06, 0.16, 0.06]]]);
  const lantern = build([spot(0.5), [thin, '#3d4a57', [0, 1.2, 0], [0, 0, 0], [0.08, 2.4, 0.08]], [box, '#3d4a57', [0, 2.42, 0], [0, 0, 0], [0.4, 0.07, 0.4]], [box, '#ffcf6b', [0, 2.65, 0], [0, 0, 0], [0.28, 0.4, 0.28], 2.3], [new THREE.ConeGeometry(1, 1, 4), '#3d4a57', [0, 2.98, 0], [0, P / 4, 0], [0.36, 0.28, 0.36]], [rough, SNOW, [0, 3.08, 0], [0, 0, 0], [0.24, 0.1, 0.24]]]);
  const hill = build([[new THREE.ConeGeometry(1, 1, 7, 3), '#8ba6bd', [0, 0.5, 0], [0, 0, 0], [1, 1, 1]], [new THREE.ConeGeometry(1, 1, 7), SNOW, [0.01, 0.7, 0], [0, 0.3, 0], [0.64, 0.64, 0.64]], [new THREE.ConeGeometry(1, 1, 6), '#dbe8f2', [0.62, 0.24, 0.3], [0, 1, 0], [0.62, 0.5, 0.62]]]);
  const win = (x, y, z, ry = 0) => [[box, '#ffffff', [x, y, z], [0, ry, 0], [0.98, 0.98, 0.1]], [box, '#ffc861', [x, y, z], [0, ry, 0], [0.76, 0.76, 0.16], 2.1], [box, '#ffffff', [x, y, z], [0, ry, 0], [0.07, 0.76, 0.2]], [box, '#ffffff', [x, y, z], [0, ry, 0], [0.76, 0.07, 0.2]]];
  const cottage = (wall, door) => build([
    [disc, SHADE, [0, 0.07, 0.3], [0, 0, 0], [4.2, 1, 3.6], 1, true], [box, '#77828c', [0, 0.12, 0], [0, 0, 0], [4.8, 0.36, 4]], [box, wall, [0, 1.4, 0], [0, 0, 0], [4.6, 2.8, 3.8]],
    ...[-1.8, -0.9, 0, 0.9, 1.8].map(x => [box, wall, [x, 1.45, 1.92], [0, 0, 0], [0.07, 2.7, 0.06], 0.8]),
    [new THREE.CylinderGeometry(1, 1, 1, 3, 1, false, P / 2), wall, [0, 3.29, 0], [0, 0, P / 2], [0.98, 4.58, 2.19]],
    ...[1, -1].flatMap(s => [[box, '#5b4336', [0, 3.42, s * 1.23], [s * 0.66, 0, 0], [5.2, 0.14, 3.2]], [box, '#f7fbff', [0, 3.6, s * 1.2], [s * 0.66, 0, 0], [5.35, 0.3, 3.2]]]), [ball, '#ffffff', [0, 4.55, 0], [0, 0, 0], [2.6, 0.2, 0.3]],
    ...[-2.2, -1.5, -0.9, 0.3, 1, 1.9].map((x, i) => [spike, '#c8ecfb', [x, 2.38 - (i % 3) * 0.06, 2.45], [P, 0, 0], [0.05, 0.36 + (i % 3) * 0.12, 0.05]]),   // istappar
    ...[-1, 1].flatMap(a => [-1, 1].map(b => [box, '#ffffff', [2.3 * a, 1.4, 1.9 * b], [0, 0, 0], [0.24, 2.8, 0.24]])),
    [box, '#8a5a44', [1.2, 4.6, -0.5], [0, 0, 0], [0.6, 1.3, 0.6]], [box, '#f7fbff', [1.2, 5.3, -0.5], [0, 0, 0], [0.75, 0.2, 0.75]],
    ...win(-1.3, 1.6, 1.92), ...win(1.3, 1.6, 1.92), [box, '#ffffff', [0, 1, 1.94], [0, 0, 0], [0.95, 2, 0.1]], [box, door, [0, 0.95, 1.97], [0, 0, 0], [0.75, 1.85, 0.12]], [new THREE.TorusGeometry(0.2, 0.06, 6, 12), '#2e8b57', [0, 1.35, 2.06]], [box, '#9aa7b2', [0, 0.15, 2.4], [0, 0, 0], [1.3, 0.22, 0.8]],
    ...win(2.32, 1.6, 0, P / 2), ...win(-2.32, 1.6, 0, P / 2),
    ...[0, 1, 2].flatMap(j => [0, 1, 2 - j].slice(0, 3 - j).map(i => [cyl, '#a9764b', [2.75, 0.25 + j * 0.32, -1.2 + i * 0.36 + j * 0.18], [0, 0, P / 2], [0.17, 0.7, 0.17]])),   // vedstapel
  ]);
  const homes = [cottage('#a5332b', '#2f6d8f'), cottage('#d9a13b', '#7a3b2e'), cottage('#4d7f94', '#a5332b')];
  // En klippa med ett fruset vattenfall
  const frozen = build([[disc, '#a9dcf0', [0, 0.06, 4.2], [0, 0, 0], [4.4, 1, 2.6], 1, true], ...[[-3.4, 3, 2.6], [3.2, 3.5, 2.5], [0, 4.4, 3]].map(([x, h, w], i) => [rough, ['#6f8496', '#7d92a4', '#64798b'][i], [x, h * 0.55, -0.6], [0.2, i, 0.1], [w, h, 2.4]]), ...[[-3.3, 4.3], [3.1, 5.1], [0, 6.5]].map(([x, y]) => [rough, SNOW, [x, y, -0.6], [0, x, 0], [2.2, 0.6, 1.9]]),
    ...Array.from({ length: 13 }, (_, i) => { const x = -1.8 + i * 0.3, h = 4.7 + Math.sin(i * 2.3) * 1.3; return [spike, ['#9be0f7', '#c9f2ff', '#7accec'][i % 3], [x, 6.4 - h / 2, 1.9 + Math.sin(i * 1.7) * 0.25], [P, i, 0], [0.3, h, 0.3], 1.1]; }), ...[-1.2, -0.3, 0.6, 1.4].map((x, i) => [spike, '#b9ecff', [x, 0.7, 2.6], [0, i, 0], [0.3, 1.6 - (i % 2) * 0.5, 0.3], 1.1])]);

  function chunk(i, length, scatter) {
    const g = new THREE.Group(), far = (lo, hi, pow = 1.4) => lo + R() ** pow * (hi - lo);
    const put = (o, x, z, s, tall = 1) => { o.position.set(x, 0, z); o.rotation.set(0, R() * 6, 0); o.scale.set(s, s * tall, s); };
    pines.forEach((geo, k) => { const n = [10, 9, 9][k]; g.add(scatter(geo, n, (o, j) => put(o, side(j + k) * far(k === 2 ? 7.4 : 9, k === 2 ? 20 : 38), (j + R()) / n * length, 0.85 + R() * 0.75, 0.88 + R() * 0.35), { sway: true, tint: 0.16 })); });
    g.add(scatter(birch, 4, (o, j) => put(o, side(j) * far(7.5, 18), (j + R()) * 10, 0.9 + R() * 0.5), { sway: true }));
    g.add(scatter(bush, 12, (o, j) => put(o, side(j) * far(6.3, 14), (j + R()) / 12 * length, 0.8 + R() * 0.8), { tint: 0.12 }));
    g.add(scatter(rock, 9, (o, j) => put(o, side(j) * far(6.6, 22), (j + R()) / 9 * length, 0.7 + R() * 1.2), { tint: 0.1 }));
    g.add(scatter(crystal, 5, (o, j) => put(o, side(j + i) * far(6.2, 12), (j + R()) * 8, 0.7 + R() * 0.7)));
    g.add(scatter(drift, 30, (o, n) => { const s = 0.7 + R() * 0.9; o.position.set(side(n) * (4.9 + R() * 1.1), -0.08, (n / 30) * length); o.rotation.set(0, R() * 0.6, 0); o.scale.set(s, s * 0.8, s * 1.2); }));
    g.add(scatter(stick, 6, (o, n) => { o.position.set(side(n) * 4.15, 0, Math.floor(n / 2) * 13.3 + 2); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); }));
    g.add(scatter(lantern, 2, (o, n) => { o.position.set(side(n) * 4.75, 0, n * 20 + 9); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); }));
    g.add(scatter(hill, 6, (o, j) => { const h = 13 + R() * 15; o.position.set(side(j) * (52 + R() * 26), -0.4, (j + R()) / 6 * length); o.rotation.set(0, R() * 6, 0); o.scale.set(h * 1.05, h, h * 1.05); }, { tint: 0.06 }));
    const left = i % 2 ? 1 : -1, house = new THREE.Mesh(homes[i % 3], matte);
    house.position.set(left * (12.5 + R() * 2.5), -0.05, 20); house.rotation.y = -left * (0.9 + R() * 0.3); g.add(house);
    // Skorstenens läge, röken ritas i effekter.js
    house.updateMatrix(); g.userData.smoke = new THREE.Vector3(1.2, 5.4, -0.5).applyMatrix4(house.matrix);
    if (i % 2) { const f = new THREE.Mesh(frozen, matte); f.position.set(-left * 19, -0.1, 8); f.rotation.y = left * 0.75; g.add(f); }
    return g;
  }
  return { chunk };
}
