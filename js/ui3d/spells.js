// Effets de combat peints : flammes, gerbes, vents, encre, lumière, poussière. Chaque effet est une peau de bruit qui s'anime et s'effiloche, jamais une forme géométrique.
// Dessinés sur leur propre calque (2), par-dessus les personnages : voir painter.js. Seules les vraies pierres du décor volent en volume.
import * as T from '../vendor/three.module.min.js';
import { clamp, lerp } from './light.js';
import { FLORA, NOISE, painted, uNz, uTime } from './models.js';

/** Par élément : cœur, corps, bord, ombre ; opaque : 1 = matière, 0 = lumière pure. */
const TONES = {
  feu: [['#fffbd6', '#ffb03a', '#ff4b1a', '#7a1424'], 0.75], eau: [['#ffffff', '#a8ecff', '#3f9fe0', '#1c4f9a'], 0.9], terre: [['#ffe9b8', '#d9b27a', '#a37b4d', '#5d4632'], 1],
  air: [['#ffffff', '#d8fff2', '#8fe8d2', '#4aa79c'], 0.6], ombre: [['#f0c8ff', '#a45cff', '#4b1f8c', '#150a2a'], 1], lumiere: [['#ffffff', '#fff3b8', '#ffcf5a', '#e8873a'], 0.55], soin: [['#ffffff', '#d6ffd0', '#7fe89a', '#3aa877'], 0.6],
};
const VERT = 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }';
const FRAG = `varying vec2 v; uniform float k, seed, t, opaque; uniform vec3 A, B, C, D; ${NOISE}
float fb(vec2 p) { return gn(p)*.55 + gn(p*2.1 + 7.)*.29 + gn(p*4.3 + 3.)*.16; }
/* h : chaleur, 0 au bord et 1 au cœur. Quatre tons posés comme à la gouache. */
vec4 paint(float h) { float a = smoothstep(0., .07, h); vec3 c = mix(D, C, smoothstep(.05, .14, h)); c = mix(c, B, smoothstep(.3, .4, h)); c = mix(c, A, smoothstep(.72, .86, h)); return vec4(c*a, a*mix(opaque, opaque*.35, smoothstep(.5, .8, h))); }
void main() { vec2 p = vec2(v.x*2. - 1., v.y); float s = seed*17.3, h = -1.;
#if KIND == 0
  /* Langue : flamme, fumée, encre qui monte */
  float g = smoothstep(0., .22, k), y = p.y/max(.05, g); if (y > 1.02) discard; float n = fb(vec2(p.x*1.5 + s, p.y*2.1 - t*2.1 + s)), m = fb(vec2(p.x*3.4 - s, p.y*3.6 - t*3.3)); float w = mix(.62, .1, smoothstep(.0, 1., y))*(1. + .3*sin(y*5. + s - t*5.)*y);
  float x = p.x + (n - .5)*1.25*y; h = (1. - abs(x)/w)*(1.05 - y) + (m - .46)*1.15*smoothstep(.02, .4, y) - smoothstep(.35, 1., k)*1.35; h *= smoothstep(0., .06, p.y);
#elif KIND == 1
  /* Éclaboussure : tout part du centre, chaque rayon a sa longueur */
  vec2 q = v*2. - 1.; float r = length(q); vec2 d = q/max(r, .001); float n = fb(d*2.3 + s), f = fb(d*6.5 - s), e = 1. - pow(1. - k, 3.); float R = (.2 + .95*n*n*1.7 + .35*(f - .5))*e, hole = max(0., k*1.35 - .38); h = (R - r)*2.1 + (gn(q*7. + s) - .5)*.5*k; h = min(h, (r - hole*(.6 + n*.8))*3.4 + .1); h -= smoothstep(.55, 1., k)*1.1;
#elif KIND == 2
  /* Coup de lame : un croissant qui file, le bord intérieur s'effiloche en filaments */
  vec2 q = v*2. - 1.; q.y *= 1.25; float r = length(q), a = atan(q.y, q.x), e = 1. - pow(1. - min(1., k*1.7), 3.), head = mix(-2.7, 1.25, e), back = head - a; if (back < 0.) back += 6.283; float tail = mix(3.4, 2.2, k), u = back/tail; if (u < 1.) { float th = .62*pow(sin(clamp(u*1.04 + .02, 0., 1.)*3.1416), .75)*(1. - u*.35), str = gn(vec2(r*30. + s, a*1.4)), edge = .93 - (gn(vec2(a*3., s)) - .5)*.05; float inn = (edge - r)/max(th, .01); h = (1. - inn)*smoothstep(-.02, .12, edge - r + .06)*1.05 - .06; h += (str - .55)*.75*clamp(inn, 0., 1.); h = r > edge + .05 ? -1. : h; h -= smoothstep(.4, 1., k)*1.4 + u*.35; }
#elif KIND == 3
  /* Onde au sol : une vague de matière, bord déchiqueté */
  vec2 q = v*2. - 1.; float r = length(q); vec2 d = q/max(r, .001); float e = 1. - pow(1. - k, 2.4), n = fb(d*2.6 + s), m = fb(q*4. - d*t*.8 + s); float R = e*(.62 + .42*n), w = .2*(1. - k*.5); h = 1. - abs(r - R + (m - .5)*.3)/w; h = h*.62 + (m - .5)*1.15 - smoothstep(.2, 1., k)*.95;
#elif KIND == 4
  /* Colonne : pluie de lumière ou d'ombre, filaments verticaux */
  float g = smoothstep(0., .12, k), n = gn(vec2(p.x*5. + s, p.y*1.2 + t*3.4)), f = gn(vec2(p.x*17. - s, p.y*2.2 + t*6.)); p.y = min(p.y, .999); float w = mix(.52, .34, p.y)*(1. - smoothstep(.45, 1., k)*.9)*(.35 + .65*g)*(1. + .5*smoothstep(.16, 0., p.y)); h = (1. - abs(p.x + (n - .5)*.16)/w)*.95 + (f - .5)*.6; h *= smoothstep(1., .55, p.y); h -= smoothstep(.55, 1., k)*.9;
#elif KIND == 5
  /* Comète : tête vive à droite, traîne qui se défait */
  float x = 1. - v.x, y = v.y*2. - 1., n = fb(vec2(x*4. + t*5. + s, y*2.4 + s)), m = gn(vec2(x*9. + t*11., y*7.)); float w = .52*smoothstep(0., .16, x)*(1. - x*.78); h = (1. - abs(y + (n - .5)*1.1*x)/max(w, .02))*(1.12 - x) + (m - .5)*.8*x; h -= smoothstep(.75, 1., k);
#elif KIND == 6
  /* Nuage de poussière : volutes éclairées d'en haut */
  vec2 q = v*2. - 1.; float r = length(q), n = fb(q*1.7 + s + vec2(0., -t*.35)), m = fb(q*3.3 - s); h = (.86 - r)*1.1 + (n - .5)*1.3; h = min(h, .5) - k*k*1.25; h += (q.y*.35 + (m - .5)*.6)*step(0., h)*.6;
#else
  /* Gerbe : un éventail qui jaillit puis retombe en gouttes */
  vec2 q = vec2(p.x*1.15, p.y*1.25); float r = length(q), a = atan(q.x, q.y), n = fb(vec2(a*2.6 + s, s)), f = gn(vec2(a*13. + s, r*5. - t*4.)), up = sin(min(1., k*1.25)*2.75); float L = (.5 + .75*n)*up*(1. - abs(a)*.28); h = (L - r)*2.6; h = min(h, .85) + (f - .5)*.95*smoothstep(.1, .6, r); h -= smoothstep(.45, 1., k)*1.15; h *= smoothstep(1.55, 1.1, abs(a));
#endif
  if (h <= 0.) discard; gl_FragColor = paint(h); }`;
