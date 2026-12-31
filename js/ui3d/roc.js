// Les rochers du jeu, taillés ici (idée de Romain : ce sont des formes géométriques). Un bloc = des plans de coupe ; chaque arête est ensuite rabotée,
// ce qui lui donne un fin chanfrein clair, comme une pierre peinte. Aucun modèle extérieur. Unités : mètres.
import * as T from '../vendor/three.module.min.js';
import { hash, lerp, clamp } from './light.js';

const TAU = Math.PI * 2, V = (x, y, z) => new T.Vector3(x, y, z), SUN = V(-0.52, 0.8, 0.3).normalize();

/** Garde la partie d'un polygone qui se trouve derrière un plan. */
function clip(poly, n, d) {
  const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], p = n.dot(a) - d, q = n.dot(b) - d; if (p <= 1e-6) out.push(a); if ((p > 1e-6) !== (q > 1e-6)) out.push(a.clone().lerp(b, p / (p - q))); } return out;
}
/** Les faces du solide limité par ces plans. */
function solid(planes) {
  const faces = []; for (const [i, { n, d, edge }] of planes.entries()) { const u = (Math.abs(n.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0)).cross(n).normalize(), v = n.clone().cross(u), c = n.clone().multiplyScalar(d); let poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => c.clone().addScaledVector(u, a * 9).addScaledVector(v, b * 9)); for (const [j, q] of planes.entries()) if (j !== i && poly.length > 2) poly = clip(poly, q.n, q.d); if (poly.length > 2) faces.push({ n, d, edge, poly }); } return faces;
}
const kept = new Map();
/** Un bloc dans un cube de rayon 1. top : largeur du sommet (1 = droit, 0 = pointu) ; cut : nombre de coupes du tour ; bevel : largeur du chanfrein. */
export function block(seed, { top = 0.7, cut = 7, bevel = 0.045, crown = 3 } = {}) {
  const key = [seed, top, cut, bevel, crown].join(), old = kept.get(key); if (old) return old;
  const R = (k) => hash(seed * 1.37 + k * 2.71, 8.3 + k), P = [{ n: V(0, -1, 0), d: 1 }, { n: V((R(1) - 0.5) * 0.5, 1, (R(2) - 0.5) * 0.5 + 0.08).normalize(), d: 0.94 }], slope = (1 - top) * 0.62;
  for (let i = 0; i < cut; i++) { const a = (i + (R(i + 3) - 0.5) * 0.75) / cut * TAU, n = V(Math.sin(a), slope * (0.45 + R(i + 20) * 1.1), Math.cos(a)).normalize(); P.push({ n, d: 0.8 + R(i + 40) * 0.17 }); }
  for (let i = 0; i < crown; i++) { const a = (i + R(i + 60)) / crown * TAU + 0.6, n = V(Math.sin(a), 0.75 + R(i + 70) * 0.7, Math.cos(a)).normalize(); P.push({ n, d: lerp(0.8, 0.98, R(i + 80)) }); }
  // Les arêtes : deux faces qui partagent deux sommets
  const F = solid(P), same = (a, b) => a.distanceToSquared(b) < 1e-6, extra = [];
  if (bevel) for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { const s = F[i].poly.filter((p) => F[j].poly.some((q) => same(p, q))), k = F[i].n.dot(F[j].n); if (s.length < 2 || k > 0.93 || (F[i].n.y < -0.9 || F[j].n.y < -0.9)) continue; const n = F[i].n.clone().add(F[j].n).normalize(); extra.push({ n, d: n.dot(s[0]) - bevel * (0.6 + R(i * 7 + j) * 0.8), edge: true }); }
  const out = solid([...F, ...extra]); kept.set(key, out); return out;
}
/** Le bloc en géométrie prête pour les matières peintes : normales franches, couleur au sommet (clair sur les arêtes, sombre au pied). */
export function stone(w, h, d, seed, opt) {
  const p = [], N = [], C = [], uv = []; for (const { n, poly, edge } of block(seed, opt)) { const m = V(n.x / w, n.y / h, n.z / d).normalize(), tone = (edge ? 1.24 : 0.9 + hash(n.x * 5 + seed, n.z * 7) * 0.16); for (let i = 1; i < poly.length - 1; i++) for (const q of [poly[0], poly[i], poly[i + 1]]) { p.push(q.x * w, q.y * h, q.z * d); N.push(m.x, m.y, m.z); const c = tone * lerp(0.74, 1, clamp((q.y + 1) / 1.1)); C.push(c, c, c); uv.push(0, 0); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g;
}
/** Clarté d'une face pour les trois tons des bois (bois.js). */
export const shade = (n, w, h, d, edge, k = 0) => { const m = V(n.x / w, n.y / h, n.z / d).normalize(), t = clamp((m.dot(SUN) + 0.5) / 1.5); return clamp(0.05 + 0.72 * t * t * (3 - 2 * t) + (edge ? 0.2 : 0) + k); };
