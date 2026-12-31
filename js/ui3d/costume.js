// Le costume du héros, d'après ses illustrations : mèches en bataille, pèlerine et capuche tombée, manteau ouvert, sacoche, lanterne.
// Tout est cousu sur le même squelette que les tenues ; les cotes sont celles de la pose de base (bras à l'horizontale).
import * as T from '../vendor/three.module.min.js';
import { hash, lerp, smooth } from './light.js';

export const rnd = (k) => hash(k, 3.7), V = (x, y, z) => new T.Vector3(x, y, z), TAU = Math.PI * 2;
/** Assemble des morceaux { p, n, c, i, s } en une seule géométrie. s(x, y, z) → [[os, poids], …] */
export function sew(parts, bone) {
  const P = [], N = [], C = [], J = [], W = [], I = [];
  for (const q of parts) { const at = P.length / 3; for (let k = 0; k < q.p.length; k++) { const v = q.p[k], n = q.n[k], c = q.c(v, k); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); C.push(c.r, c.g, c.b); const s = q.s(v); for (let j = 0; j < 4; j++) { J.push(s[j] ? bone(s[j][0]) : 0); W.push(s[j] ? s[j][1] : 0); } } for (const i of q.i) I.push(at + i); }
  const g = new T.BufferGeometry(), a = (n, v, k, X = Float32Array) => g.setAttribute(n, new T.BufferAttribute(new X(v), k)); a('position', P, 3); a('normal', N, 3); a('color', C, 3); a('skinIndex', J, 4, Uint8Array); a('skinWeight', W, 4); g.setIndex(I); return g;
}
/** Nappe tendue sur une grille u, v. */
export function sheet(nu, nv, f, c, s) { const p = [], i = [], uv = []; for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) { p.push(f(a / nu, b / nv)); uv.push([a / nu, b / nv]); if (a < nu && b < nv) { const k = b * (nu + 1) + a; i.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2); } }
  const g = new T.BufferGeometry().setFromPoints(p); g.setIndex(i); g.computeVertexNormals(); const N = g.attributes.normal, n = p.map((_, k) => V(0, 0, 0).fromBufferAttribute(N, k)); return { p, n, i, s, c: (v, k) => c(...uv[k], v) }; }
export function solid(g, c, s, m) { if (m) g.applyMatrix4(m); g.computeVertexNormals?.(); const A = g.attributes, p = [], n = []; for (let k = 0; k < A.position.count; k++) { p.push(V(0, 0, 0).fromBufferAttribute(A.position, k)); n.push(V(0, 0, 0).fromBufferAttribute(A.normal, k)); } return { p, n, i: g.index ? [...g.index.array] : p.map((_, k) => k), c: typeof c === 'function' ? c : () => c, s }; }
export const put = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(1, 1, 1));
export const col = (c, k = 1) => new T.Color(c).multiplyScalar(k), mix = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k);

