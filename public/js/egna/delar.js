/* Byggstenar som världarnas egna banor delar: publik som hoppar, godbitar, hinder ur världens vanliga förråd och ravinen. */
import { smooth } from '../util.js';
import { sound } from '../sound.js';
import { giveBack, setFade, takeObstacle } from '../world.js';
import { coarse } from '../former.js';
import { spray } from '../grafik/partiklar.js';
import { lay, many, put } from '../grafik/mangd.js';
import { addScore } from '../spel/lage.js';

/* Publik längs banan: hoppar i otakt, och högre när det händer något (glad = 0 till 1). list = [x, y, z, vridning, skala] */
export class Crowd {
  constructor(geo, max, cell = 0.2) { this.mesh = many(cell ? coarse(geo, cell) : geo, max, { shadow: false }); this.list = []; }
  lay(list) { this.list = list; this.mesh.count = Math.min(list.length, this.mesh.instanceMatrix.count); }
  /* z = var gruppen som publiken står i är just nu */
  move(t, glad, z) {
    const { mesh, list } = this; let any = false;
    for (let i = 0; i < mesh.count; i++) {
      const [x, y, at, turn, s] = list[i], away = z + at; if (away > 12 || away < -80) { if (list[i].off) continue; list[i].off = true; put(mesh, i, 0, -99, 0, { s: 0.001 }); any = true; continue; }
      list[i].off = false; any = true; const beat = Math.abs(Math.sin(t * (5.2 + i % 3) + i * 1.7)), up = beat * (0.12 + 0.5 * glad), flat = 1 - 0.16 * (1 - beat) * (0.4 + glad);
      put(mesh, i, x, y + up * s * 1.4, at, { ry: turn + 0.25 * Math.sin(t * 2.3 + i), rz: 0.14 * Math.sin(t * 6 + i * 2.1) * (0.3 + glad), s: [s * (2 - flat), s * flat, s * (2 - flat)] });
    }
    if (any) mesh.instanceMatrix.needsUpdate = true;
  }
}

/* Godbitar längs vägen: frukt, karameller eller mynt. De visar vart man ska och plockas av den som är på plats när de passerar. */
export class Treats {
  constructor(geo, max = 90) { this.mesh = many(geo, max, { shadow: false }); this.list = []; }
  /* list = [{ t, x, y }], tider på banan och platser i den */
  lay(root, list, at) { this.list = list.sort((p, q) => p.t - q.t).map(q => ({ x: 0, ...q, z: at(q.t) })); this.next = this.got = 0; lay(this.mesh, this.list.map(q => [q.x, q.y, q.z])); root.add(this.mesh); }
  /* here(godbit) = är figuren på plats? */
  take(now, here) {
    for (; this.next < this.list.length && this.list[this.next].t <= now; this.next++) {
      const q = this.list[this.next]; if (!here(q)) continue; q.gone = true; addScore(1); sound.star([0, 4, 7, 12, 16][this.got++ % 5] - 5);
      spray({ x: q.x, y: q.y + 0.2, z: 0, n: 5, shape: ['blink', 'stjarna'], color: ['#ffd166', '#fff3c4'], area: 0.15, speed: [0.5, 2.4], up: [0.5, 2], size: [0.16, 0.03], life: 0.5, gravity: 4, spin: 4, glow: true });
    }
  }
  move(time) { this.list.forEach((q, i) => { if (q.off) return; q.off = q.gone; put(this.mesh, i, q.x, q.gone ? -50 : q.y + 0.2 + 0.05 * Math.sin(time * 3 + i), q.z, { ry: time * 2.2 + i * 0.4, s: q.gone ? 0.001 : 1 }); }); this.mesh.instanceMatrix.needsUpdate = true; }
}

/* Vanliga hinder som står på banan för syns skull. De lånas ur världens förråd och lämnas tillbaka. */
export class Props {
  list = [];
  add(kind, t, x = 0) { const m = takeObstacle(kind); m.scale.setScalar(1); m.rotation.set(0, 0, 0); this.list.push({ m, t, x }); return m; }
  move(track) { for (const { m, t, x } of this.list) { const z = -track.ahead(t); m.position.set(x, 0, z); m.visible = z < 6 && z > -110; if (m.visible) { m.userData.far(-z - 24); if (z > 0.2) setFade(m, 1 - smooth(0.2, 2.6, z)); } } }
  clear() { this.list.forEach(({ m }) => giveBack(m)); this.list = []; }
}

/* En ravin runt ett hål i marken: en bit sidovägg som upprepas, och en gavel i varje ände. side vetter åt höger och är bit meter lång, end är hela gaveln och vetter mot +z. */
export class Ravine {
  constructor({ side, end, bit = 8, max = 24 }) { Object.assign(this, { bit, side: many(side, max * 2, { shadow: false }), far: many(coarse(side, 0.6), max * 2, { shadow: false }), end: many(end, 2, { shadow: false }), list: [], first: -1 }); }
  /* from och to är platser i gruppen: from är närmast, to längst bort */
  lay(root, from, to, wide) {
    const long = from - to, n = Math.max(1, Math.round(long / this.bit)), k = long / n / this.bit, list = [];
    for (let i = 0; i < n; i++) { const z = from - (i + 0.5) * long / n; list.push([-wide, 0, z, { s: [1, 1, k] }], [wide, 0, z, { ry: Math.PI, s: [1, 1, k] }]); }
    this.list = list; this.first = -1; this.root = root; this.move(root.position.z); lay(this.end, [[0, 0, to], [0, 0, from, { ry: Math.PI }]]); root.add(this.side, this.far, this.end);
  }
  /* Det som är passerat ritas inte, och det som är långt bort ritas med grövre former. z = var gruppen är. */
  move(z) {
    const first = this.list.findIndex(q => z + q[2] < 16), from = first < 0 ? this.list.length : first; if (from === this.first) return; this.first = from;
    lay(this.side, this.list.slice(from, from + 8)); lay(this.far, this.list.slice(from + 8));
  }
  clear() { this.root?.remove(this.side, this.far, this.end); }
}
