// Les arbres du jeu, dessinés ici (demande de Romain : mieux dessinés, pas plus réalistes).
// Une couronne = des bouquets pleins qui se recouvrent, sombres dans leurs creux, avec de vraies feuilles sur les bords. Trois tons nets, comme trois passages de pinceau.
// Tout tient en une seule matière et un seul dessin par arbre : feuilles, bois et fleurs. Planche : art3d/feuilles.webp (tools/feuilles.py). Unités : mètres.
import * as T from '../vendor/three.module.min.js';
import { FLORA, inked } from './models.js';
import { hash, lerp, clamp } from './light.js';
import { block, shade, stone } from './roc.js';

const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), EYE = V(0, 0.8, 0.6), SUN = V(-0.52, 0.8, 0.3).normalize();
let seed = 1, thin = 0; const rnd = (a = 0, b = 1) => { seed += 1.618; return a + hash(seed, 4.7) * (b - a); };
const TUFT = [[0.5, 0], [0.75, 0], [0.5, 0.5]], ramp = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const BALL = [1, 2].map((d) => { const g = new T.IcosahedronGeometry(1, d), p = g.attributes.position, m = new Map(), v = [], ix = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((q) => q.toFixed(3)).join(); if (!m.has(k)) { m.set(k, v.length); v.push(V(p.getX(i), p.getY(i), p.getZ(i))); } ix.push(m.get(k)); } return { v, ix }; });