const plane = new T.PlaneGeometry(1, 1), foot = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0), mats = {}, free = {}, live = [], rocks = []; let scene = null, dusty = null;
const C = (c) => new T.Color().setStyle(c, T.LinearSRGBColorSpace), INK = Object.fromEntries(Object.entries(TONES).map(([k, [c, o]]) => [k, { c: c.map(C), o }]));
const KIND = { langue: 0, eclat: 1, lame: 2, onde: 3, colonne: 4, comete: 5, nuage: 6, gerbe: 7 };
function matOf(n) { return mats[n] ||= new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: { KIND: n }, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, uniforms: { uNz, k: { value: 0 }, seed: { value: 0 }, t: { value: 0 }, opaque: { value: 1 }, A: { value: null }, B: { value: null }, C: { value: null }, D: { value: null } } }); }
export const open = (s) => { scene = s; };
/** Compile tout avant le combat : aucun sort ne doit faire sauter l'image. */
export function warm(renderer, camera) { for (const n of Object.values(KIND)) (free[n] ||= []).push(make(n)); if (!dusty) { dusty = painted('Rocks_Diffuse', { moss: 0.35 }); for (let i = 0; i < 18; i++) { const [f] = FLORA['Rock_Medium_' + (1 + i % 3)], m = new T.Mesh(f.g, dusty); m.visible = false; m.frustumCulled = false; scene.add(m); rocks.push({ m, on: false }); } } renderer.compile(scene, camera); }
function make(n) { const src = matOf(n), m = new T.Mesh([0, 4, 7].includes(n) ? foot : plane, src.clone()); m.material.uniforms.uNz = uNz; m.layers.set(2); m.frustumCulled = false; m.visible = false; scene.add(m); return m; }
/** o : { f: forme, el, x, y, z, w, h, d: durée, wait, ang, sol, vx, vy, vz, g, grow, to } */
function add(o) { if (live.length > 130) return; live.push({ t: -(o.wait || 0), y: 0, w: 1, h: o.w || 1, d: 0.5, ang: 0, vx: 0, vy: 0, vz: 0, g: 0, seed: Math.random(), ...o }); }
const R = (a, b) => a + Math.random() * (b - a);
function stones(x, z, n, power, wait) { for (const r of rocks) { if (r.on || n <= 0) continue; n--; const a = R(0, 6.283), v = R(0.8, 2.6) * power; Object.assign(r, { on: true, t: -wait - R(0, 0.12), d: R(0.8, 1.2), x: x + Math.cos(a) * 0.3, y: -0.2, z: z + Math.sin(a) * 0.25, vx: Math.cos(a) * v, vz: Math.sin(a) * v * 0.8, vy: R(3.6, 7.5) * Math.sqrt(power), s: R(0.09, 0.26) * power, a: R(0, 6), sp: R(-6, 6) }); } }

