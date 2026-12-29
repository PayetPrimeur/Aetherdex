// Les arbres du jeu, sculptés ici : un tronc courbe qui s'évase, des branches, et une couronne en volumes doux couverte de touches de feuillage peintes
// (art3d/feuillage.webp, tools/feuillage.py). Une silhouette par essence. Unités : mètres, à l'échelle 1.
import * as T from '../vendor/three.module.min.js';
import { FLORA, foliage } from './models.js';
import { hash, lerp } from './light.js';

const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
let lite = 0, seed = 1; const rnd = (a = 1, b = null) => { seed += 1.618; const h = hash(seed, 4.7); return b === null ? h * a : a + h * (b - a); };
/** Case de la planche de feuillage. */
const CELL = { feuillu: [0, 0], aiguilles: [0.5, 0], saule: [0, 0.5], fleurs: [0.5, 0.5] };

/** Couronne : des cartes de feuillage. Les normales viennent du volume, pas de la carte : la lumière glisse dessus comme sur une masse. */
class Crown {
  constructor() { this.p = []; this.n = []; this.u = []; this.s = []; this.i = []; }
  /** c : centre, r et f : demi-axes, n : normale du volume, ao : clarté de 0 (creux) à 1 (cime), ou [au pied, au bout] de la carte. */
  card(c, r, f, n, ao, cell = 'feuillu') {
    const at = this.p.length / 3, [cu, cv] = CELL[cell], e = 0.006;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(c.x + r.x * a + f.x * b, c.y + r.y * a + f.y * b, c.z + r.z * a + f.z * b); this.n.push(n.x, n.y, n.z); this.u.push(cu + e + (a + 1) / 2 * (0.5 - 2 * e), cv + e + (b + 1) / 2 * (0.5 - 2 * e)); this.s.push(Array.isArray(ao) ? ao[b > 0 ? 1 : 0] : ao); }
    this.i.push(at, at + 1, at + 2, at, at + 2, at + 3); return this;
  }
  /** Une boule de feuillage écrasée : m cartes de taille k posées sur sa peau. mid : centre de l'arbre, pour que tout s'éclaire ensemble. */
  puff(x, y, z, rx, ry, m, k, mid = V(x, y - ry * 0.4, z), top = y + ry, low = y - ry, cell = 'feuillu') {
    const spin = rnd(6.28); if (lite) { m = Math.ceil(m * 0.5); k *= 1.36; }
    for (let j = 0; j < m; j++) {
      const v = 1 - 1.72 * (j + 0.5) / m, a = j * 2.39996 + spin, h = Math.sqrt(1 - v * v), d = V(Math.cos(a) * h, v, Math.sin(a) * h), c = V(x + d.x * rx * rnd(0.74, 0.98), y + d.y * ry * rnd(0.74, 0.98), z + d.z * rx * rnd(0.74, 0.98));
      const face = V(d.x, d.y * 0.8 + 0.42, d.z).add(V(rnd(-0.45, 0.45), rnd(-0.3, 0.3), rnd(-0.45, 0.45))).normalize(), side = V().crossVectors(UP, face).normalize(), f = V().crossVectors(face, side), t = rnd(6.28), s = k * rnd(0.8, 1.22) * (1.08 - Math.max(0, d.y) * 0.16);
      const r = side.clone().multiplyScalar(Math.cos(t) * s).addScaledVector(f, Math.sin(t) * s), g = side.multiplyScalar(-Math.sin(t) * s).addScaledVector(f, Math.cos(t) * s), all = c.clone().sub(mid).normalize(), n = d.clone().multiplyScalar(0.62).addScaledVector(all, 0.55).normalize();
      this.card(c, r, g, n, Math.max(0, Math.min(1, 0.14 + 0.62 * (c.y - low) / Math.max(0.1, top - low) + 0.26 * d.y)), cell);
    }
    return this;
  }
  done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('ao', new T.Float32BufferAttribute(this.s, 1)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
/** Bois : des tubes qui s'affinent, avec des racines. */
class Wood {
  constructor() { this.p = []; this.u = []; this.i = []; }
  tube(pts, r0, r1, n = 8, m = 9, flare = 0, long = 1) {
    const cv = new T.CatmullRomCurve3(pts), F = cv.computeFrenetFrames(m), base = this.p.length / 3;
    for (let j = 0; j <= m; j++) { const t = j / m, c = cv.getPointAt(t), r = lerp(r0, r1, t ** 0.8) * (1 + flare * Math.exp(-t * 7)); for (let q = 0; q <= n; q++) { const a = q / n * TAU, w = r * (1 + 0.13 * Math.sin(a * 3 + t * 3) + (flare ? 0.34 * Math.exp(-t * 9) * Math.max(0, Math.sin(a * 5)) : 0)); this.p.push(c.x + (F.normals[j].x * Math.cos(a) + F.binormals[j].x * Math.sin(a)) * w, c.y + (F.normals[j].y * Math.cos(a) + F.binormals[j].y * Math.sin(a)) * w, c.z + (F.normals[j].z * Math.cos(a) + F.binormals[j].z * Math.sin(a)) * w); this.u.push(q / n, t * long); } }
    for (let j = 0; j < m; j++) for (let q = 0; q < n; q++) { const a = base + j * (n + 1) + q, b = a + n + 1; this.i.push(a, a + 1, b, b, a + 1, b + 1); }
    return this;
  }
  roots(n, r, reach) { for (let k = 0; k < n; k++) { const a = k / n * TAU + rnd(-0.3, 0.3), c = Math.cos(a), s = Math.sin(a), l = reach * rnd(0.75, 1.2); this.tube([V(c * r * 0.4, r * 1.7, s * r * 0.4), V(c * l * 0.5, r * 0.6, s * l * 0.5), V(c * l, -0.12, s * l)], r * 0.55, r * 0.14, 6, 5, 0, 0.4); } return this; }
  done() { const g = new T.BufferGeometry(), n = this.p.length / 3; g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new T.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true)); g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
}

