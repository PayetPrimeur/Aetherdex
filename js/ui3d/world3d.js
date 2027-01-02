// Le monde en 3D : sol, eau, forêt, ponts, lanternes et personnages, construits depuis la carte du jeu (systems/terrain.js).
// La caméra est exactement celle de js/ui/camera.js : l'interface dessinée par-dessus tombe toujours juste.
// 50 unités de la carte = 1 mètre ici. Aucune règle de jeu dans ce fichier.
import * as T from '../vendor/three.module.min.js';
import { clamp, fbm, lerp, noise, rnd, smooth } from './light.js';
import { nameOf, toneOf, ROCS } from './bois.js';
import { stone } from './roc.js';
import { FLORA, NOISE, SHADE, uShade, uWorld, painted, sprig, uArena, uDay, uHero, uLeaf, uNz, uOpen, uPace, uTime, uView } from './models.js';
import { alive, uCape, uInk } from './people.js';
import { TONS } from './painter.js';
import * as Decor from './decor.js';
import * as Spells from './spells.js';
import { openRubans, ruban as ruban3, settleRubans } from './enigmes.js';
import * as W from '../data/world-config.js';
import * as World from '../systems/world.js';
import * as City from '../data/city.js';
import { KINDS, SITES } from '../data/explore-config.js';
import { ROUTE, SENTE, depthOf, openness } from '../systems/terrain.js';
import { PITCH } from '../ui/camera.js';

const M = 1 / 50, SIN = Math.sin(PITCH), COS = Math.cos(PITCH), WW = W.WIDTH * M, WH = W.HEIGHT * M, MIST = new T.Color('#7fb0b8'), BLEU = new T.Color('#1d2c4e'), haze0 = new T.Color();
let skyL, renderer, scene, camera, sun, fill, dust, ratio = 1, lag = 16, turn = 0, last = null, level = 0, fixed = false, software = false, gpu = '', stamp = 0;
/** Paliers de finesse : points réels par point d'écran. Une seule passe, directement à l'écran, bords lissés par la puce graphique.
    Jamais sous 1,9 sur téléphone : au-dessous, l'image se voit en carrés. Le dernier palier est réservé aux ordinateurs sans carte graphique. */
const LEVELS = [{ out: 3, grass: true }, { out: 2.6, grass: true }, { out: 2.2, grass: true }, { out: 1.9, grass: false }, { out: 0.7, grass: false }];
const floor = () => (software ? 4 : 3), times = []; let settled = 0, good = 0, before = 0, locked = false, ceiling = 0;
/** Vise 60 images par seconde. Durée médiane : un à-coup isolé ne compte pas. Si baisser la finesse n'apporte rien (écran bridé à 30, économie d'énergie), on la rend et on n'y touche plus. */
function tune(ms) {
  if (fixed || document.hidden || ms > 900) { times.length = 0; return; } settled += ms; if (settled < 2500) return;
  times.push(ms); if (times.length < 60) return; const mid = times.sort((a, b) => a - b)[30]; times.length = 0; lag = mid; if (locked) return;
  if (before) { const gain = mid < before * 0.93; before = 0; if (!gain && mid < 36) { level = Math.max(level - 1, 0); locked = true; size(size.w, size.h); return; } }
  if (mid > 19.5 && level < floor()) { before = mid; level = Math.min(floor(), level + (mid > 27 ? 2 : 1)); ceiling = level; good = 0; size(size.w, size.h); }
  else if (mid < 17.5) { if (++good > 12 && level > ceiling) { level--; good = 0; size(size.w, size.h); } } else good = 0;
}
/** Finesse imposée (contrôle des écrans) : n = 0 à 4. */
export function hold(n = 0) { fixed = true; level = n; if (size.w) size(size.w, size.h); }
export const health = () => ({ gpu, software, level, fps: Math.round(1000 / Math.max(1, lag)) });
const people = new Map(), boards = new Map(), blades = [];

/* ---------- Relief : plat là où l'on marche, il se soulève dans les fourrés et se creuse sous la rivière ---------- */
export function height(x, y) {
  const o = openness(x, y), w = depthOf(x, y), h = smooth(-90, -380, o) * (1.6 + fbm(x * M * 0.09, y * M * 0.09) * 3.4) + (fbm(x * M * 0.2, y * M * 0.2) - 0.5) * 0.16 * smooth(20, -40, o);
  return lerp(h, -1.15, smooth(-34, 12, w));
}
/** Sentiers et clairières, dessinés une fois : bords doux, que le sol peint rendra irréguliers. */
function pathMap() {
  const N = 4096, c = document.createElement('canvas'), g = c.getContext('2d'), k = N / W.WIDTH, { trails, discs } = World.map(); c.width = c.height = N; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.lineCap = g.lineJoin = 'round';
  const line = (t, w, a) => { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w * k; g.beginPath(); t.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x * k, p.y * k)); g.stroke(); };
  for (const [s, a] of [[1.5, 0.16], [1.25, 0.24], [1, 0.4], [0.72, 0.6]]) { for (const t of trails) if (!t.spur) line(t, (t.main ? ROUTE * 1.9 : t.w <= 50 ? 84 : SENTE * 1.9) * s, a * (t.main ? 1 : 0.8)); }
  for (const d of discs) { const r = d.r * 0.62 * k, q = g.createRadialGradient(d.x * k, d.y * k, 0, d.x * k, d.y * k, r); q.addColorStop(0, `rgba(255,255,255,${d.key === 'camp' ? 0.85 : 0.6})`); q.addColorStop(0.6, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect((d.x - d.r) * k, (d.y - d.r) * k, d.r * 2 * k, d.r * 2 * k); }
  const t = new T.CanvasTexture(c); t.flipY = false; t.format = T.RedFormat; return t;
}
/** Le pavé de la ville : rouge = rues et places (bord doux), vert = tout près du pavé. Une image qui couvre juste la ville. */
const TOWN = { x: City.CITY.x - City.CITY.a * 1.08, y: City.CITY.y - City.CITY.b * 1.16, w: City.CITY.a * 2.16, h: City.CITY.b * 2.24 };
function paveMap() {
  const N = 512, a = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = TOWN.x + (i + 0.5) / N * TOWN.w, y = TOWN.y + (j + 0.5) / N * TOWN.h, r = City.ring(x, y), d = r > 1.07 ? 200 : City.pave(x, y); a.set([clamp(0.5 - d / 120) * 255 * smooth(1.07, 1.01, r), clamp(1 - Math.abs(d) / 60) * 255, r < 1.05 ? 255 : 0, 255], (j * N + i) * 4); }
  const t = new T.DataTexture(a, N, N); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