/** Un moment du combat, en mètres. */
export function cast({ kind, el, x, z, h = 1, power = 1, wait = 0, big = 0.8, from = null, d = 0.3, turn = 0, melee = false }) {
  const E = INK[el] ? el : 'lumiere'; if (kind === 'ultime') big *= 0.8;
  if (kind === 'tir') { add({ f: 'comete', el: E, x: from.x, y: from.h, z: from.z, to: { x, y: h, z }, w: 1.9, h: 0.75, d, wait }); add({ f: 'eclat', el: E, x: from.x, y: from.h, z: from.z, w: 1, d: 0.22, wait }); return; }
  if (kind === 'soin') { for (let i = 0; i < 4; i++) add({ f: 'langue', el: 'soin', x: x + R(-0.4, 0.4), z: z + R(-0.2, 0.2), w: R(0.5, 0.9), h: R(1.4, 2.2), d: R(0.7, 1), wait: wait + i * 0.07 }); add({ f: 'onde', el: 'soin', sol: true, x, z, w: 2.6, d: 0.8, wait }); return; }
  if (kind === 'charge') { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; add({ f: 'langue', el: E, x: x + Math.cos(a) * 0.62, z: z + Math.sin(a) * 0.45, w: R(0.5, 0.9), h: R(1.2, 2.4), d: R(0.6, 0.95), wait: i * 0.06 }); } add({ f: 'onde', el: E, sol: true, x, z, w: 4.2, d: 0.8 }); return; }
  if (kind !== 'ultime') {
    const s = 0.6 + power * 0.6; if (melee) add({ f: 'lame', el: E, x, y: h, z, w: 2.5 * s, d: 0.3, ang: turn }); add({ f: 'eclat', el: E, x, y: h, z, w: 1.7 * s, d: 0.36, wait: melee ? 0.03 : 0 });
    if (E === 'eau') add({ f: 'gerbe', el: E, x, z, w: 1.9 * s, h: 1.7 * s, d: 0.6 }); else if (E === 'terre') { add({ f: 'nuage', el: E, x, y: 0.35, z, w: 1.7 * s, d: 0.65, grow: 0.7 }); stones(x, z, 2 + Math.round(power * 2), 0.7, 0); } else if (E !== 'air') add({ f: 'langue', el: E, x, z, w: 1.1 * s, h: 1.9 * s, d: 0.5 });
    if (power > 0.7) add({ f: 'onde', el: E, sol: true, x, z, w: 2.6 * s, d: 0.55 }); for (let i = 0; i < 3 + power * 3; i++) spark(E, x, h, z, 1); return;
  }
  const W = 2.3 * big, at = wait; add({ f: 'onde', el: E, sol: true, x, z, w: 6 * big, d: 0.95, wait: at }); add({ f: 'eclat', el: E, x, y: h, z, w: 4 * big, d: 0.5, wait: at });
  if (E === 'feu') { for (let i = 0; i < 3; i++) { const o = i * 0.09; add({ f: 'comete', el: E, x: x + 3.4 + i, y: 7 + i, z: z - 3, to: { x: x + R(-0.7, 0.7) * i, y: 0.3, z: z + R(-0.4, 0.4) * i }, w: 4.4, h: 1.8, d: 0.36, wait: Math.max(0, at - 0.36 + o) }); } for (let i = 0; i < 7; i++) add({ f: 'langue', el: E, x: x + R(-1, 1) * big, z: z + R(-0.5, 0.6) * big, w: R(1.1, 1.9) * big, h: R(2.2, 4.2) * big, d: R(0.7, 1.15), wait: at + i * 0.045 }); add({ f: 'nuage', el: 'ombre', x, y: 1.6, z, w: 3 * big, d: 1.1, wait: at + 0.3, vy: 1.6, grow: 0.6 }); }
  else if (E === 'eau') { for (let i = 0; i < 4; i++) add({ f: 'gerbe', el: E, x: x + (i - 1.5) * 0.55 * big, z: z + (i % 2) * 0.35, w: W * R(1.1, 1.5), h: W * R(1.3, 1.9), d: R(0.9, 1.2), wait: at + i * 0.07 }); add({ f: 'langue', el: E, x, z, w: 1.9 * big, h: 4.6 * big, d: 0.95, wait: Math.max(0, at - 0.1) }); }
  else if (E === 'terre') { for (let i = 0; i < 7; i++) add({ f: 'nuage', el: E, x: x + R(-1.3, 1.3) * big, y: R(0.4, 1.4), z: z + R(-0.6, 0.6), w: R(1.5, 2.6) * big, d: R(0.8, 1.3), wait: at + i * 0.04, vy: R(0.3, 1.1), grow: 0.8 }); stones(x, z, 9, 1.35 * big, at); for (let i = 0; i < 3; i++) add({ f: 'langue', el: 'lumiere', x: x + R(-0.6, 0.6), z, w: 0.7, h: R(1.6, 2.8), d: 0.6, wait: at + i * 0.05 }); }
  else if (E === 'air') { for (let i = 0; i < 6; i++) add({ f: 'lame', el: E, x: x + R(-0.3, 0.3), y: h + R(-0.3, 0.5), z, w: R(3, 4.6) * big, d: 0.36, ang: i * 1.15 + R(-0.3, 0.3), wait: Math.max(0, at - 0.12 + i * 0.075) }); for (let i = 0; i < 4; i++) add({ f: 'langue', el: E, x: x + R(-0.6, 0.6), z, w: R(0.9, 1.5), h: R(2.6, 4.2) * big, d: 0.8, wait: at + i * 0.05 }); }
  else if (E === 'ombre') { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; add({ f: 'langue', el: E, x: x + Math.cos(a) * 0.95 * big, z: z + Math.sin(a) * 0.6 * big, w: R(0.8, 1.4) * big, h: R(2.2, 4) * big, d: R(0.8, 1.2), wait: Math.max(0, at - 0.25 + i * 0.05) }); } for (let i = 0; i < 2; i++) add({ f: 'lame', el: E, x, y: h, z, w: 4.4 * big, d: 0.36, ang: i ? 2.4 : -0.7, wait: at + i * 0.1 }); add({ f: 'nuage', el: E, x, y: 1.2, z, w: 3.4 * big, d: 1.1, wait: at, grow: 0.5 }); }
  else { add({ f: 'colonne', el: E, x, z, w: 3 * big, h: 11, d: 1.05, wait: Math.max(0, at - 0.12) }); add({ f: 'colonne', el: E, x: x + 0.9 * big, z: z + 0.2, w: 1.3 * big, h: 9, d: 0.8, wait: at + 0.08 }); add({ f: 'colonne', el: E, x: x - 0.9 * big, z: z - 0.1, w: 1.2 * big, h: 9, d: 0.8, wait: at + 0.14 }); add({ f: 'lame', el: E, x, y: h, z, w: 4.6 * big, d: 0.4, ang: 0.6, wait: at }); }
  for (let i = 0; i < 12; i++) spark(E, x, h, z, 1.6, at);
}
/** Étincelle, goutte, brin : une petite comète qui suit sa course. */
function spark(el, x, y, z, k, wait = 0) { const a = R(0, 6.283), v = R(2, 5.5) * k; add({ f: 'comete', el, x, y, z, vx: Math.cos(a) * v, vy: R(1, 5) * k, vz: Math.sin(a) * v * 0.7, g: el === 'feu' || el === 'ombre' || el === 'lumiere' ? 3 : 10, w: R(0.35, 0.8) * k, h: R(0.12, 0.26) * k, d: R(0.3, 0.65), wait, fly: true }); }