/** Tout un arbre dans une seule géométrie. li : clarté de 0 à 1. so : 0 feuille, 1 bois, 2 fleur. */
class Plant {
  constructor() { this.p = []; this.u = []; this.li = []; this.so = []; this.sw = []; this.i = []; }
  dot(p, u, v, li, so = 0, sway = 1) { this.p.push(p.x, p.y, p.z); this.u.push(u, v); this.li.push(clamp(li)); this.so.push(so); this.sw.push(sway); return this.p.length / 3 - 1; }
  /** Une touffe : c = pied, up = vers le bout, side = largeur. */
  tuft(c, up, side, li, tip, so = 0) {
    const [u, v] = TUFT[Math.floor(rnd(0, 2.99))], e = 0.004, q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([a, b]) => this.dot(V(c.x + side.x * a + up.x * b, c.y + side.y * a + up.y * b, c.z + side.z * a + up.z * b), u + e + (a + 1) / 2 * (0.25 - 2 * e), v + 0.5 - e - b * (0.5 - 2 * e), b ? tip : li, so));
    this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  /** La couronne : balls = [x, y, z, rayon, hauteur]. */
  crown(balls, { leaf = 0.34, flowers = 0, droop = 0 } = {}) {
    const L = balls.map(([x, y, z, r, h]) => ({ c: V(x, y, z), r, h })), top = Math.max(...L.map((b) => b.c.y + b.h)), low = Math.min(...L.map((b) => b.c.y - b.h));
    /** Distance à un bouquet : 1 sur sa peau. */
    const near = (p, b) => Math.hypot((p.x - b.c.x) / b.r, (p.y - b.c.y) / b.h, (p.z - b.c.z) / b.r);
    const light = (p, d, me) => { let dark = 0; for (const b of L) if (b !== me) dark = Math.max(dark, 1 - ramp(0.98, 1.42, near(p, b)) - (p.y > b.c.y + b.h * 0.55 ? 0.35 : 0)); return (0.1 + 0.42 * ramp(-0.7, 1, d.dot(SUN)) + 0.22 * (p.y - low) / (top - low)) * (1 - 0.66 * Math.max(0, dark)); };
    for (const b of L) {
      const { v, ix } = BALL[thin ? 0 : 1], turn = rnd(0, TAU), at = [], hid = [];
      for (const q of v) {
        const a = Math.atan2(q.z, q.x), bump = 1 + 0.09 * Math.sin(a * 3 + turn) + 0.07 * Math.sin(q.y * 5 + a * 2 + turn * 2), y = q.y < 0 ? q.y * 0.72 : q.y, p = V(b.c.x + q.x * b.r * bump, b.c.y + y * b.h * bump, b.c.z + q.z * b.r * bump), k = Math.acos(clamp(q.y, -1, 1)) / Math.PI * 0.49;
        hid.push(L.some((o) => o !== b && near(p, o) < 0.86)); at.push(this.dot(p, 0.25 + Math.cos(a + turn) * k * 0.5, 0.5 + Math.sin(a + turn) * k, light(p, q, b)));
      }
      for (let i = 0; i < ix.length; i += 3) if (!(hid[ix[i]] && hid[ix[i + 1]] && hid[ix[i + 2]])) this.i.push(at[ix[i]], at[ix[i + 1]], at[ix[i + 2]]);
      // Le bord : des touffes qui dépassent, tournées vers la caméra, plus serrées en bas où elles retombent
      const n = Math.max(6, Math.round((thin ? 5 : 8.5) * b.r / (leaf * 1.5) * 1.5)), R = V(1, 0, 0), U = V(0, 0.6, -0.8), size = leaf * (thin ? 1.45 : 1);
      for (let j = 0; j < n; j++) {
        const t = (j + rnd(-0.25, 0.25)) / n * TAU, d = R.clone().multiplyScalar(Math.cos(t)).addScaledVector(U, Math.sin(t)), p = V(b.c.x + d.x * b.r * 0.86, b.c.y + (d.y < 0 ? 0.72 : 1) * d.y * b.h * 0.86, b.c.z + d.z * b.r * 0.86); if (L.some((o) => o !== b && near(p, o) < 0.92)) continue;
        const k = size * rnd(0.85, 1.2), up = d.clone().add(V(0, -0.12 - droop, 0)).normalize().multiplyScalar(k * 1.5), side = V().crossVectors(EYE, up).normalize().multiplyScalar(-k), l = light(p, d.clone().multiplyScalar(0.75).addScaledVector(EYE, 0.5).normalize(), b); this.tuft(p, up, side, l * 0.9, l + 0.07);
      }
      // Quelques touffes sur la face visible, posées comme des tuiles : elles cassent la rondeur
      for (let j = 0; j < (thin ? 2 : Math.round(5 * b.r / leaf * 0.4) + 2); j++) {
        const a = rnd(0, TAU), q = Math.sqrt(rnd(0.05, 0.72)), d = EYE.clone().multiplyScalar(Math.sqrt(1 - q * q)).addScaledVector(R, Math.cos(a) * q).addScaledVector(U, Math.sin(a) * q), p = V(b.c.x + d.x * b.r * 1.02, b.c.y + d.y * b.h * 1.02, b.c.z + d.z * b.r * 1.02); if (L.some((o) => o !== b && near(p, o) < 1)) continue;
        const k = size * rnd(0.75, 1), down = V(d.x, d.y - 1.15, d.z).addScaledVector(d, -d.dot(V(d.x, d.y - 1.15, d.z)) * 0.72).normalize().multiplyScalar(k * 1.35), side = V().crossVectors(d, down).normalize().multiplyScalar(-k), l = light(p, d, b); this.tuft(p.addScaledVector(down, -0.35), down, side, l + 0.02, l + 0.1);
      }
      for (let j = 0; j < Math.round(flowers * b.r * (thin ? 0.4 : 1)); j++) { const a = rnd(0, TAU), q = Math.sqrt(rnd(0, 0.8)), d = EYE.clone().multiplyScalar(Math.sqrt(1 - q * q)).addScaledVector(R, Math.cos(a) * q).addScaledVector(U, Math.sin(a) * q), p = V(b.c.x + d.x * b.r * 1.07, b.c.y + d.y * b.h * 1.07, b.c.z + d.z * b.r * 1.07); if (!L.some((o) => o !== b && near(p, o) < 1)) this.bud(p, leaf * rnd(0.2, 0.3), light(p, d, b)); }
    }
    return this;
  }
  /** Une petite fleur ou un fruit : une boule de six faces. */
  bud(c, r, l) { const q = [V(0, 1, 0), V(1, 0, 0), V(0, 0, 1), V(-1, 0, 0), V(0, 0, -1), V(0, -1, 0)].map((d) => this.dot(c.clone().addScaledVector(d, r), 0.77, 0.6, 0.45 + 0.4 * d.dot(SUN) + l * 0.2, 2)); for (const [a, b, d] of [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]]) this.i.push(q[a], q[b], q[d]); }
  /** Bois : un tube qui s'affine. flare : évasement au pied, avec ses racines. */
  tube(pts, r0, r1, { n = thin ? 5 : 9, m = thin ? 3 : 7, flare = 0, shade = 99 } = {}) {
    const cv = new T.CatmullRomCurve3(pts), F = cv.computeFrenetFrames(m), base = this.p.length / 3, s0 = rnd(0, 9);
    for (let j = 0; j <= m; j++) { const t = j / m, c = cv.getPointAt(t), r = lerp(r0, r1, t ** 0.8); for (let q = 0; q <= n; q++) { const a = q / n * TAU, w = r * (1 + 0.06 * Math.sin(a * 2 + t * 4 + s0) + flare * Math.exp(-t * 6.5) * (0.75 + 0.7 * Math.max(0, Math.sin(a * 5 + s0)))), d = F.normals[j].clone().multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[j], Math.sin(a)), p = c.clone().addScaledVector(d, w); this.dot(p, 0.755 + (q / n) * 0.235, 0.51 + (t * 0.48), 0.12 + 0.72 * ramp(-0.8, 0.95, d.dot(SUN)) - 0.5 * ramp(shade - 1.1, shade, p.y) + 0.1 * (1 - t), 1, p.y > 1 ? 0.6 : 0); } }
    for (let j = 0; j < m; j++) for (let q = 0; q < n; q++) { const a = base + j * (n + 1) + q, b = a + n + 1; this.i.push(a, a + 1, b, b, a + 1, b + 1); }
    return this;
  }
  /** Sapin : des jupes de branches qui retombent en pointes, l'ombre de l'étage du dessus sur chacune. */
  skirts({ h, from, wide, tiers, points = 11, tip = 0.1 }) {
    for (let t = 0; t < tiers; t++) {
      const q = t / (tiers - 1), r = lerp(wide, wide * 0.24, q ** 0.9), y1 = lerp(from, h * 0.86, q ** 0.92), tall = lerp(1.5, 0.85, q) * h / 6.6, n = thin ? 7 : Math.max(7, Math.round(points * (1 - q * 0.35))), a0 = t * 1.9 + rnd(0, 1), R = thin ? 2 : 4, S = n * 2, base = this.p.length / 3;
      for (let j = 0; j <= R; j++) { const k = j / R; for (let i = 0; i <= S; i++) { const out = i % 2, a = a0 + i / S * TAU, big = 1 + 0.1 * Math.sin(((i >> 1) % n) * 2.4 + t), rr = r * (0.06 + 0.94 * k ** 0.92) * lerp(1, out ? 1.1 * big : 0.76, k * k), y = y1 + tall * (1 - k ** 0.72) - (out ? tip * 2.2 * k ** 3 : -0.05 * k) * (0.7 + r * 0.4), d = V(Math.cos(a) * 0.62, 0.78, Math.sin(a) * 0.62), l = 0.02 + 0.3 * ramp(-0.5, 1, d.dot(SUN)) + 0.12 * q + 0.52 * (k - 0.3) * (t < tiers - 1 ? 1 : 0.4) + (out ? 0.1 * k : -0.16 * k), rad = 0.1 + 0.38 * k; this.dot(V(Math.cos(a) * rr, y, Math.sin(a) * rr), 0.25 + Math.cos(a) * rad * 0.5, 0.5 + Math.sin(a) * rad, l, 0, 0.5 + k * 0.5); } }
      for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = base + j * (S + 1) + i, b = a + S + 1; this.i.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    return this;
  }
  /** Un bloc taillé (roc.js) : une face, un ton ; arêtes claires, pied sombre, mousse posée à plat sur le dessus. lean : penché. */
  boulder(x, y, z, r, h, { d = r * 0.86, turn = rnd(0, TAU), lean = 0, moss = 0, ...o } = {}) {
    const k = Math.floor(rnd(1, 900)), M = new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(lean, turn, lean * 0.6, 'YXZ')), V(r, h, d)), Q = new T.Matrix3().getNormalMatrix(M);
    for (const { n, poly, edge } of block(k, thin ? { ...o, bevel: 0 } : o)) { const m = n.clone().applyMatrix3(Q).normalize(), l = shade(m, 1, 1, 1, edge, rnd(-0.05, 0.05)), P = poly.map((q) => q.clone().applyMatrix4(M)), g = moss && m.y > 0.8 && !edge, ids = P.map((q) => this.dot(q, 0.76, 0.75, g ? 0.42 + m.dot(SUN) * 0.3 : l * lerp(0.55, 1, ramp(-0.1, 0.55, q.y)), g ? 2 : 0, 0)); for (let i = 1; i < ids.length - 1; i++) this.i.push(ids[0], ids[i], ids[i + 1]); }
    return this;
  }
  done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('li', new T.Uint8BufferAttribute(this.li.map((v) => v * 255), 1, true)); g.setAttribute('so', new T.Uint8BufferAttribute(this.so, 1)); g.setAttribute('sw', new T.Uint8BufferAttribute(this.sw.map((v) => v * 255), 1, true)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
/** Un feuillu : un tronc souple, quelques branches qui entrent dans les bouquets, la couronne. */
function broad({ h, r, bend = 0.25, balls, arms = 3, flare = 0.8, ...o }) {
  const w = new Plant(), fork = V(bend, h, bend * 0.3), low = Math.min(...balls.map((b) => b[1] - b[4] * 0.6));
  w.crown(balls, o).tube([V(0, -0.2, 0), V(-bend * 0.35, h * 0.36, 0.04), V(bend * 0.45, h * 0.72, 0.02), fork], r, r * 0.6, { flare, shade: low + 0.75 });
  if (!thin) for (const b of balls.slice(1, 1 + arms)) w.tube([fork.clone().add(V(0, -h * 0.2, 0)), V(lerp(fork.x, b[0], 0.5), lerp(h * 0.9, b[1], 0.5), lerp(fork.z, b[2], 0.5)), V(b[0] * 0.85, b[1], b[2] * 0.85)], r * 0.46, r * 0.2, { n: 6, m: 4, shade: low + 0.6 });
  return w.done();
}
const j = (v, k = 0.12) => v + rnd(-k, k);
/** Une silhouette par essence. */
const DRAW = {
  chene: () => broad({ h: 1.9, r: 0.27, bend: rnd(-0.3, 0.3), balls: [[j(0), 4.15, -0.25, 1.35, 1.15], [1.25, j(3.2), 0.15, 1.05, 0.85], [-1.25, j(3.3), 0.1, 1.08, 0.88], [j(0.15, 0.3), 2.85, 0.95, 0.98, 0.76], [j(0.75), 4, 0.35, 0.85, 0.75], [j(-0.7), 3.95, 0.45, 0.85, 0.72]] }),
  hetre: () => broad({ h: 2.1, r: 0.21, bend: rnd(-0.2, 0.2), balls: [[j(0), 5.1, -0.15, 1, 1.05], [0.78, j(3.95), 0.1, 0.92, 0.88], [-0.78, j(4.1), 0, 0.92, 0.9], [j(0, 0.2), 3.2, 0.55, 0.88, 0.75], [j(0.2, 0.3), 4.45, 0.55, 0.78, 0.7]] }),
  bouleau: () => broad({ h: 2.7, r: 0.125, bend: rnd(0.15, 0.35), arms: 2, flare: 0.4, leaf: 0.27, balls: [[j(0.2), 5.2, 0, 0.72, 0.82], [0.68, j(4.3), 0.15, 0.66, 0.62], [-0.45, j(4.35), 0, 0.68, 0.66], [j(0.15), 3.6, 0.4, 0.62, 0.52]] }),
  pommier: () => broad({ h: 1.3, r: 0.19, bend: rnd(-0.35, 0.35), flowers: 7, leaf: 0.3, balls: [[j(0), 2.95, -0.1, 1.08, 0.88], [0.9, j(2.35), 0.15, 0.8, 0.64], [-0.88, j(2.4), 0.1, 0.82, 0.66], [j(0, 0.2), 2.15, 0.7, 0.75, 0.56]] }),
  cerisier: () => broad({ h: 1.6, r: 0.2, bend: rnd(-0.4, -0.2), flowers: 5, leaf: 0.3, balls: [[j(0), 3.55, -0.2, 1.2, 0.85], [1.2, j(2.95), 0.1, 0.92, 0.62], [-1.15, j(3.05), 0.1, 0.95, 0.66], [j(0.1, 0.3), 2.65, 0.85, 0.85, 0.56], [j(0.4), 3.45, 0.55, 0.75, 0.55]] }),
  erable: () => broad({ h: 1.8, r: 0.21, bend: rnd(-0.2, 0.2), balls: [[j(0), 4.3, -0.15, 1.05, 1.1], [0.88, j(3.25), 0.15, 0.9, 0.76], [-0.88, j(3.35), 0.1, 0.9, 0.78], [j(0, 0.2), 2.85, 0.65, 0.82, 0.64]] }),
  peuplier: () => broad({ h: 1.5, r: 0.16, bend: 0.05, arms: 0, leaf: 0.28, balls: [[0, 6.1, 0, 0.5, 0.95], [j(0.1), 5.05, 0.05, 0.68, 0.9], [j(-0.08), 3.95, 0.05, 0.8, 0.92], [j(0.05), 2.85, 0.1, 0.78, 0.8]] }),
  saule: () => broad({ h: 1.9, r: 0.27, bend: rnd(0.25, 0.45), droop: 0.9, leaf: 0.32, balls: [[0, 4, -0.1, 1.2, 0.85], [1.2, 3.1, 0.1, 0.72, 1.05], [-1.2, 3.15, 0.05, 0.74, 1.05], [0.55, 2.85, 0.85, 0.68, 0.95], [-0.5, 2.85, 0.9, 0.68, 0.95], [0.9, 3.35, -0.8, 0.7, 0.9], [-0.9, 3.35, -0.8, 0.7, 0.9]] }),
  geant: () => broad({ h: 3.4, r: 0.62, bend: 0.5, arms: 4, flare: 1.1, leaf: 0.5, balls: [[0, 7.5, -0.4, 2.2, 1.7], [2.1, 6, 0.2, 1.7, 1.25], [-2.1, 6.2, 0.2, 1.75, 1.3], [0.2, 5.2, 1.6, 1.55, 1.1], [1.1, 7.1, 0.8, 1.35, 1.05], [-1.2, 7.1, 0.8, 1.3, 1.05]] }),
  sapin: () => new Plant().skirts({ h: 6.4, from: 0.75, wide: 1.95, tiers: 6 }).tube([V(0, -0.2, 0), V(0.03, 0.8, 0), V(0, 2.4, 0)], 0.2, 0.12, { flare: 0.6, shade: 1.5 }).done(),
  pin: () => new Plant().skirts({ h: 6.2, from: 1.7, wide: 1.5, tiers: 5, points: 9 }).tube([V(0, -0.2, 0), V(0.1, 1.2, 0), V(0, 3, 0)], 0.19, 0.12, { flare: 0.6, shade: 2.3 }).done(),
// Quatre familles de rochers : le bloc et ses éclats, les dalles empilées, l'aiguille, l'éboulis
  roc: () => new Plant().boulder(0, 0.5, 0, 1.12, 0.95, { moss: 1, top: 0.55 }).boulder(rnd(0.9, 1.08), 0.16, 0.42, 0.52, 0.46, { lean: 0.15 }).boulder(rnd(-1.08, -0.94), 0.12, 0.45, 0.4, 0.34).boulder(0.35, 0.05, 0.98, 0.22, 0.18).done(),
  dalle: () => new Plant().boulder(0, 0.14, 0, 1.22, 0.3, { top: 0.9, cut: 8 }).boulder(rnd(-0.2, 0.1), 0.58, -0.08, 0.98, 0.24, { top: 0.92, cut: 7, lean: 0.05 }).boulder(rnd(0.05, 0.25), 0.94, -0.12, 0.68, 0.2, { top: 0.9, cut: 6, moss: 1, lean: -0.06 }).boulder(-1.02, 0.06, 0.62, 0.3, 0.2).done(),
  aiguille: () => new Plant().boulder(0, 0.85, -0.05, 0.6, 1.5, { top: 0.35, cut: 6, crown: 4, d: 0.55, lean: 0.08 }).boulder(0.62, 0.42, 0.12, 0.44, 0.8, { top: 0.4, cut: 6, crown: 4, d: 0.42, lean: 0.16 }).boulder(-0.6, 0.2, 0.25, 0.46, 0.46, { moss: 1 }).boulder(0.2, 0.06, 0.72, 0.26, 0.2).done(),
  eboulis: () => new Plant().boulder(-0.35, 0.34, -0.1, 0.78, 0.6, { moss: 1, lean: 0.12 }).boulder(0.62, 0.26, 0.06, 0.6, 0.5, { lean: -0.14 }).boulder(0.1, 0.12, 0.68, 0.42, 0.32).boulder(-0.95, 0.08, 0.55, 0.3, 0.24).boulder(1.12, 0.04, 0.55, 0.22, 0.17).done(),
  buisson: () => new Plant().crown([[0, 0.5, -0.08, 0.6, 0.56], [0.5, 0.32, 0.12, 0.44, 0.4], [-0.48, 0.34, 0.1, 0.46, 0.42], [0.06, 0.26, 0.4, 0.42, 0.34]], { leaf: 0.2 }).done(),
  fleuri: () => new Plant().crown([[0, 0.48, -0.06, 0.58, 0.54], [0.46, 0.3, 0.12, 0.44, 0.38], [-0.44, 0.32, 0.14, 0.44, 0.4]], { leaf: 0.2, flowers: 26 }).done(),
};
/** [ombre, ton, lumière] des feuilles, puis des fleurs. Chaleur de l'image de Romain : ombres bleu canard, vert franc, lumière jaune-vert ; roche lavande. */
const BOIS = ['#3a2a38', '#6a4a45', '#a87d60'], TONES = {
  chene: ['#1b4a50', '#3a7756', '#97b355'], hetre: ['#1f5150', '#498757', '#b5c55d'], bouleau: ['#35695a', '#74a258', '#d0d472'], pommier: ['#29604f', '#5b9850', '#c0cc5c', '#a8323a', '#d9503f', '#ffa070'], cerisier: ['#84527a', '#cd8aa6', '#fbd0cf', '#d58aa5', '#f6c4d0', '#fff0ef'],
  erable: ['#7d4339', '#cf7a3e', '#f6bd66'], peuplier: ['#286150', '#5c9a50', '#bccb5e'], saule: ['#275f58', '#5a9a63', '#b5cb70'], geant: ['#1a464e', '#377056', '#8fae55'], sapin: ['#17434e', '#2f7063', '#7aa968'], pin: ['#1e4f4c', '#417d5a', '#99b85e'], roc: ['#474c78', '#7274a2', '#b3aecd', '#2f6350', '#5c9356', '#a9bd5e'],
  buisson: ['#235a4c', '#4d8a50', '#b0c156'], hortensia: ['#235a4c', '#4d8a50', '#b0c156', '#6f64b8', '#a295e2', '#e6deff'], rosier: ['#235a4c', '#4d8a50', '#b0c156', '#b8456c', '#ea819d', '#ffdadc'], baies: ['#2a5c4a', '#588d4d', '#b8c058', '#9c2f3a', '#d44a48', '#ffa585'], bruyere: ['#2f5a56', '#55805f', '#a3b472', '#8a5aa0', '#bd8ccb', '#efd6f2'] };
export const ROCS = ['roc', 'eboulis', 'dalle', 'roc', 'eboulis', 'aiguille', 'dalle'];
const mats = {};
export const toneOf = (kind) => { const l = TONES[kind] || TONES.buisson; return (mats[TONES[kind] ? kind : 'buisson'] ||= inked('feuilles', [...l.slice(0, 3), ...(kind === 'bouleau' ? ['#5d5964', '#b9b3ae', '#f4efe2'] : BOIS), ...(l.length > 3 ? l.slice(3) : l.slice(0, 3))])); };
/** Noms : d_essence_0 et _1 (deux tirages), puis l_… en version légère pour le fond des bois. */
export const nameOf = (kind, v = 0, far = false) => `${far ? 'l_' : 'd_'}${kind}_${v}`;
for (const [k, f] of Object.entries(DRAW)) for (const v of [0, 1]) for (thin of [0, 1]) { seed = k.length * 31 + k.charCodeAt(0) * 7 + v * 57; FLORA[nameOf(k, v, !!thin)] = [{ g: f(), m: 'Dessin' }]; }
thin = 0;
// Les rochers des gués, du décor et des sorts sont taillés de la même façon
[[1.55, 1.1, 1.45, 11], [1.5, 0.95, 1.22, 27], [1.65, 1.15, 1.6, 43]].forEach(([w, h, d, k], i) => { FLORA[`Rock_Medium_${i + 1}`] = [{ g: stone(w, h, d, k, { top: 0.6 }).translate(0, h * 0.8, 0), m: 'Rocks_Diffuse' }]; });