/** Feuillu : tronc, branches vers chaque boule, couronne. balls : [x, y, z, rayon, hauteur]. */
function broad({ h, r, bend = 0.2, balls, m = 20, k = 0.62, roots = 5, extra = null }) {
  const w = new Wood(), c = new Crown(), top = Math.max(...balls.map((b) => b[1] + b[4])), low = Math.min(...balls.map((b) => b[1] - b[4])), mid = V(0, low + (top - low) * 0.32, 0), fork = V(bend, h, bend * 0.4);
  w.tube([V(0, -0.15, 0), V(bend * 0.9, h * 0.35, -bend * 0.4), V(bend * 0.3, h * 0.7, bend * 0.3), fork], r, r * 0.52, 9, 10, 0.75, 1.3).roots(roots, r, r * 2.7);
  for (const b of balls) { const e = V(b[0] * 0.72, b[1] - b[4] * 0.15, b[2] * 0.72); w.tube([fork.clone().add(V(0, -0.25, 0)), V(lerp(fork.x, e.x, 0.45), lerp(fork.y, e.y, 0.62), lerp(fork.z, e.z, 0.45)), e], r * 0.42, r * 0.1, 5, 5, 0, 0.8); c.puff(b[0], b[1], b[2], b[3], b[4], Math.round(m * b[3]), k, mid, top, low); }
  extra?.(c, w, { top, low, mid }); return { w, c };
}
/** Conifère : des étages de branches qui retombent, chacun plus étroit que le précédent. */
function needle({ h, r, wide, tiers, from = 0.7, droop = 0.42, n = 9 }) {
  const w = new Wood(), c = new Crown(); w.tube([V(0, -0.15, 0), V(0.06, h * 0.4, 0.03), V(-0.02, h * 0.95, 0)], r, r * 0.12, 7, 7, 0.6, 1.6).roots(4, r, r * 3);
  for (let t = 0; t < tiers; t++) {
    const q = t / (tiers - 1), y = lerp(from, h * 0.9, q ** 0.86), l = wide * (1 - q * 0.76) * rnd(0.92, 1.08), m = Math.max(5, Math.round(n * (1 - q * 0.45))), a0 = t * 0.77 + rnd(0.4);
    for (let j = 0; j < m; j++) { const a = a0 + j / m * TAU + rnd(-0.12, 0.12), L = l * rnd(0.84, 1.12), o = V(Math.cos(a), 0, Math.sin(a)), dir = V(o.x, -droop + q * 0.16 + rnd(-0.07, 0.07), o.z).normalize(), side = V(-o.z, rnd(-0.16, 0.16), o.x).multiplyScalar(L * 0.44), f = dir.clone().multiplyScalar(L * 0.54), p = V(0, y + 0.05, 0).add(f); c.card(p, side, f, V(o.x * 0.6, 0.78, o.z * 0.6).normalize(), [-0.12 + 0.5 * q, 0.5 + 0.42 * q + rnd(0.16)], 'aiguilles'); }
  }
  for (let j = 0; j < 3; j++) { const a = j * 1.05, s = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(wide * 0.12); c.card(V(0, h * 0.97, 0), s, V(0, -h * 0.07, 0), V(0, 1, 0), 0.95, 'aiguilles'); }
  return { w, c };
}
const blossom = (n, k, cell = 'fleurs') => (c, w, { mid }) => { const l = c.p.length / 12; for (let j = 0; j < n; j++) { const i = Math.floor(rnd(l)) * 12, x = (c.p[i] + c.p[i + 6]) / 2, y = (c.p[i + 1] + c.p[i + 7]) / 2, z = (c.p[i + 2] + c.p[i + 8]) / 2, d = V(x, y, z).sub(mid).normalize(), s = V().crossVectors(UP, d).normalize(), f = V().crossVectors(d, s); (c.fl ||= new Crown()).card(V(x, y, z).addScaledVector(d, 0.16), s.multiplyScalar(k), f.multiplyScalar(k), d, 0.7 + rnd(0.3), cell); } };