const q = new T.Quaternion(), ax = new T.Vector3(0, 0, 1), a3 = new T.Vector3(), b3 = new T.Vector3();
/** Avance et place tout. Renvoie vrai s'il y a quelque chose à dessiner sur le calque des effets. */
export function step(dt, camera) {
  if (!scene) return false; let some = false;
  for (let i = live.length - 1; i >= 0; i--) {
    const o = live[i]; o.t += dt; if (o.t >= o.d) { if (o.m) { o.m.visible = false; free[KIND[o.f]].push(o.m); } live.splice(i, 1); continue; } if (o.t < 0) continue;
    const n = KIND[o.f]; if (!o.m) { o.m = (free[n] ||= []).pop() || make(n); const U = o.m.material.uniforms, I = INK[o.el]; U.A.value = I.c[0]; U.B.value = I.c[1]; U.C.value = I.c[2]; U.D.value = I.c[3]; U.opaque.value = I.o; U.seed.value = o.seed; }
    const m = o.m, k = o.t / o.d, U = m.material.uniforms; some = true; m.visible = true; U.k.value = k; U.t.value = uTime.value + o.seed * 9; const g = 1 + (o.grow || 0) * k; m.scale.set(o.w * g, o.h * g, 1);
    if (o.to) { const e = k * k * 0.4 + k * 0.6; a3.set(lerp(o.x, o.to.x, e), lerp(o.y, o.to.y, e) + Math.sin(e * 3.14) * 0.35, lerp(o.z, o.to.z, e)); b3.set(o.to.x, o.to.y, o.to.z); m.position.copy(a3); o.ang = aim(a3, b3, camera); m.translateZ(0); }
    else { if (o.vx || o.vy || o.vz) { o.vy -= o.g * dt; o.x += o.vx * dt; o.y = Math.max(0.03, o.y + o.vy * dt); o.z += o.vz * dt; if (o.fly) o.ang = aim(a3.set(o.x, o.y, o.z), b3.set(o.x + o.vx * 0.1, o.y + o.vy * 0.1, o.z + o.vz * 0.1), camera); } m.position.set(o.x, o.y, o.z); }
    if (o.sol) { m.position.y = 0.06; m.quaternion.setFromAxisAngle(b3.set(1, 0, 0), -Math.PI / 2); } else { m.quaternion.copy(camera.quaternion); if (o.ang) m.quaternion.multiply(q.setFromAxisAngle(ax, o.ang)); }
    m.renderOrder = o.sol ? 0 : 1 + clamp(o.z * 0.01 + 1, 0, 9);
  }
  for (const r of rocks) { if (!r.on) continue; r.t += dt; if (r.t >= r.d) { r.on = r.m.visible = false; continue; } if (r.t < 0) continue; r.m.visible = true; r.vy -= 15 * dt; r.x += r.vx * dt; r.y = Math.max(-0.02, r.y + r.vy * dt); r.z += r.vz * dt; if (r.y < 0) { r.vx *= 0.8; r.vz *= 0.8; } r.m.position.set(r.x, r.y, r.z); r.m.rotation.set(r.a + r.t * r.sp, r.a, r.t * r.sp * 0.6); r.m.scale.setScalar(r.s * (1 - clamp((r.t / r.d - 0.8) / 0.2))); }
  return some;
}
/** Angle à l'écran d'une direction du monde. */
function aim(from, to, camera) { const p = from.clone().project(camera), s = to.clone().project(camera); return Math.atan2((s.y - p.y) / camera.aspect, s.x - p.x); }