/** Ombre douce au pied des arbres et des rochers : elle les ancre au sol. */
function footMap(feet) {
  const N = 2400, c = document.createElement('canvas'), g = c.getContext('2d'), k = N / W.WIDTH; c.width = c.height = N; g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  for (const [x, y, r] of feet) { const q = g.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(0.5, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect((x - r) * k, (y - r) * k, r * 2 * k, r * 2 * k); }
  const t = new T.CanvasTexture(c); t.flipY = false; t.format = T.RedFormat; return t;
}
/** Ouverture de la forêt (rouge) et eau (vert), tous les 30 pas. */
function fieldMap() {
  const N = 908, a = new Uint8Array(N * N * 4), q = (v) => clamp((v + 160) / 255) * 255; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * W.WIDTH / (N - 1), y = j * W.HEIGHT / (N - 1); a.set([q(openness(x, y)), q(depthOf(x, y)), World.groveAt(x, y) * 40, 255], (j * N + i) * 4); }
  const t = new T.DataTexture(a, N, N); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}

function ground(paths, field, feet) {
  const mat = new T.MeshLambertMaterial(); mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uNz, uShade, uWorld, uClear: uArena, pave: { value: paveMap() }, paths: { value: paths }, field: { value: field }, feet: { value: feet } }); s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;');
    s.fragmentShader = `varying vec3 vW; uniform sampler2D paths, field, feet, pave;\n${SHADE}${NOISE}
  float hz(vec2 v) { return fract(sin(dot(v, vec2(12.99,78.23)))*4375.85); }
  /* Pavés : en cercles sur les places, en rangs décalés dans les rues ; joints fins, chaque pierre a sa teinte */
  vec3 dalles(vec2 p, out float joint) { vec3 best = vec3(0.); float in0 = 0.; ${Object.values(City.SQUARES).map(([x, y, r]) => `if (distance(p, vec2(${((City.CENTER.x + x) * M).toFixed(2)}, ${((City.CENTER.y + y) * M).toFixed(2)})) < ${(r * M).toFixed(2)}) { best = vec3(${((City.CENTER.x + x) * M).toFixed(2)}, ${((City.CENTER.y + y) * M).toFixed(2)}, ${(r * M).toFixed(2)}); in0 = 1.; }`).join(' ')}
    vec2 id, c; vec2 sz; float band = 0.; if (in0 > .5) { vec2 q = p - best.xy; float r = length(q), row = floor(r/.44), n = max(6., floor(6.2832*(row + .5)*.44/.56)), t = (atan(q.y, q.x)/6.2832 + .5)*n + hz(vec2(row, 3.)); id = vec2(floor(t), row + 50.*best.z); c = vec2(fract(t) - .5, fract(r/.44) - .5); sz = vec2(.56, .44); float e = best.z/.44 - row; band = step(1., e)*step(e, 3.) + step(abs(mod(row, 8.) - 4.), .5); }
    else { vec2 q = p + (vec2(gn(p*.35), gn(p*.35 + 30.)) - .5)*.7; float row = floor(q.y/.4), t = q.x/.62 + hz(vec2(row, 1.)); id = vec2(floor(t), row); c = vec2(fract(t) - .5, fract(q.y/.4) - .5); sz = vec2(.62, .4); }
    vec2 d = (.5 - abs(c))*sz; float edge = min(d.x, d.y) - .03*gn(p*5.); joint = smoothstep(.012, .05, edge); float h = hz(id), g = hz(id + 7.); vec3 col = mix(vec3(.5,.435,.37), vec3(.72,.62,.49), h); col = mix(col, vec3(.43,.4,.47), step(.78, g)*.75); col = mix(col, vec3(.4,.34,.42), band*.8); col *= vec3(.86,.84,.83)*(.93 + .16*smoothstep(-.5, .5, c.y*-1. + c.x*-.5)); return col; }
` + s.fragmentShader.replace('#include <color_fragment>', `{ vec2 p = vW.xz, u = p/vec2(${WW.toFixed(1)}, ${WH.toFixed(1)}); vec2 bord = (vec2(gn(p*.34), gn(p*.34 + 40.)) - .5)*1.5 + (vec2(gn(p*1.3 + 9.), gn(p*1.3 + 70.)) - .5)*.35; vec4 f = texture2D(field, u); float o = f.r*255. - 160., w = f.g*255. - 160.;
      float a = gn(p*.9)*.6 + gn(p*2.3)*.4, b = gn(vec2(p.x*7. + p.y*2., p.y*1.6 - p.x*.5)), e = gn(p*11.), big = gn(p*.13 + 7.)*.65 + gn(p*.31)*.35;
      vec3 herbe = mix(vec3(.05,.165,.095), vec3(.115,.255,.088), smoothstep(.3,.6,big*.6 + a*.4)); herbe = mix(herbe, vec3(.175,.31,.1), smoothstep(.54,.62,big*.55 + a*.45)*.75); herbe = mix(herbe, vec3(.31,.41,.12), smoothstep(.67,.72,big*.55 + a*.45)*.75); herbe = mix(herbe, vec3(.03,.105,.095), smoothstep(-30.,-120.,o)*.75);
      vec3 terre = mix(vec3(.6,.425,.27), vec3(.78,.585,.385), a); terre = mix(terre, vec3(.85,.67,.47), smoothstep(.58,.62,a*.6 + b*.4)*.6); float peb = smoothstep(.74,.8,gn(p*6. + 30.)); terre = mix(terre, terre*vec3(.84,.82,.86), peb*.4);
      float k = smoothstep(.16,.74, texture2D(paths, u + bord/vec2(${WW.toFixed(1)}, ${WH.toFixed(1)})).r + (a - .5)*.34 + (e - .5)*.03); vec3 c = mix(herbe, terre, k); c = mix(c, vec3(.5,.43,.29), smoothstep(-44.,-24.,w + (a - .5)*14.)*.85); c = mix(c, vec3(.13,.24,.24), smoothstep(-14.,14.,w));
      c *= .9 + .2*a + .1*(b - .5) + .07*(e - .5); c = mix(c, c*vec3(.8,.95,1.02), (1. - k)*smoothstep(.6,.2,a)*.6); c = mix(c, c*vec3(.3,.44,.5), texture2D(feet, u).r*.6); vec2 tv = (p - vec2(${(TOWN.x * M).toFixed(2)}, ${(TOWN.y * M).toFixed(2)}))/vec2(${(TOWN.w * M).toFixed(2)}, ${(TOWN.h * M).toFixed(2)}); if (tv.x > 0. && tv.y > 0. && tv.x < 1. && tv.y < 1.) { float pv = texture2D(pave, tv).r + (a - .5)*.1 + (e - .5)*.1, pk = smoothstep(.47,.53,pv); if (pk > .01) { float j; vec3 st = dalles(p, j); st *= .9 + .2*a; vec3 mousse = mix(vec3(.2,.3,.13), vec3(.36,.33,.24), smoothstep(.55,.9,pv)); st = mix(mousse, st, j); st = mix(st, herbe, smoothstep(.72,.5,pv)*smoothstep(.5,.62,b*.5 + e*.5)*.8); st = mix(st, st*vec3(.55,.56,.66), texture2D(feet, u).r*.5); c = mix(c, st, pk); k = max(k, pk); } }
      c *= mix(mix(vec3(.36,.5,.6), vec3(.5,.49,.68), k), vec3(1.), ombre(vec3(p.x, 0., p.y))); diffuseColor.rgb = c; }`); };
  // Hauteurs calculées une seule fois sur une grille ; les pentes en découlent
  const G = 26, S = 32, Q = G * S + 1, H = new Float32Array(Q * Q), step = W.WIDTH / (Q - 1); for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) H[j * Q + i] = height(i * step, j * step);
  const at = (i, j) => H[Math.min(Q - 1, Math.max(0, j)) * Q + Math.min(Q - 1, Math.max(0, i))], v = new T.Vector3();
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const g = new T.PlaneGeometry(WW / G, WH / G, S, S).rotateX(-Math.PI / 2).translate((i + 0.5) * WW / G, 0, (j + 0.5) * WH / G), p = g.attributes.position, n = g.attributes.normal; for (let k = 0; k < p.count; k++) { const a = i * S + k % (S + 1), b = j * S + Math.floor(k / (S + 1)); p.setY(k, at(a, b)); v.set((at(a - 1, b) - at(a + 1, b)) / (2 * step * M), 1, (at(a, b - 1) - at(a, b + 1)) / (2 * step * M)).normalize(); n.setXYZ(k, v.x, v.y, v.z); } g.computeBoundingSphere(); const m = new T.Mesh(g, mat); m.matrixAutoUpdate = false; m.renderOrder = 60; scene.add(m); tiles.push({ m, x: (i + 0.5) * WW / G, z: (j + 0.5) * WH / G, r: WW / G * 0.72 }); }
  // La plaine continue au-delà de la carte, sous la brume
  const far = new T.Mesh(new T.PlaneGeometry(WW * 2, WH * 2).rotateX(-Math.PI / 2).translate(WW / 2, -1.2, WH / 2), new T.MeshLambertMaterial({ color: '#2f5a55' })); far.renderOrder = 70; scene.add(far);
}
/** L'eau : bleu profond au milieu, claire au bord, avec une écume qui respire. */
const waterMat = (field, pond) => new T.ShaderMaterial({ transparent: true, toneMapped: false, uniforms: { uNz, uDay, t: uTime, field: { value: field } }, vertexShader: 'varying vec3 vW; varying vec2 vU; void main() { vU = uv; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vW; varying vec2 vU; uniform float t, uDay; uniform sampler2D field; ${NOISE}${TONS}
  void main() { vec2 p = vW.xz; float n = gn(p*.9 + vec2(t*.10, t*.22)), m = gn(p*2.4 - vec2(t*.16, t*.1)); ${pond ? 'float w = (1. - length(vU - .5)*2.)*70. - 22. + (n - .5)*9.; if (w < -20.) discard;' : `float w = texture2D(field, p/vec2(${WW.toFixed(1)}, ${WH.toFixed(1)})).g*255. - 160.; if (w < -46.) discard;`}
    vec3 c = mix(vec3(.1,.34,.55), vec3(.018,.12,.4), smoothstep(-14., 46., w)); c += vec3(.05,.12,.17)*smoothstep(.55,.78, n*.6 + m*.4); float trait = smoothstep(.025,.0, abs(gn(vec2(p.x*.7, p.y*2.2) + t*.12) - .52))*smoothstep(0.,30.,w); c += trait*vec3(.16,.2,.19);
    float ec = smoothstep(.52,.6, n*.5 + m*.35 + smoothstep(4.,-22.,w)*.42); c = mix(c, vec3(.72,.82,.78), ec*smoothstep(16.,-10.,w)*.75); gl_FragColor = vec4(nuit(tons(c), c, uDay), ${pond ? 'smoothstep(-20.,-12.,w)*.94' : '.9'}); }` });

/* ---------- Forêt : chaque plante de la carte devient un modèle, dessiné seulement quand il est à l'écran ---------- */
const TREES = new Set(['chene', 'hetre', 'bouleau', 'pommier', 'cerisier', 'pin', 'sapin', 'erable', 'saule', 'peuplier', 'geant']);
/** Buissons : [modèle, taille]. */
const ROC = { rocher: 0.62, tronc: 0.5, souche: 0.56, morsure: 0.46, soleil: 0.52 }, BUSH = { buisson: ['buisson', 0.92], hortensia: ['fleuri', 0.88], rosier: ['fleuri', 0.88], baies: ['fleuri', 0.8], bruyere: ['fleuri', 0.6] };
const LOW = { fougere: ['Fern_1', 0.13], spores: ['Mushroom_Laetiporus', 0.5], fleurs: ['Flower_3_Group', 0.34], lys: ['Flower_4_Group', 0.3], clochette: ['Flower_4_Group', 0.28], tournelune: ['Flower_3_Group', 0.4], roseau: ['Plant_1', 0.75], champignon: ['Mushroom_Common', 1.6], nenuphars: ['Plant_7_Big', 0.8] };
const CELL = 480, plots = new Map(), at = new T.Object3D();
/** Range une plante dans son carré de terrain. */
function plant(kind, x, y, s, turnY, mat, cast, part = null, tilt = 0, dy = 0) {
  const id = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`; at.position.set(x * M, height(x, y) + dy, y * M); at.rotation.set(tilt, turnY, tilt * 0.7); at.scale.setScalar(s); at.updateMatrix();
  for (const f of FLORA[kind]) { const m = mat(f.m); if (!m || (part && !part(f.m))) continue; const k = `${id}|${f.g.id}|${m.id}|${cast}`; let p = plots.get(k); if (!p) plots.set(k, p = { g: f.g, m, cast, list: [] }); p.list.push(at.matrix.clone()); }
}
/** La ville : murs, toits et mobilier, en séries comme les plantes. */
function build(key, x, y, s, turnY, sx = 1) {
  const id = `v${Math.floor(x / 640)},${Math.floor(y / 640)}`; at.position.set(x * M, 0.01, y * M); at.rotation.set(0, turnY, 0); at.scale.set(s * sx, s, s); at.updateMatrix();
  for (const q of Decor.parts(key)) { const k = `${id}|${q.geometry.id}|${q.material.id}`; let p = plots.get(k); if (!p) plots.set(k, p = { g: q.geometry, m: q.material, cast: q.castShadow, list: [] }); p.list.push(at.matrix.clone()); }
}
function town(feet) {
  const { x: X, y: Y } = City.CENTER; City.HOUSES.forEach((h, i) => { build(h.k.startsWith('maison') ? h.k + (i * 7 + Math.floor(h.x / 90) & 3) : h.k, X + h.x, Y + h.y, 1, h.a); feet.push([X + h.x, Y + h.y, h.w * 1.5]); });
  for (const [k, x, y, a, s] of City.DRESS) { build(k, X + x, Y + y, s, a); feet.push([X + x, Y + y, k === 'fontaine' || k === 'statues' ? 190 : 42]); if (k === 'reverbere') glowAt.push([X + x, Y + y]); }
  for (const w of City.WALL) { build(w.k, X + w.x, Y + w.y, 1, w.a, w.k === 'mur' ? w.len * M * 1.02 : 1); feet.push([X + w.x, Y + w.y, 120]); }
}
const glowAt = [];
/** Chaque bouquet de plantes rejoint sa parcelle ; seules les parcelles proches et sorties de la brume sont dans la scène. */
const lots = [], tiles = [];
function lot(m) { m.matrixAutoUpdate = false; lots.push({ m, d: -1, x: m.boundingSphere.center.x, z: m.boundingSphere.center.z, r: m.boundingSphere.radius, on: false, shut: false }); }
function near(x, z, wide) { for (const l of lots) { const on = !l.shut && Math.abs(l.x - x) < wide + l.r && z - l.z < 34 + l.r && l.z - z < 13 + l.r; if (on !== l.on) { l.on = on; if (on) scene.add(l.m); else scene.remove(l.m); } /* Du plus proche au plus lointain : ce qui est caché n'est pas peint */ if (on) l.m.renderOrder = Math.round((z - l.z + 40) * 0.5); } }

/* ---------- Brume des zones fermées : une seule nappe, dessinée par la carte graphique ---------- */
const veil = { n: 256, zone: null, data: null, tex: null, sum: -1 };
/** shut[i] : 1 = zone fermée, 0 = ouverte. Une zone est entièrement couverte ou entièrement dégagée, jamais par morceaux. */
export function mist(shut) {
  const { n } = veil; if (!veil.zone) return; const sum = shut.reduce((a, b, i) => a + b * (i + 1), 0); if (Math.abs(sum - veil.sum) < 0.004) return; veil.sum = sum;
  for (let i = 0; i < n * n; i++) { const z = veil.zone[i]; veil.data[i] = z === 99 ? 255 : z < 0 ? 0 : shut[z] * 255; } veil.tex.needsUpdate = true;
  const dark = (x, z) => { const i = Math.round(x / WW * (n - 1)), j = Math.round(z / WH * (n - 1)); return i < 0 || j < 0 || i >= n || j >= n || veil.data[j * n + i] > 250; }, hid = (l) => { const d = l.r + 5; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) if (!dark(l.x + a * d, l.z + b * d)) return false; return true; };
  for (const l of lots) l.shut = hid(l); for (const l of tiles) l.m.visible = !hid(l);
}
function mists() {
  const { n } = veil; veil.zone = new Int8Array(n * n); veil.data = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) veil.zone[j * n + i] = !i || !j || i === n - 1 || j === n - 1 ? 99 : World.zoneAt(i / (n - 1) * W.WIDTH, j / (n - 1) * W.HEIGHT);
  veil.tex = new T.DataTexture(veil.data, n, n, T.RedFormat); veil.tex.minFilter = veil.tex.magFilter = T.LinearFilter; veil.tex.needsUpdate = true;
  const Y = 3.4, m = new T.Mesh(new T.PlaneGeometry(WW * 1.6, WH * 1.6).rotateX(-Math.PI / 2).translate(WW / 2, Y, WH / 2), new T.ShaderMaterial({ transparent: true, toneMapped: false, depthWrite: false, uniforms: { uNz, uDay, t: uTime, veil: { value: veil.tex } },
    vertexShader: 'varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec3 vW; uniform sampler2D veil; uniform float t, uDay; ${NOISE}
  /* On regarde ce qu'il y a dessous, au ras du sol : la limite reste à sa place quelle que soit la hauteur de la nappe */
  void main() { vec3 d = vW - cameraPosition; vec2 g = vW.xz + d.xz/d.y*(-${(Y - 0.6).toFixed(1)}), p = vW.xz; float a = gn(p*.16 + vec2(t*.05, t*.02)), b = gn(p*.42 - vec2(t*.07, -t*.03)), n = a*.62 + b*.38;
    float k = texture2D(veil, (g + (n - .5)*7.5)/vec2(${WW.toFixed(1)}, ${WH.toFixed(1)})).r, v = smoothstep(.52, .86, k + (n - .5)*.24); if (v < .01) discard;
    float up = gn(p*.42 - vec2(t*.07, -t*.03) + vec2(-.35, -.35)) - b, bord = smoothstep(1., .55, k); vec3 c = mix(vec3(.61,.65,.80), vec3(.83,.84,.93), smoothstep(.3,.72,n)); c += up*.42*smoothstep(.0,.5,v); c = mix(c, vec3(.93,.93,.98), smoothstep(.5,.8,b)*.45) + bord*.06; c = mix(c*vec3(.23,.29,.47), c, uDay); gl_FragColor = vec4(c, v*.985); }` })); veil.mesh = m; m.renderOrder = 6; m.frustumCulled = false; m.matrixAutoUpdate = false; scene.add(m);
}
/** Sur un mécanisme : ni herbe ni cailloux. */
let siteGrid = null; const onSite = (x, y) => { if (!siteGrid) { siteGrid = new Map(); for (const s of SITES) { const q = World.map().slots[s.id], r = KINDS[s.kind].room + 8; for (let i = Math.floor((q.x - r) / 250); i <= (q.x + r) / 250; i++) for (let j = Math.floor((q.y - r) / 250); j <= (q.y + r) / 250; j++) siteGrid.set(`${i},${j}`, [q.x, q.y, r]); } } const c = siteGrid.get(`${Math.floor(x / 250)},${Math.floor(y / 250)}`); return !!c && Math.hypot(x - c[0], y - c[1]) < c[2]; };
function forest() {
  const st = { Rocks_Diffuse: painted('Rocks_Diffuse', { sol: true, moss: 0.55 }), PathRocks_Diffuse: painted('PathRocks_Diffuse', { sol: true, tint: '#dccbe0' }), Mushrooms: painted('Mushrooms', { sol: true }), Flowers: painted('Flowers', { sol: true, alpha: 0.4 }), Leaves: painted('Leaves', { sol: true, alpha: 0.4, tint: '#a9b98f' }) }, low = (m) => st[m], feet = [];
  for (const q of World.map().props) {
    const t = TREES.has(q.kind), b = BUSH[q.kind], l = LOW[q.kind], turnY = (q.x * 7.3 + q.y * 3.1) % 6.28;
    if (t) { const o = openness(q.x, q.y), far = o < -84; if (far && (q.x + q.y * 3) % 4 < (q.kind === 'saule' ? 2 : 1)) continue; plant(nameOf(q.kind, (q.x + q.y) % 2, far), q.x, q.y, q.s * (q.kind === 'geant' ? 1 : 1.14), ((q.x * 7 + q.y * 3) % 100 - 50) * 0.008, () => toneOf(q.kind), true, null, 0, -0.06); feet.push([q.x, q.y, 105 * q.s]); }
    else if (ROC[q.kind]) { plant(nameOf(ROCS[Math.floor(q.x * 3 + q.y * 7) % 7], Math.floor(q.x + q.y) % 2), q.x, q.y, ROC[q.kind] * q.s, q.x % 6, () => toneOf('roc'), true, null, 0, -0.05); feet.push([q.x, q.y, 60 * q.s]); }
    else if (b) { plant(nameOf(b[0], (q.x + q.y) % 2, openness(q.x, q.y) < -84), q.x, q.y, b[1] * q.s, ((q.x * 7 + q.y * 3) % 100 - 50) * 0.012, () => toneOf(q.kind), true, null, 0, -0.04); feet.push([q.x, q.y, 52 * q.s]); }
    else if (l) { const rock = l[0].startsWith('Rock'), s = l[1] * q.s; plant(l[0], q.x, q.y, s, turnY, low, rock || l[0].startsWith('Bush'), null, 0, q.kind === 'nenuphars' ? -height(q.x, q.y) - 0.38 : -0.03); if (rock || l[0].startsWith('Bush')) feet.push([q.x, q.y, 52 * q.s]); }
  }
  // Pierres plates et cailloux au bord des sentiers
  for (const t of World.map().trails) { if (t.spur) continue; const half = t.main ? ROUTE : SENTE; for (let i = 2; i < t.pts.length - 1; i++) for (let k = 0; k < (t.main ? 3 : 1); k++) { const p = t.pts[i], n = t.pts[i + 1], a = rnd(6.28), d = rnd(-1.25, 1.25) * half, f = rnd(), l = Math.hypot(n.x - p.x, n.y - p.y) || 1, x = p.x + (n.x - p.x) * f - (n.y - p.y) / l * d, y = p.y + (n.y - p.y) * f + (n.x - p.x) / l * d; if (depthOf(x, y) > -46 || rnd() > (t.main ? 0.4 : 0.5) || City.inCity(x, y, 1.04) || onSite(x, y)) continue; plant(['Pebble_Round_1', 'Pebble_Round_3', 'Pebble_Square_2'][(i + k) % 3], x, y, rnd(0.6, 1.05), a, low, false); if (!k && i % 8 === 3) plant(rnd() < 0.5 ? 'RockPath_Round_Thin' : 'RockPath_Round_Small_1', x * 0.4 + p.x * 0.6, y * 0.4 + p.y * 0.6, rnd(0.8, 1.05), a, low, false, null, 0, 0.02); } }
  town(feet); for (const p of plots.values()) { const m = new T.InstancedMesh(p.g, p.m, p.list.length); p.list.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = p.cast; m.receiveShadow = true; if (p.m.userData.depth) m.customDepthMaterial = p.m.userData.depth; m.computeBoundingSphere(); lot(m); } plots.clear();
  // Herbe : de vrais brins, fondus dans la couleur du sol
  const herbe = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); herbe.onBeforeCompile = (s) => { Object.assign(s.uniforms, { t: uTime, hero: uHero, uShade, uWorld, uClear: uArena }); s.vertexShader = 'uniform float t; uniform vec3 hero; varying float vO;\n' + SHADE + s.vertexShader.replace('#include <project_vertex>', `vec4 iw = instanceMatrix*vec4(transformed, 1.); float k = uv.y; iw.x += (sin(t*1.7 + iw.x*.55 + iw.z*.4) + .5*sin(t*3.9 + iw.x*1.9))*.06*k; vec2 away = iw.xz - hero.xz; float d = length(away); iw.xz += normalize(away + .001)*smoothstep(1.,.1,d)*.5*k; iw.y -= smoothstep(1.,.1,d)*.22*k; vO = ombre(vec3(iw.x, 0., iw.z)); vec4 mvPosition = modelViewMatrix*iw; gl_Position = projectionMatrix*mvPosition;`); s.fragmentShader = 'varying float vO;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(.4,.5,.6), vec3(1.), vO);'); };
  const cells = new Map(), c = new T.Color(), A = new T.Color('#4f8d4f'), B = new T.Color('#b2bd5a'), tufts = [sprig(6, 0.42), sprig(8, 0.6)];
  for (let i = 0; i < 330000; i++) { const x = rnd(80, W.WIDTH - 80), y = rnd(80, W.HEIGHT - 80), o = openness(x, y); if (o < -105 || depthOf(x, y) > -38 || rnd() > (o > 34 ? 0.34 : 0.42) * (0.4 + noise(x * 0.006, y * 0.006) * 1.3) || onSite(x, y) || (City.inCity(x, y, 1.03) && City.pave(x, y) < 12)) continue; const tall = rnd() < 0.22 ? 1 : 0, id = `${Math.floor(x / 760)},${Math.floor(y / 760)},${tall}`; let l = cells.get(id); if (!l) cells.set(id, l = []); l.push([x, y, rnd(tall ? 0.4 : 0.24, tall ? 0.64 : 0.42)]); }
  for (const [id, l] of cells) { const m = new T.InstancedMesh(tufts[+id.at(-1)], herbe, l.length); l.forEach(([x, y, s], i) => { at.position.set(x * M, height(x, y) - 0.03, y * M); at.rotation.set(0, x % 6.28, 0); at.scale.set(s * 1.15, s, s * 1.15); at.updateMatrix(); m.setMatrixAt(i, at.matrix); m.setColorAt(i, c.copy(A).lerp(B, noise(x * 0.004 + 3, y * 0.004)).multiplyScalar(0.92 + (x % 1) * 0.16)); }); m.computeBoundingSphere(); lot(m); blades.push(m); }
  return feet;
}

/* ---------- Ponts, passerelles et gués ---------- */
function bridges() {
  for (const b of World.map().bridges) {
    if (b.kind === 'gue') { for (const s of World.stones(b)) { const m = new T.Mesh(stone(0.52, 0.3, 0.44, Math.round(s.x) % 97, { top: 0.82, cut: 8, crown: 2, bevel: 0.07 }), painted('Rocks_Diffuse', { moss: 0.45 })); m.position.set(s.x * M, -0.2, s.y * M); m.rotation.y = s.x; m.castShadow = m.receiveShadow = true; scene.add(m); } continue; }
    const n = b.pts.length, P = (k) => { const f = clamp(k) * (n - 1), i = Math.min(n - 2, Math.floor(f)), t = f - i, u = b.pts[i], v = b.pts[i + 1]; return { x: lerp(u.x, v.x, t), y: lerp(u.y, v.y, t), a: Math.atan2(v.x - u.x, v.y - u.y) }; }, len = b.pts.reduce((s, p, i) => (i ? s + Math.hypot(p.x - b.pts[i - 1].x, p.y - b.pts[i - 1].y) : 0), 0) + 70, H = (k) => World.rise(b, k) * M + 0.1;
    // Il dépasse un peu sur chaque rive
    const E = (k) => { const e = 35 / len, p = P((k - e) / (1 - 2 * e)), end = k < e ? (k - e) * len : k > 1 - e ? (k - 1 + e) * len : 0; return { x: p.x + Math.sin(p.a) * end, y: p.y + Math.cos(p.a) * end, a: p.a }; }, w = b.w * M;
    const o = E(0.5), g = Decor.bridge(b.kind, (k) => { const p = E(k); return { x: (p.x - o.x) * M, z: (p.y - o.y) * M, y: H(k), a: p.a }; }, w, len * M);
    g.position.set(o.x * M, 0, o.y * M); scene.add(g);
  }
}

/* ---------- Lanternes le long des sentiers ---------- */
let haloTex, lampPool, townPool, torch; const lamps = [];
function halo(size, color) { if (!haloTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.85)'); r.addColorStop(0.3, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); haloTex = new T.CanvasTexture(c); } const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.scale.setScalar(size * 2); s.material.toneMapped = false; return s; }
function lanterns() {
  const post = Decor.lampPost(), pool = lampPool = new T.MeshBasicMaterial({ map: haloTex || (halo(1, '#fff'), haloTex), color: '#ffc46a', transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), disc = new T.PlaneGeometry(5.4, 5.4).rotateX(-Math.PI / 2);
  for (const [x, y] of glowAt) { const o = new T.Group(), h = halo(0.9, '#ffb95e'), l = new T.Mesh(disc, townPool ||= pool.clone()); h.position.y = 2.67; l.position.y = 0.05; l.scale.setScalar(0.85); o.add(h, l); o.position.set(x * M, 0, y * M); o.userData.g = post; scene.add(o); lamps.push(o); }
  for (const t of World.map().trails.filter((k) => k.main)) for (let i = 9; i < t.pts.length - 6; i += 17) {
    const p = t.pts[i], n = t.pts[i + 1], d = Math.hypot(n.x - p.x, n.y - p.y) || 1, s = (i / 17 | 0) % 2 ? 1 : -1, x = p.x - (n.y - p.y) / d * s * (ROUTE + 34), y = p.y + (n.x - p.x) / d * s * (ROUTE + 34); if (depthOf(x, y) > -60 || openness(x, y) < -60) continue;
    if (City.inCity(x, y, 1.06)) continue; const o = post.clone(true), h = halo(1.5, '#ffc56b'), l = new T.Mesh(disc, pool); h.position.set(0.7, 1.82, 0); l.position.set(0.7, 0.09, 0); o.add(h, l); o.position.set(x * M, height(x, y), y * M); if (p.x < x) o.rotation.y = Math.PI; o.userData.g = post; scene.add(o); lamps.push(o);
  }
}

/* ---------- Mise en route ---------- */
/** Les tons du peintre, appliqués par chaque matière au moment où elle est posée. */
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', TONS + '\nvec3 CustomToneMapping( vec3 color ) { return nuit(tons(color), color, toneMappingExposure); }');
/** Même calcul, pour la brume et le fond. */
function tone(c) { const f = (x) => { x = Math.max(0, x) * 0.92; return Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)) ** (1 / 2.2); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k); let v = [c.r, c.g, c.b].map(f); const l = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11; v = mix([l, l, l], v, 0.74).map((q, i) => q * [0.985, 0.965, 1.03][i]); v = mix(v, v.map((q, i) => q * [0.72, 0.98, 1.1][i] + [0, 0.012, 0.035][i]), (1 - smooth(0.05, 0.55, l)) * 0.6); v = mix(v, v.map((q, i) => q * [1.05, 1.01, 0.92][i]), smooth(0.45, 0.9, l) * 0.7); v = mix(v, v.map((q) => q * q * (3 - 2 * q)), 0.22); return new T.Color(...v); }
export function start(canvas) {
  const probe = document.createElement('canvas').getContext('webgl2'), x = probe?.getExtension('WEBGL_debug_renderer_info'); gpu = String(probe?.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : probe.RENDERER)); probe?.getExtension('WEBGL_lose_context')?.loseContext(); software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu); if (software) level = 4; else if (matchMedia('(pointer: coarse)').matches) level = ceiling = 1;
  // Directement à l'écran : pas de tampon intermédiaire, le lissage des bords est offert par la puce des téléphones
  const context = canvas.getContext('webgl2', { alpha: false, antialias: !software, depth: true, stencil: false, powerPreference: 'high-performance' }); renderer = new T.WebGLRenderer({ canvas, context, antialias: !software }); renderer.shadowMap.enabled = false; renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.toneMapping = T.CustomToneMapping; uWorld.value.set(WW, WH);
  scene = new T.Scene(); const haze = tone(MIST); haze0.copy(haze); scene.background = haze; scene.fog = new T.Fog(haze, 30, 62); camera = new T.PerspectiveCamera(40, 1, 0.5, 160);
  const sky = new T.HemisphereLight('#b8d2e6', '#4a6458', 1.75); sun = new T.DirectionalLight('#ffe6c0', 3.1); sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -29, right: 29, top: 29, bottom: -29, near: 1, far: 90 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; fill = new T.DirectionalLight('#ffe2c4', 0.85); skyL = sky; scene.add(sky, sun, sun.target, fill, fill.target); for (const l of [sky, sun, fill]) l.layers.enable(1);
  const field = fieldMap(), feet = forest(); ground(pathMap(), field, footMap(feet)); const river = new T.Mesh(new T.PlaneGeometry(WW, WH).rotateX(-Math.PI / 2).translate(WW / 2, -0.4, WH / 2), waterMat(field, false)); scene.add(river);
  const pond = waterMat(field, true); for (const p of World.map().props) if (p.kind === 'mare') { const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pond); m.scale.set(6.6 * p.s, 1, 4.6 * p.s); m.position.set(p.x * M, height(p.x, p.y) + 0.05, p.y * M); scene.add(m); }
  bridges(); lanterns(); mists();
  torch = new T.Mesh(new T.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: haloTex, color: '#ffb765', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); torch.renderOrder = 3; scene.add(torch);
  { const n = 90, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([rnd(-14, 14), rnd(0.4, 5), rnd(-14, 14)], i * 3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); dust = new T.Points(g, new T.PointsMaterial({ map: haloTex, color: '#ffe7a8', size: 0.3, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); dust.frustumCulled = false; scene.add(dust); }
  Decor.open(scene); openRubans(scene); Spells.open(scene); camera.layers.enable(1); camera.layers.enable(2);
}
export function size(w, h) { const L = LEVELS[level]; ratio = Math.min(Math.max(1, devicePixelRatio || 1), L.out); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); for (const m of blades) m.visible = L.grass; size.w = w; size.h = h; }

/** Heure du monde : jour de 1 (plein jour) à 0 (nuit noire), soir de 0 à 1 (lumière dorée). Quelques couleurs changent, rien n'est recalculé. */
const SUN = [new T.Color('#ffe6c0'), new T.Color('#ff9a5c')], SKY = [new T.Color('#a9d3ea'), new T.Color('#c9a5c4')], hz = new T.Color();
export function hour(jour, soir) {
  renderer.toneMappingExposure = uDay.value = jour; sun.color.copy(SUN[0]).lerp(SUN[1], soir * 0.75); skyL.color.copy(SKY[0]).lerp(SKY[1], soir * 0.7);
  hz.copy(haze0).lerp(SUN[1], soir * 0.25).lerp(BLEU, (1 - jour) * 0.9); scene.background.copy(hz); scene.fog.color.copy(hz); uLeaf.value.set(sun.color.r * 0.77 + skyL.color.r * 0.534 + 0.17, sun.color.g * 0.77 + skyL.color.g * 0.534 + 0.13, sun.color.b * 0.77 + skyL.color.b * 0.534 + 0.094); if (lampPool) lampPool.opacity = 0.26 + 0.5 * (1 - jour); Decor.dusk(jour); if (townPool) townPool.opacity = 0.05 + 0.6 * (1 - jour); torch.material.opacity = 0.42 * (1 - jour);
}
/** Un dessin posé debout dans le décor, face à la caméra (lieux et monuments pas encore modélisés). */
/** Un objet du monde : modèle 3D s'il existe, sinon ancien dessin dressé. x, y : unités de la carte. */
export function place(key, x, y, s = 1, ry = 0, lift = 0) { if (!Decor.has(key)) return false; return Decor.place(key, x * M, 0.02 + lift * M, y * M, s, ry); }
/** Rayon, ombre ou rainure tendus entre deux points de la carte (js/ui3d/enigmes.js). lift, w : en pas. */
export const ruban = (kind, a, b, lift, w, color, k) => ruban3(kind, { x: a.x * M, z: a.y * M }, { x: b.x * M, z: b.y * M }, lift * M, w * M, color, k);
/** Sorts en volume du combat : { kind, el, x, y, h, power, wait, big }, en unités de la carte. */
export const spell = (o) => Spells.cast({ ...o, x: o.x * M, z: o.y * M, h: (o.h || 50) * M, from: o.from && { x: o.from.x * M, z: o.from.y * M, h: o.from.h * M } });
export const warm = () => Spells.warm(renderer, camera);
export const flies = (l) => Decor.butterflies(l.map((f) => ({ ...f, x: f.x * M, y: f.y * M, h: f.h * M })));
export function board(id, art, x, y, s = 1, lift = 0) {
  let b = boards.get(id); if (!b || b.userData.art !== art) { if (b) b.removeFromParent(); const t = new T.CanvasTexture(art.img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; b = new T.Mesh(new T.PlaneGeometry(art.w * M, art.h * M).translate(0, (art.h / 2 - 8) * M, 0), new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.25 })); b.userData.art = art; b.rotation.x = PITCH - Math.PI / 2 + Math.PI / 2 - 0.92; boards.set(id, b); scene.add(b); }
  b.rotation.x = -PITCH; b.scale.setScalar(s); b.position.set(x * M, height(x, y) * 0 + 0.04 + lift * M, y * M); b.userData.seen = turn; return b;
}
/** La caméra est haute et tasse les gens : on les étire et on les penche un peu vers le haut de l'écran, le héros surtout. */
/** Place quelqu'un dans le monde : { id, look, x, y, h, face (angle), pace (0 à 1), tall }. */
function folk(dt, list) {
  for (const f of list) {
    let p = people.get(f.id); if (p && p.key !== f.key) { p.who.dispose(); people.delete(f.id); p = null; }
    if (!p) { const who = alive(f.look, f.idle, f.arme); scene.add(who.root); people.set(f.id, p = { who, root: who.root, key: f.key, face: f.face, tall: (f.tall || 1) * 2.7 }); who.root.traverse((q) => { if (q.isLight) q.layers.enable(1); }); }
    p.seen = turn; p.root.visible = true; p.root.position.set(f.x * M, Math.max(0, height(f.x, f.y)) * 0 + (f.h || 0) * M, f.y * M); { const t = f.tall || 1; p.root.scale.set(t, t * (p.who.hero ? 1.2 : 1.08) * (f.sy || 1), t); } const d = Math.atan2(Math.sin(f.face - p.face), Math.cos(f.face - p.face)); p.face += d * Math.min(1, dt * 11); p.root.rotation.y = p.face; p.lean = (p.lean || 0) + ((f.joy ? -0.34 : f.bow ? 0.62 : p.who.hero ? -0.24 : -0.15 * Math.min(1, p.pace || 0)) - (p.lean || 0)) * Math.min(1, dt * (f.bow || p.lean > 0.05 ? 13 : 5)); p.root.rotation.x = p.lean; if (!!f.joy !== !!p.joy) { p.joy = f.joy; p.root.traverse((q) => { if (q.name === 'arme' || q.name === 'lame') q.visible = !f.joy; }); } p.pace = p.who.move(dt, f.pace || 0, f.stride); if (f.shot && p.shot !== f.shot.id) { p.shot = f.shot.id; p.who.act(f.shot.clip, f.shot.last, f.shot.stay, f.shot.loop); } p.who.hold(dt); if (f.hide) p.root.visible = false; if (f.tip) p.root.rotation.z = f.tip; else p.root.rotation.z = 0;
  }
  for (const [id, p] of people) if (p.seen !== turn) { p.root.visible = false; if (people.size > 26) { p.who.dispose(); people.delete(id); } }
}
/** Ombre d'une personne : une tache douce, étirée dans le sens du soleil. Rien à recalculer. */
let blobs; const blobAt = new T.Object3D();
function shadows() {
  if (!blobs) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.45, 'rgba(255,255,255,.72)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); blobs = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#0e2430', alphaMap: null, map: new T.CanvasTexture(c), transparent: true, opacity: 0.5, depthWrite: false }), 40); blobs.frustumCulled = false; blobs.renderOrder = 2; scene.add(blobs); }
  let n = 0; for (const p of people.values()) { if (!p.root.visible || n >= 40) continue; const k = p.tall / 2.7; blobAt.position.set(p.root.position.x + 0.32 * k, Math.max(0, height(p.root.position.x / M, p.root.position.z / M)) + 0.07, p.root.position.z + 0.2 * k); blobAt.rotation.y = -0.65; blobAt.scale.set(2 * k, 1, 0.86 * k); blobAt.updateMatrix(); blobs.setMatrixAt(n++, blobAt.matrix); } blobs.count = n; blobs.instanceMatrix.needsUpdate = true;
}
/** Dessine une image. cam : caméra du jeu. hero et les autres : voir folk(). */
/** center : { x, y, open } pour un combat, où aucun héros ne se promène. */
export function render(dt, cam, list, center = null) {
  turn++; uTime.value += dt; Decor.settle(); settleRubans(); const hero = list[0]; folk(dt, list); const p = center ? { pace: 0, root: { position: new T.Vector3(center.x * M, 0, center.y * M) } } : people.get(hero.id); uArena.value.set(center ? center.x * M : 0, center ? center.y * M : 0, center ? 9 : 0); if (center) uHero.value.set(0, -99, 0); else uHero.value.copy(p.root.position); uPace.value += (p.pace - uPace.value) * Math.min(1, dt * 6);
  for (const b of boards.values()) b.visible = b.userData.seen === turn - 1 || b.userData.seen === turn;
  // Même point de vue que la caméra du jeu : inclinaison, recul, focale, et point de fuite décalé
  const x = cam.x * M, z = cam.y * M, D = cam.D * M; camera.aspect = cam.w / cam.h; camera.fov = 2 * Math.atan(cam.h / 2 / cam.F) * 57.29578; camera.position.set(x - cam.sin * D * COS * 1, D * SIN, z + cam.cos * D * COS); camera.up.set(0, 1, 0); camera.lookAt(x, 0, z); camera.setViewOffset(cam.w, cam.h, 0, cam.h / 2 - cam.cy, cam.w, cam.h); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  uView.value.set(p.root.position.x, p.root.position.y + 0.9, p.root.position.z).applyMatrix4(camera.matrixWorldInverse); uView.value.z *= -1; uOpen.value = center ? center.open : City.inCity(p.root.position.x / M, p.root.position.z / M) ? 0.1 : 0.07; uInk.value = 1.1; uCape.value.set(p.pace * 0.5, 0, uTime.value * (3 + p.pace * 6));
  sun.position.set(x - 15, 30, z - 13); sun.target.position.set(x, 0, z - 3); fill.position.set(x + 5, 9, z + 14); fill.target.position.set(x, 0, z); dust.position.set(x, 0, z); if (turn % 8 === 1) near(x, z, 15 + 24 * camera.aspect);
  for (const l of lamps) { l.visible = !(center && Math.hypot(l.position.x - center.x * M, l.position.z - center.y * M) < 8) && Math.abs(l.position.x - x) < 26 && Math.abs(l.position.z - z) < 40; }
  torch.visible = !center && torch.material.opacity > 0.02; torch.position.set(p.root.position.x, 0.12, p.root.position.z); shadows(); Spells.step(center ? dt : 9, camera); renderer.render(scene, camera);
  // Le temps réel entre deux images décide de la finesse ; une longue pause (onglet caché, menu) ne compte pas
  const now = performance.now(), ms = now - stamp; stamp = now; tune(ms);
}
/** Coût de la dernière image, toutes passes comprises (contrôles). */
export const stats = () => ({ ...renderer.info.render, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures });
export const probe = () => ({ T, renderer, scene, camera, sun, lots });

/** Outils (tools/carte.py) : une tuile du monde vu du ciel. mask : seulement les ombres, blanches au soleil et noires dessous. */
let floorMask = null;
export function photo(n, col, row, mask = false) {
  const w = WW / n, h = WH / n, x = (col + 0.5) * w, z = (row + 0.5) * h, c = new T.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 130); scene.fog = null; dust.visible = veil.mesh.visible = torch.visible = false; Decor.settle(); for (const l of lamps) l.visible = true; for (const p of people.values()) p.root.visible = false; for (const l of lots) if (!l.on) { l.on = true; scene.add(l.m); }
  c.position.set(x, 70, z + 0.01); c.up.set(0, 0, -1); c.lookAt(x, 0, z); c.updateProjectionMatrix(); c.updateMatrixWorld(); uView.value.set(0, 0, 0.001); uHero.value.set(0, -99, 0); c.layers.enable(1);
  sun.position.set(x - 15, 30, z - 13); sun.target.position.set(x, 0, z); sun.target.updateMatrixWorld(); fill.position.set(x + 5, 9, z + 14); fill.target.position.set(x, 0, z);
  if (mask) { if (!floorMask) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = true; sun.castShadow = true; scene.background = new T.Color('#fff'); floorMask = new T.Mesh(new T.PlaneGeometry(WW, WH).rotateX(-Math.PI / 2).translate(WW / 2, 0.03, WH / 2), new T.ShadowMaterial({ color: '#000', opacity: 1 })); floorMask.receiveShadow = true; scene.add(floorMask); } scene.traverse((q) => { if (q.material && q !== floorMask) { q.material.colorWrite = false; q.material.depthWrite = false; q.material.depthTest = false; } if (q.isSprite) q.visible = false; }); }
  renderer.render(scene, c); return renderer.domElement.toDataURL('image/png');
}