const MAKE = {
  chene: () => broad({ h: 1.9, r: 0.3, bend: 0.22, m: 21, k: 0.66, balls: [[0, 4.3, 0, 1.5, 1.05], [1.45, 3.45, 0.35, 1.12, 0.82], [-1.4, 3.55, 0.25, 1.15, 0.85], [0.25, 3.2, 1.35, 1.05, 0.75], [-0.2, 3.6, -1.35, 1.12, 0.85]] }),
  hetre: () => broad({ h: 2.4, r: 0.22, bend: 0.12, m: 21, k: 0.58, balls: [[0, 5.1, 0, 1.05, 1.15], [0.7, 4.05, 0.3, 1.02, 0.95], [-0.68, 4.2, -0.25, 1.02, 0.95], [0.05, 3.5, 0.7, 0.9, 0.75], [0, 3.6, -0.75, 0.9, 0.8]] }),
  bouleau: () => { const o = broad({ h: 2.9, r: 0.13, bend: 0.3, m: 19, k: 0.44, roots: 3, balls: [[0.3, 5, 0.1, 0.72, 0.85], [0.75, 4.05, 0.3, 0.66, 0.68], [-0.35, 4.2, -0.2, 0.68, 0.7], [0.25, 3.35, 0.55, 0.55, 0.5]] }); o.w.tube([V(-0.25, -0.1, 0.2), V(-0.5, 1.4, 0.35), V(-0.62, 3, 0.4)], 0.09, 0.04, 6, 6, 0.5, 1.4); o.c.puff(-0.65, 3.4, 0.4, 0.62, 0.66, 13, 0.42, V(0, 3.2, 0), 5.8, 2.8); return o; },
  pommier: () => broad({ h: 1.25, r: 0.2, bend: 0.28, m: 22, k: 0.52, balls: [[0.1, 2.75, 0, 1.25, 0.85], [1, 2.3, 0.3, 0.82, 0.6], [-0.95, 2.35, 0.2, 0.86, 0.62], [0.1, 2.2, 0.95, 0.8, 0.55]], extra: blossom(9, 0.26) }),
  cerisier: () => broad({ h: 1.5, r: 0.2, bend: -0.34, m: 21, k: 0.56, balls: [[0, 3.3, 0, 1.3, 0.85], [1.25, 2.85, 0.2, 0.95, 0.62], [-1.2, 2.95, 0.3, 1, 0.66], [0.2, 2.7, 1.15, 0.9, 0.55], [0, 2.95, -1.1, 0.9, 0.6]], extra: blossom(46, 0.5) }),
  erable: () => broad({ h: 1.7, r: 0.22, bend: 0.16, m: 21, k: 0.6, balls: [[0, 4, 0, 1.2, 1.1], [0.95, 3.1, 0.3, 0.95, 0.75], [-0.95, 3.2, 0.1, 0.98, 0.78], [0, 2.9, 0.95, 0.86, 0.65]] }),
  peuplier: () => broad({ h: 1.5, r: 0.17, bend: 0.05, m: 23, k: 0.46, roots: 4, balls: [[0, 6.3, 0, 0.42, 0.85], [0.08, 5.1, 0.05, 0.62, 0.95], [-0.05, 3.9, 0, 0.74, 0.95], [0.04, 2.75, 0, 0.76, 0.85]] }),
  saule: () => broad({ h: 1.9, r: 0.3, bend: 0.4, m: 17, k: 0.58, balls: [[0, 3.75, 0, 1.35, 0.75], [0.95, 3.35, 0.2, 0.85, 0.55], [-0.95, 3.4, 0.1, 0.9, 0.58]], extra: (c) => { for (let j = 0; j < 34; j++) { const a = j * 2.39996, d = 1.05 + 0.85 * ((j * 0.37) % 1), o = V(Math.cos(a), 0, Math.sin(a)), l = rnd(1, 1.5), y = 3.75 - (d - 1) * 0.55, s = V(-o.z, 0, o.x).multiplyScalar(0.55); c.card(V(o.x * d * 1.05, y - l * 0.92, o.z * d * 1.05), s, V(o.x * 0.12, -l, o.z * 0.12), V(o.x * 0.8, 0.55, o.z * 0.8).normalize(), 0.34 + 0.4 * rnd(), 'saule'); } } }),
  geant: () => broad({ h: 3.6, r: 0.72, bend: 0.5, m: 19, k: 1.02, roots: 7, balls: [[0, 7.6, 0, 2.4, 1.5], [2.3, 6.2, 0.5, 1.75, 1.15], [-2.25, 6.4, 0.3, 1.8, 1.2], [0.4, 5.8, 2.1, 1.6, 1.05], [-0.3, 6.5, -2.1, 1.7, 1.2]] }),
  sapin: () => needle({ h: 6, r: 0.2, wide: 1.95, tiers: 9, from: 0.95 }),
  pin: () => needle({ h: 5.2, r: 0.19, wide: 1.6, tiers: 7, from: 1.45, droop: 0.26, n: 8 }),
  buisson: () => { const c = new Crown(), mid = V(0, 0.1, 0); for (const [x, y, z, a, b] of [[0, 0.5, 0, 0.55, 0.45], [0.48, 0.34, 0.12, 0.42, 0.34], [-0.42, 0.36, 0.2, 0.44, 0.35], [0.05, 0.3, 0.45, 0.4, 0.3]]) c.puff(x, y, z, a, b, 13, 0.31, mid, 0.95, 0); return { c }; },
  fleuri: () => { const o = MAKE.buisson(); blossom(17, 0.17)(o.c, null, { mid: V(0, 0.1, 0) }); return o; },
};
/** [ombre, milieu, lumière] de chaque essence : des verts frais, tous différents, jamais fluo. */
const TONES = {
  chene: ['#173f45', '#3b7a5a', '#a3c67c'], hetre: ['#1c4a49', '#4f9163', '#bcd488'], bouleau: ['#2f6155', '#79ab68', '#dbe09a'], pommier: ['#245349', '#5f9a5a', '#c3d582'], cerisier: ['#5c4a63', '#b07a92', '#f3c9cf'], erable: ['#6a4038', '#c4793f', '#f3c36c'], peuplier: ['#2a5b4e', '#6ea361', '#d3dc8c'], saule: ['#2b5f5a', '#6fa777', '#cfdf9b'], geant: ['#163a44', '#397358', '#9cc07a'], sapin: ['#123743', '#2c6660', '#84b08c'], pin: ['#173f42', '#3d7a5e', '#a5bf83'], buisson: ['#1f4f4b', '#4b8c5f', '#aacb7e'], fleuri: ['#235049', '#54925f', '#b2cc80'],
};
const PETALS = { cerisier: ['#d88ea6', '#f7c6d2', '#fff1f0'], pommier: ['#c23f3f', '#e2604a', '#ffb27c'], fleuri: ['#8d78c9', '#b9a6ee', '#f0e6ff'], rosier: ['#c9527a', '#f08fa8', '#ffe0e0'], baies: ['#a5333f', '#d9504a', '#ffb08a'] };
const mats = {}; const leaf = (key, pal, wind) => (mats[key] ||= foliage('feuillage', pal, wind, true));
/** Matières d'une essence, à la place des anciennes. */
export const toneOf = (m, kind) => (m === 'Couronne' ? leaf('c' + kind, TONES[kind] || TONES.fleuri, 0.07) : m === 'Petales' ? leaf('p' + kind, PETALS[kind] || PETALS.fleuri, 0.07) : null);
/** Range chaque arbre dans la réserve de modèles, sous le nom « a_essence ». */
export function grow() {
  for (const [k, f] of Object.entries(MAKE)) for (lite of [0, 1]) { const id = (lite ? 'b_' : 'a_') + k; if (FLORA[id]) continue; seed = k.length * 31 + k.charCodeAt(0) * 7; const { w, c } = f(); FLORA[id] = [...(w ? [{ g: w.done(), m: k === 'bouleau' ? 'Bark_DeadTree' : 'Bark_NormalTree' }] : []), { g: c.done(), m: 'Couronne' }, ...(c.fl ? [{ g: c.fl.done(), m: 'Petales' }] : [])]; }
}
grow();