/** Une mèche : un ruban effilé et bombé qui part du crâne et retombe. */
function lock(d, len, wide, drop, side, tint) {
  const c0 = V(0, 1.735, -0.012), p0 = c0.clone().add(V(d.x * 0.098, d.y * 0.098, d.z * 0.112)), nv = 6, nu = 4, path = [], dir = V(d.x * d.y, d.y * d.y - 1, d.z * d.y).normalize().addScaledVector(d, 0.62).add(V(side * 0.45 * Math.abs(d.z) + 0.001, 0, -side * 0.45 * d.x)).normalize(), p = p0.clone();
  for (let k = 0; k <= nv; k++) { path.push(p.clone()); dir.y -= drop * 0.13; dir.normalize(); p.addScaledVector(dir, len / nv); const q = p.clone().sub(c0), r = Math.hypot(q.x / 0.104, q.y / 0.108, q.z / 0.122); if (r < 1) p.copy(c0).add(q.multiplyScalar(1 / r)); }
  return sheet(nu, nv, (u, v) => { const k = Math.round(v * nv), a = path[k], t = (path[Math.min(nv, k + 1)].clone().sub(path[Math.max(0, k - 1)])).normalize(), out = a.clone().sub(c0).normalize(), x = t.clone().cross(out).normalize(), w = wide * (v < 0.3 ? lerp(0.75, 1, v / 0.3) : (1 - (v - 0.3) / 0.7) ** 0.8) + 0.0008, e = u * 2 - 1; return a.clone().addScaledVector(x, e * w).addScaledVector(out, (1 - e * e) * w * 0.55); }, (u, v) => mix(col(tint, 0.62), col(tint, 1.75), smooth(0, 0.9, v) * 0.75 + (u > 0.35 && u < 0.6 ? 0.18 : 0)), () => [['Head', 1]]);
}
export function hairdo(tint, bone) {
  const L = []; const add = (th, ph, len, w, drop, side) => L.push(lock(V(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)), len, w, drop, side, tint));
  for (let k = 0; k < 9; k++) { const t = k / 8 * 2 - 1; add(t * 1.05, 0.98 - Math.abs(t) * 0.08, 0.062 + rnd(k) * 0.024, 0.021, 1.2, t * 0.5 + (rnd(k + 9) - 0.5) * 0.7); }              // frange
  for (let r = 0; r < 4; r++) { const n = [15, 17, 15, 11][r], ph = [1.78, 1.34, 0.86, 0.4][r]; for (let k = 0; k < n; k++) { const q = r * 31 + k, th = (r < 2 ? lerp(1.62, TAU - 1.62, k / (n - 1)) : k / n * TAU) + (rnd(q) - 0.5) * 0.35; add(th, ph + (rnd(q + 5) - 0.5) * 0.2, [0.04, 0.056, 0.074, 0.08][r] + rnd(q + 7) * 0.03, [0.027, 0.03, 0.034, 0.036][r], [0.9, 0.85, 0.95, 1.05][r] + (rnd(q + 11) - 0.5) * 0.7, (rnd(q + 3) - 0.5) * 2); } }
  for (let k = 0; k < 6; k++) add(k * 1.05 + 0.4, 0.13, 0.095, 0.034, 1.5, 1.1);                                                                 // l'épi du sommet, en tourbillon
  L.push(solid(new T.SphereGeometry(1, 18, 10, 0, TAU, 0, 1.75).scale(0.1, 0.103, 0.115).rotateX(-0.5), (v) => col(tint, 0.72 + (v.y - 1.7) * 1.6), () => [['Head', 1]], put(0, 1.737, -0.016)));
  return sew(L, bone);
}
/** Manteau, pèlerine, capuche tombée, manches roulées, sangle, sacoche et lanterne. */
export function coat([main, , leather], bone) {
  const K = [], sp3 = () => [['spine_03', 1]], gap = 0.5, ring = (u, g) => lerp(g / 2, TAU - g / 2, u);                          // 0 = devant
  const fold = (a, n, k) => Math.cos(a * n + Math.sin(a * 3)) * k, edge = (v, a, b) => smooth(a, a + 0.02, v) * smooth(b + 0.02, b, v);
  // Manteau : de la taille au genou, ouvert devant ; il suit les cuisses
  K.push(sheet(40, 12, (u, v) => { const a = ring(u, 0.7 + v * 0.35), f = 1 + fold(a, 7, 0.045 * v), rx = lerp(0.172, 0.285, v ** 0.85) * f, rz = lerp(0.142, 0.24, v ** 0.85) * f; return V(Math.sin(a) * rx, lerp(1.06, 0.44, v) + Math.sin(u * 23) * 0.012 * v, Math.cos(a) * rz - 0.03 - v * 0.02); }, (u, v) => { const a = ring(u, 0.7), c = col(main, 1.08 + fold(a, 7, 0.3) * v - v * 0.12); return edge(v, 0.93, 0.96) || u < 0.025 || u > 0.975 ? c.lerp(col(leather, 1.5), 0.6) : c; }, (p) => { const v = smooth(1.0, 0.5, p.y) * 0.62, l = smooth(-0.1, 0.1, p.x); return [['pelvis', 1 - v], ['thigh_l', v * l], ['thigh_r', v * (1 - l)]]; }));
  // Pèlerine courte, pointue devant
  K.push(sheet(44, 10, (u, v) => { const a = ring(u, gap - v * 0.12), f = 1 + fold(a, 9, 0.045 * v), rx = lerp(0.088, 0.31, v ** 0.46) * f, rz = lerp(0.085, 0.2, v ** 0.62) * f; return V(Math.sin(a) * rx, 1.55 - v ** 1.35 * 0.36 - (Math.cos(a) > 0 ? Math.cos(a) * 0.05 * v : 0) + Math.sin(u * 19) * 0.008 * v, Math.cos(a) * rz - 0.03); }, (u, v) => { const a = ring(u, gap), c = col(main, 1.4 + fold(a, 9, 0.34) * v - v * 0.25); return edge(v, 0.86, 0.9) || u < 0.02 || u > 0.98 ? c.lerp(col(leather, 1.6), 0.65) : c; }, (p) => { const l = smooth(0.12, 0.34, Math.abs(p.x)) * 0.22; return [['spine_03', 1 - l], [p.x > 0 ? 'clavicle_l' : 'clavicle_r', l]]; }));
  // Capuche tombée dans le dos : un bourrelet qui s'ouvre
  K.push(sheet(30, 14, (u, v) => { const a = ring(u, 0.75), b = v * TAU, back = smooth(0.3, -0.9, Math.cos(a)), r = lerp(0.024, 0.062, back), R = lerp(0.1, 0.118, back); return V(Math.sin(a) * (R + Math.cos(b) * r), 1.545 + Math.sin(b) * r * 0.8 - back * 0.012 + back * Math.max(0, -Math.cos(b)) * -0.01, Math.cos(a) * (R + Math.cos(b) * r) * 0.98 - 0.035 - back * 0.035); }, (u, v) => col(main, 1.2 + Math.sin(v * TAU) * 0.28 + Math.sin(u * 40) * 0.06), sp3));
  K.push(sheet(14, 8, (u, v) => { const e = 1 - u * 2, w = lerp(0.12, 0.012, v ** 1.25); return V(e * w, 1.52 - v * 0.23, -0.21 - Math.sin(v * 2.6) * 0.045 + e * e * 0.05); }, (u, v) => col(main, 1.36 - v * 0.35 - Math.abs(u - 0.5) * 0.4), sp3));
  // Manches roulées au-dessus du coude, comme sur les images
  for (const s of [1, -1]) { const b = s > 0 ? 'l' : 'r'; for (const [x, r, k] of [[0.475, 0.066, 1.75], [0.505, 0.062, 1.5]]) K.push(solid(new T.TorusGeometry(r - 0.018, 0.02, 7, 16), (v) => col(main, k + (v.y - 1.456) * 3), () => [['lowerarm_' + b, 1]], put(s * x, 1.456, -0.07, 0, Math.PI / 2, 0.12 * s))); }
  // Sangle en travers, boucle, sacoche au creux du dos
  const A = V(0.175, -0.235, 0), O = V(0.01, 1.265, -0.015), at = (t, w, o) => { const c = Math.cos(t), z = Math.sin(t); return O.clone().addScaledVector(A, c).add(V(w * 0.8 + c * o, w * 0.6, z * (0.158 + o))); }, trunk = (p) => { const k = smooth(1.05, 1.35, p.y); return [['spine_01', 1 - k], ['spine_03', k]]; };
  K.push(sheet(40, 2, (u, v) => at(u * TAU, (v - 0.5) * 0.05, v === 0.5 ? 0.022 : 0.014), (u, v) => col(leather, v === 0.5 ? 1.55 : 1.05), trunk));
  K.push(solid(new T.BoxGeometry(0.055, 0.06, 0.014), col('#b98f4e', 0.75), trunk, new T.Matrix4().multiplyMatrices(put(...at(1.35, 0, 0.03).toArray()), put(0, 0, 0, 0, 0, 0.64))));
  const bag = new T.BoxGeometry(0.25, 0.2, 0.11, 4, 4, 2), bp = bag.attributes.position; for (let k = 0; k < bp.count; k++) { const x = bp.getX(k) / 0.125, y = bp.getY(k) / 0.1; bp.setXYZ(k, bp.getX(k) * (1 - 0.12 * y * y), bp.getY(k) * (1 - 0.1 * x * x), bp.getZ(k) * (1.25 - 0.4 * Math.max(x * x, y * y))); }
  const low = () => [['pelvis', 0.4], ['spine_01', 0.6]]; K.push(solid(bag, (v) => col(leather, v.y > 1.03 ? 1.5 : 1.1), low, put(0.05, 1.03, -0.225, 0.06, 0, -0.08))); K.push(solid(new T.BoxGeometry(0.034, 0.1, 0.012), col('#b98f4e', 0.7), low, put(0.05, 1.0, -0.3, 0.06, 0, -0.08)));
  // Lanterne à la hanche : monture de bronze, verre allumé (couleur > 1 = lumière)
  const hip = () => [['pelvis', 0.75], ['thigh_r', 0.25]], M = (g, c, y, rx = 0) => K.push(solid(g, c, hip, put(-0.285, y, 0.03, rx))), br = col('#7a5a34', 0.9); M(new T.CylinderGeometry(0.036, 0.04, 0.1, 10), (v) => col('#ffb347', 2.6 - Math.abs(v.y - 0.8) * 14), 0.8); M(new T.CylinderGeometry(0.05, 0.054, 0.022, 10), br, 0.742); M(new T.ConeGeometry(0.052, 0.045, 10), br, 0.872); M(new T.TorusGeometry(0.036, 0.005, 6, 14), br, 0.905);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; K.push(solid(new T.CylinderGeometry(0.005, 0.005, 0.105, 5), br, hip, put(-0.285 + Math.cos(a) * 0.042, 0.8, 0.03 + Math.sin(a) * 0.042))); }
  return sew(K, bone);
}
/** Étoffe peinte par sommet, avec la même lumière douce que les tenues. */
export function stuff(key) { const m = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1, vertexColors: true }); m.defines = { ...m.defines, NET: 1 }; m.customProgramCacheKey = () => 'etoffe' + key; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float hot = smoothstep(.9, 1.6, max(vColor.r, vColor.g)); totalEmissiveRadiance += diffuseColor.rgb*vec3(.29,.28,.35) + diffuseColor.rgb*hot*1.4; }').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = 1.;'); }; return m; }
