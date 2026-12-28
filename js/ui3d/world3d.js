// Le monde en 3D : sol, eau, forêt, ponts, lanternes et personnages, construits depuis la carte du jeu (systems/terrain.js).
// La caméra est exactement celle de js/ui/camera.js : l'interface dessinée par-dessus tombe toujours juste.
// 50 unités de la carte = 1 mètre ici. Aucune règle de jeu dans ce fichier.
import * as T from '../vendor/three.module.min.js';
import { clamp, fbm, lerp, noise, rnd, smooth } from './light.js';
import { BARK, FLORA, NOISE, foliage, leafOf, painted, sprig, uArena, uHero, uNz, uOpen, uPace, uTime, uView } from './models.js';
import { alive, uCape, uInk } from './people.js';
import { makePainter } from './painter.js';
import * as Decor from './decor.js';
import * as Spells from './spells.js';
import * as W from '../data/world-config.js';
import * as World from '../systems/world.js';
import { depthOf, openness } from '../systems/terrain.js';
import { PITCH } from '../ui/camera.js';

const M = 1 / 50, SIN = Math.sin(PITCH), COS = Math.cos(PITCH), WW = W.WIDTH * M, WH = W.HEIGHT * M, MIST = new T.Color('#7fb0b8');
let renderer, scene, camera, painter, sun, fill, dust, ratio = 1, lag = 16, turn = 0, last = null, level = 0, fixed = false, software = false, gpu = '', stamp = 0;
/** Paliers de finesse, en points réels par point d'écran : out = image finale, deco = décor. folk : personnages (points au plus).
    Le jeu descend s'il peine et remonte quand il respire. Un téléphone ne passe jamais sous 1,55 : au-dessous, l'image se voit en carrés. Le dernier palier est réservé aux ordinateurs sans carte graphique. */
const LEVELS = [{ out: 3, deco: 2.7, folk: 2.3e6, grass: true }, { out: 3, deco: 2.3, folk: 2e6, grass: true }, { out: 2.6, deco: 1.9, folk: 1.5e6, grass: true }, { out: 2.2, deco: 1.55, folk: 1e6, grass: false }, { out: 1, deco: 0.6, folk: 1.6e5, grass: false }];
const floor = () => (software ? 4 : 3), times = []; let settled = 0, ceiling = 0, good = 0;
/** Durée médiane des dernières images : un à-coup isolé (chargement, compilation) ne compte pas. */
function tune(ms) {
  if (fixed || document.hidden || ms > 900) { times.length = 0; return; } settled += ms; if (settled < 5000) return;   // la première seconde de jeu compile encore ses matières
  times.push(ms); if (times.length < 90) return; const mid = times.sort((a, b) => a - b)[45]; times.length = 0; lag = mid;
  if (mid > 37 && level < floor()) { ceiling = level + 1; level++; good = 0; size(size.w, size.h); }                  // 30 images par seconde suffisent (mode économie d'énergie)
  else if (mid < 20) { if (++good > 5 && level > ceiling) { level--; good = 0; size(size.w, size.h); } } else good = 0;
}
/** Finesse imposée (contrôle des écrans) : n = 0 à 4. */
export function hold(n = 0) { fixed = true; level = n; if (size.w) size(size.w, size.h); }
export const health = () => ({ gpu, software, level, fps: Math.round(1000 / Math.max(1, lag)) });
const shade = { x: NaN, z: 0, n: 0 }, people = new Map(), boards = new Map(), blades = [];

/* ---------- Relief : plat là où l'on marche, il se soulève dans les fourrés et se creuse sous la rivière ---------- */
export function height(x, y) {
  const o = openness(x, y), w = depthOf(x, y), h = smooth(-90, -380, o) * (1.6 + fbm(x * M * 0.09, y * M * 0.09) * 3.4) + (fbm(x * M * 0.2, y * M * 0.2) - 0.5) * 0.16 * smooth(20, -40, o);
  return lerp(h, -1.15, smooth(-34, 12, w));
}
/** Sentiers et clairières, dessinés une fois : bords doux, que le sol peint rendra irréguliers. */
function pathMap() {
  const N = 1900, c = document.createElement('canvas'), g = c.getContext('2d'), k = N / W.WIDTH, { trails, discs } = World.map(); c.width = c.height = N; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.lineCap = g.lineJoin = 'round';
  const line = (t, w, a) => { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w * k; g.beginPath(); t.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x * k, p.y * k)); g.stroke(); };
  for (const [s, a] of [[1.5, 0.16], [1.25, 0.24], [1, 0.4], [0.72, 0.6]]) { for (const t of trails) line(t, (t.main ? 92 : 56) * s, a * (t.main ? 1 : 0.8)); }
  for (const d of discs) { const r = d.r * (d.key === 'camp' ? 0.72 : 0.62) * k, q = g.createRadialGradient(d.x * k, d.y * k, 0, d.x * k, d.y * k, r); q.addColorStop(0, `rgba(255,255,255,${d.key === 'camp' ? 0.85 : 0.6})`); q.addColorStop(0.6, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect((d.x - d.r) * k, (d.y - d.r) * k, d.r * 2 * k, d.r * 2 * k); }
  const t = new T.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return t;
}
/** Ombre douce au pied des arbres et des rochers : elle les ancre au sol. */
function footMap(feet) {
  const N = 2048, c = document.createElement('canvas'), g = c.getContext('2d'), k = N / W.WIDTH; c.width = c.height = N; g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  for (const [x, y, r] of feet) { const q = g.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(0.5, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect((x - r) * k, (y - r) * k, r * 2 * k, r * 2 * k); }
  const t = new T.CanvasTexture(c); t.flipY = false; return t;
}
/** Ouverture de la forêt (rouge) et eau (vert), tous les 20 pas. */
function fieldMap() {
  const N = 381, a = new Uint8Array(N * N * 4), q = (v) => clamp((v + 160) / 255) * 255; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * 20, y = j * 20; a.set([q(openness(x, y)), q(depthOf(x, y)), World.groveAt(x, y) * 40, 255], (j * N + i) * 4); }
  const t = new T.DataTexture(a, N, N); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}

function ground(paths, field, feet) {
  const mat = new T.MeshStandardMaterial({ roughness: 1 }); mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uNz, paths: { value: paths }, field: { value: field }, feet: { value: feet } }); s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;');
    s.fragmentShader = `varying vec3 vW; uniform sampler2D paths, field, feet;\n${NOISE}` + s.fragmentShader.replace('#include <color_fragment>', `{ vec2 p = vW.xz, u = p/vec2(${WW.toFixed(1)}, ${WH.toFixed(1)}); vec4 f = texture2D(field, u); float o = f.r*255. - 160., w = f.g*255. - 160.;
      float a = gn(p*.9)*.6 + gn(p*2.3)*.4, b = gn(vec2(p.x*7. + p.y*2., p.y*1.6 - p.x*.5)), e = gn(p*11.), big = gn(p*.13 + 7.)*.65 + gn(p*.31)*.35;
      vec3 herbe = mix(vec3(.052,.16,.108), vec3(.112,.253,.122), smoothstep(.25,.62,big*.6 + a*.4)); herbe = mix(herbe, vec3(.24,.38,.15), smoothstep(.55,.85,big*.5 + a*.5)*.6); herbe = mix(herbe, vec3(.03,.105,.095), smoothstep(-30.,-120.,o)*.75);
      vec3 terre = mix(vec3(.44,.325,.19), vec3(.61,.48,.285), a); float peb = smoothstep(.74,.8,gn(p*6. + 30.)); terre = mix(terre, terre*vec3(.84,.82,.86), peb*.4);
      float k = smoothstep(.3,.62, texture2D(paths, u).r + (a - .5)*.34 + (e - .5)*.1); vec3 c = mix(herbe, terre, k); c = mix(c, vec3(.5,.43,.29), smoothstep(-44.,-24.,w + (a - .5)*14.)*.85); c = mix(c, vec3(.13,.24,.24), smoothstep(-14.,14.,w));
      c *= .9 + .2*a + .1*(b - .5) + .07*(e - .5); c = mix(c, c*vec3(.8,.95,1.02), (1. - k)*smoothstep(.6,.2,a)*.6); c = mix(c, c*vec3(.3,.44,.5), texture2D(feet, u).r*.8); diffuseColor.rgb = c; }`); };
  const G = 6, S = 48; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const g = new T.PlaneGeometry(WW / G, WH / G, S, S).rotateX(-Math.PI / 2).translate((i + 0.5) * WW / G, 0, (j + 0.5) * WH / G), p = g.attributes.position, n = g.attributes.normal; for (let k = 0; k < p.count; k++) { const x = p.getX(k) / M, y = p.getZ(k) / M, h = height(x, y), e = 24; p.setY(k, h); const v = new T.Vector3((height(x - e, y) - height(x + e, y)) / (2 * e * M), 1, (height(x, y - e) - height(x, y + e)) / (2 * e * M)).normalize(); n.setXYZ(k, v.x, v.y, v.z); } g.computeBoundingSphere(); const m = new T.Mesh(g, mat); m.receiveShadow = true; scene.add(m); }
  // La plaine continue au-delà de la carte, sous la brume
  const far = new T.Mesh(new T.PlaneGeometry(WW * 2, WH * 2).rotateX(-Math.PI / 2).translate(WW / 2, -1.2, WH / 2), new T.MeshStandardMaterial({ color: '#2f5a55', roughness: 1 })); scene.add(far);
}
/** L'eau : bleu profond au milieu, claire au bord, avec une écume qui respire. */
const waterMat = (field, pond) => new T.ShaderMaterial({ transparent: true, uniforms: { uNz, t: uTime, field: { value: field } }, vertexShader: 'varying vec3 vW; varying vec2 vU; void main() { vU = uv; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vW; varying vec2 vU; uniform float t; uniform sampler2D field; ${NOISE}
  void main() { vec2 p = vW.xz; float n = gn(p*.9 + vec2(t*.10, t*.22)), m = gn(p*2.4 - vec2(t*.16, t*.1)); ${pond ? 'float w = (1. - length(vU - .5)*2.)*70. - 22. + (n - .5)*9.; if (w < -20.) discard;' : `float w = texture2D(field, p/vec2(${WW.toFixed(1)}, ${WH.toFixed(1)})).g*255. - 160.; if (w < -46.) discard;`}
    vec3 c = mix(vec3(.17,.42,.44), vec3(.045,.2,.3), smoothstep(-14., 46., w)); c += vec3(.05,.11,.11)*smoothstep(.55,.78, n*.6 + m*.4); float trait = smoothstep(.025,.0, abs(gn(vec2(p.x*.7, p.y*2.2) + t*.12) - .52))*smoothstep(0.,30.,w); c += trait*vec3(.16,.2,.19);
    float ec = smoothstep(.52,.6, n*.5 + m*.35 + smoothstep(4.,-22.,w)*.42); c = mix(c, vec3(.72,.82,.78), ec*smoothstep(16.,-10.,w)*.75); gl_FragColor = vec4(c, ${pond ? 'smoothstep(-20.,-12.,w)*.94' : '.9'}); }` });

/* ---------- Forêt : chaque plante de la carte devient un modèle, dessiné seulement quand il est à l'écran ---------- */
const KIND = { chene: ['CommonTree_5', 'chene', 1.02], hetre: ['CommonTree_3', 'hetre', 0.86], bouleau: ['CommonTree_2', 'tilleul', 0.8], pommier: ['CommonTree_5', 'verger', 0.86], cerisier: ['CommonTree_5', 'cerisier', 0.86], pin: ['Pine_5', 'sapin', 0.84], sapin: ['Pine_2', 'sapin', 0.92], erable: ['CommonTree_1', 'erable', 0.86], saule: ['TwistedTree_5', 'saule', 0.4], peuplier: ['CommonTree_3', 'tilleul', 1], geant: ['TwistedTree_1', 'chene', 0.72] };
const LOW = { fougere: ['Fern_1', 0.13], hortensia: ['Bush_Common_Flowers', 0.6], rosier: ['Bush_Common_Flowers', 0.6], baies: ['Bush_Common', 0.58], buisson: ['Bush_Common', 0.68], spores: ['Mushroom_Laetiporus', 0.5], fleurs: ['Flower_3_Group', 0.34], lys: ['Flower_4_Group', 0.3], bruyere: ['Bush_Common_Flowers', 0.42], clochette: ['Flower_4_Group', 0.28], tournelune: ['Flower_3_Group', 0.4], roseau: ['Plant_1', 0.75], champignon: ['Mushroom_Common', 1.6], rocher: ['Rock_Medium_1', 0.42], tronc: ['Rock_Medium_3', 0.34], souche: ['Rock_Medium_2', 0.36], nenuphars: ['Plant_7_Big', 0.8], morsure: ['Rock_Medium_2', 0.3], soleil: ['Rock_Medium_3', 0.36] };
const PALETTES = { verger: ['#2d5a4c', '#66905c', '#b8bd7c'], cerisier: ['#5a4a62', '#a77b8c', '#d9b3b8'], erable: ['#4c4a3e', '#8d7246', '#c4a368'], saule: ['#28584f', '#5a8a62', '#a3b878'] }, extra = {};
const leaves = (map, pal) => (PALETTES[pal] ? (extra[map + pal] ||= foliage(map, PALETTES[pal], 0.07)) : leafOf(map, pal, 0.07));
const CELL = 340, plots = new Map(), at = new T.Object3D();
/** Range une plante dans son carré de terrain. */
function plant(kind, x, y, s, turnY, mat, cast, part = null, tilt = 0, dy = 0) {
  const id = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`; at.position.set(x * M, height(x, y) + dy, y * M); at.rotation.set(tilt, turnY, tilt * 0.7); at.scale.setScalar(s); at.updateMatrix();
  for (const f of FLORA[kind]) { const m = mat(f.m); if (!m || (part && !part(f.m))) continue; const k = `${id}|${f.g.id}|${m.id}|${cast}`; let p = plots.get(k); if (!p) plots.set(k, p = { g: f.g, m, cast, list: [] }); p.list.push(at.matrix.clone()); }
}
function forest() {
  const st = { Rocks_Diffuse: painted('Rocks_Diffuse', { moss: 0.55 }), PathRocks_Diffuse: painted('PathRocks_Diffuse', { tint: '#d8cbb4' }), Mushrooms: painted('Mushrooms'), Flowers: painted('Flowers', { alpha: 0.4 }), Leaves: painted('Leaves', { alpha: 0.4, tint: '#a9b98f' }), Leaves_NormalTree_C: leafOf('Leaves_NormalTree_C', 'buisson', 0.03), Leaves_TwistedTree_C: leafOf('Leaves_TwistedTree_C', 'chene', 0.03) }, low = (m) => st[m], feet = [], wood = (m) => !!BARK[m];
  for (const q of World.map().props) {
    const t = KIND[q.kind], l = LOW[q.kind], turnY = (q.x * 7.3 + q.y * 3.1) % 6.28;
    if (t) { const o = openness(q.x, q.y); if (o < -240 && (q.x + q.y) % 2 < 1) continue; const s = t[2] * q.s, deep = o < -185; plant(t[0], q.x, q.y, s, turnY, (m) => BARK[m] || leaves(m, t[1]), true, deep ? (m) => !wood(m) : null, ((q.x % 7) - 3) * 0.012, -0.2); feet.push([q.x, q.y, 105 * q.s]); }
    else if (l) { const rock = l[0].startsWith('Rock'), s = l[1] * q.s; plant(l[0], q.x, q.y, s, turnY, low, rock || l[0].startsWith('Bush'), null, 0, q.kind === 'nenuphars' ? -height(q.x, q.y) - 0.38 : -0.03); if (rock || l[0].startsWith('Bush')) feet.push([q.x, q.y, 52 * q.s]); }
  }
  // Pierres plates et cailloux au bord des sentiers
  for (const t of World.map().trails) for (let i = 4; i < t.pts.length; i += t.main ? 5 : 11) { const p = t.pts[i], a = rnd(6.28), d = rnd(6, t.main ? 58 : 34), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (depthOf(x, y) > -40) continue; plant(['Pebble_Round_1', 'Pebble_Round_3', 'Pebble_Square_2'][i % 3], x, y, rnd(0.6, 1.15), a, low, false); if (t.main && rnd() < 0.05) plant('RockPath_Round_Thin', p.x, p.y, 0.95, a, low, false, null, 0, 0.02); }
  for (const p of plots.values()) { const m = new T.InstancedMesh(p.g, p.m, p.list.length); p.list.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = p.cast; m.receiveShadow = true; if (p.m.userData.depth) m.customDepthMaterial = p.m.userData.depth; m.computeBoundingSphere(); scene.add(m); } plots.clear();
  // Herbe : de vrais brins, fondus dans la couleur du sol
  const herbe = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 1 }); herbe.onBeforeCompile = (s) => { s.uniforms.t = uTime; s.uniforms.hero = uHero; s.vertexShader = 'uniform float t; uniform vec3 hero;\n' + s.vertexShader.replace('#include <project_vertex>', `vec4 iw = instanceMatrix*vec4(transformed, 1.); float k = uv.y; iw.x += (sin(t*1.7 + iw.x*.55 + iw.z*.4) + .5*sin(t*3.9 + iw.x*1.9))*.06*k; vec2 away = iw.xz - hero.xz; float d = length(away); iw.xz += normalize(away + .001)*smoothstep(1.,.1,d)*.5*k; iw.y -= smoothstep(1.,.1,d)*.22*k; vec4 mvPosition = modelViewMatrix*iw; gl_Position = projectionMatrix*mvPosition;`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); };
  const cells = new Map(), c = new T.Color(), A = new T.Color('#4f8a63'), B = new T.Color('#86ab70'), tufts = [sprig(6, 0.42), sprig(8, 0.6)];
  for (let i = 0; i < 60000; i++) { const x = rnd(80, W.WIDTH - 80), y = rnd(80, W.HEIGHT - 80), o = openness(x, y); if (o < -105 || depthOf(x, y) > -38 || rnd() > (o > 34 ? 0.1 : 0.42) * (0.4 + noise(x * 0.006, y * 0.006) * 1.3)) continue; const tall = rnd() < 0.22 ? 1 : 0, id = `${Math.floor(x / 760)},${Math.floor(y / 760)},${tall}`; let l = cells.get(id); if (!l) cells.set(id, l = []); l.push([x, y, rnd(tall ? 0.4 : 0.24, tall ? 0.64 : 0.42)]); }
  for (const [id, l] of cells) { const m = new T.InstancedMesh(tufts[+id.at(-1)], herbe, l.length); l.forEach(([x, y, s], i) => { at.position.set(x * M, height(x, y) - 0.03, y * M); at.rotation.set(0, x % 6.28, 0); at.scale.set(s * 1.15, s, s * 1.15); at.updateMatrix(); m.setMatrixAt(i, at.matrix); m.setColorAt(i, c.copy(A).lerp(B, noise(x * 0.004 + 3, y * 0.004)).multiplyScalar(0.92 + (x % 1) * 0.16)); }); m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); blades.push(m); }
  return feet;
}

/* ---------- Ponts, passerelles et gués ---------- */
function bridges() {
  const wood = new T.MeshStandardMaterial({ color: '#a97c50', roughness: 1 }), dark = new T.MeshStandardMaterial({ color: '#6b4c36', roughness: 1 }), box = new T.BoxGeometry(1, 1, 1), pole = new T.CylinderGeometry(1, 1.15, 1, 8), planks = [], poles = [], q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  const beam = (a, b, r) => { const d = b.clone().sub(a), l = d.length(); poles.push(new T.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q.clone().setFromUnitVectors(up, d.normalize()), new T.Vector3(r, l, r))); };
  for (const b of World.map().bridges) {
    if (b.kind === 'gue') { for (const s of World.stones(b)) { const [f] = FLORA.Rock_Medium_2, m = new T.Mesh(f.g, painted('Rocks_Diffuse', { moss: 0.3 })); m.scale.set(0.27, 0.22, 0.27); m.position.set(s.x * M, -0.42, s.y * M); m.rotation.y = s.x; m.castShadow = m.receiveShadow = true; scene.add(m); } continue; }
    const n = b.pts.length, P = (k) => { const f = clamp(k) * (n - 1), i = Math.min(n - 2, Math.floor(f)), t = f - i, u = b.pts[i], v = b.pts[i + 1]; return { x: lerp(u.x, v.x, t), y: lerp(u.y, v.y, t), a: Math.atan2(v.x - u.x, v.y - u.y) }; }, len = b.pts.reduce((s, p, i) => (i ? s + Math.hypot(p.x - b.pts[i - 1].x, p.y - b.pts[i - 1].y) : 0), 0) + 70, N = Math.round(len / 15), H = (k) => World.rise(b, k) * M + 0.1;
    // Il dépasse un peu sur chaque rive
    const E = (k) => { const e = 35 / len, p = P((k - e) / (1 - 2 * e)), end = k < e ? (k - e) * len : k > 1 - e ? (k - 1 + e) * len : 0; return { x: p.x + Math.sin(p.a) * end, y: p.y + Math.cos(p.a) * end, a: p.a }; }, w = b.w * M;
    if (b.kind === 'rondin') { for (let i = 0; i < 6; i++) { const a = E(i / 6), c = E((i + 1) / 6); beam(new T.Vector3(a.x * M, H(i / 6) - 0.16, a.y * M), new T.Vector3(c.x * M, H((i + 1) / 6) - 0.16, c.y * M), 0.36); } continue; }
    for (let i = 0; i <= N; i++) { const p = E(i / N); planks.push(new T.Matrix4().compose(new T.Vector3(p.x * M, H(i / N) - 0.06, p.y * M), q.clone().setFromEuler(new T.Euler(0, p.a + rnd(-0.03, 0.03), 0)), new T.Vector3(w * 2 + rnd(0.05, 0.25), 0.1, 0.26))); }
    const R = Math.max(3, Math.round(len / 62)); for (const s of [-1, 1]) { let was = null; for (let i = 0; i <= R; i++) { const k = i / R, p = E(k), x = p.x * M + Math.cos(p.a) * s * (w + 0.06), z = p.y * M - Math.sin(p.a) * s * (w + 0.06), y = H(k), top = new T.Vector3(x, y + (b.kind === 'cordes' ? 0.8 : 0.92), z); beam(new T.Vector3(x, y - 0.5, z), top, 0.075); if (was) beam(was, top, b.kind === 'cordes' ? 0.028 : 0.05); was = top; } }
  }
  for (const [l, g, m] of [[planks, box, wood], [poles, pole, dark]]) { if (!l.length) continue; const k = new T.InstancedMesh(g, m, l.length); l.forEach((a, i) => k.setMatrixAt(i, a)); k.castShadow = k.receiveShadow = true; k.frustumCulled = false; scene.add(k); }
}

/* ---------- Lanternes le long des sentiers ---------- */
let haloTex; const lamps = [];
function halo(size, color) { if (!haloTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.85)'); r.addColorStop(0.3, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); haloTex = new T.CanvasTexture(c); } const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.scale.setScalar(size * 2); return s; }
function lanterns() {
  const post = Decor.lampPost(), pool = new T.MeshBasicMaterial({ map: haloTex || (halo(1, '#fff'), haloTex), color: '#ffc46a', transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false }), disc = new T.PlaneGeometry(5.4, 5.4).rotateX(-Math.PI / 2);
  for (const t of World.map().trails.filter((k) => k.main)) for (let i = 9; i < t.pts.length - 6; i += 17) {
    const p = t.pts[i], n = t.pts[i + 1], d = Math.hypot(n.x - p.x, n.y - p.y) || 1, s = (i / 17 | 0) % 2 ? 1 : -1, x = p.x - (n.y - p.y) / d * s * 86, y = p.y + (n.x - p.x) / d * s * 86; if (depthOf(x, y) > -60 || openness(x, y) < -60) continue;
    const o = post.clone(true), h = halo(1.5, '#ffc56b'), l = new T.Mesh(disc, pool); h.position.set(0.7, 1.82, 0); l.position.set(0.7, 0.09, 0); o.add(h, l); o.position.set(x * M, height(x, y), y * M); if (p.x < x) o.rotation.y = Math.PI; o.userData.g = post; scene.add(o); lamps.push(o);
  }
}

/* ---------- Mise en route ---------- */
export function start(canvas) {
  renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); gpu = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu); if (software) level = 4; else if (matchMedia('(pointer: coarse)').matches) level = 1; } renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.NoToneMapping; renderer.outputColorSpace = T.LinearSRGBColorSpace;
  scene = new T.Scene(); scene.background = MIST; scene.fog = new T.Fog(MIST, 30, 62); camera = new T.PerspectiveCamera(40, 1, 0.5, 160);
  const sky = new T.HemisphereLight('#a9d3ea', '#3a6468', 1.75); sun = new T.DirectionalLight('#ffe6c0', 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -29, right: 29, top: 29, bottom: -29, near: 1, far: 90 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; fill = new T.DirectionalLight('#ffe2c4', 0.85); scene.add(sky, sun, sun.target, fill, fill.target); for (const l of [sky, sun, fill]) l.layers.enable(1);
  const field = fieldMap(), feet = forest(); ground(pathMap(), field, footMap(feet)); const river = new T.Mesh(new T.PlaneGeometry(WW, WH).rotateX(-Math.PI / 2).translate(WW / 2, -0.4, WH / 2), waterMat(field, false)); scene.add(river);
  const pond = waterMat(field, true); for (const p of World.map().props) if (p.kind === 'mare') { const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pond); m.scale.set(6.6 * p.s, 1, 4.6 * p.s); m.position.set(p.x * M, height(p.x, p.y) + 0.05, p.y * M); scene.add(m); }
  bridges(); lanterns();
  { const n = 90, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([rnd(-14, 14), rnd(0.4, 5), rnd(-14, 14)], i * 3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); dust = new T.Points(g, new T.PointsMaterial({ map: haloTex, color: '#ffe7a8', size: 0.3, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); dust.frustumCulled = false; scene.add(dust); }
  Decor.open(scene); Spells.open(scene); painter = makePainter(renderer, () => [...people.values()].filter((p) => p.root.visible).map((p) => [p.root.position, p.tall]));
}
export function size(w, h) { const L = LEVELS[level]; ratio = Math.min(Math.max(1, devicePixelRatio || 1), L.out); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); const q = renderer.getDrawingBufferSize(new T.Vector2()); painter.size(q.x, q.y, Math.min(1, L.deco / ratio), L.folk, level > 3 ? 0 : 4); for (const m of blades) m.visible = L.grass; size.w = w; size.h = h; }

/** Un dessin posé debout dans le décor, face à la caméra (lieux et monuments pas encore modélisés). */
/** Un objet du monde : modèle 3D s'il existe, sinon ancien dessin dressé. x, y : unités de la carte. */
export function place(key, x, y, s = 1, ry = 0, lift = 0) { if (!Decor.has(key)) return false; Decor.place(key, x * M, 0.02 + lift * M, y * M, s, ry); return true; }
/** Sorts en volume du combat : { kind, el, x, y, h, power, wait, big }, en unités de la carte. */
export const spell = (o) => Spells.cast({ ...o, x: o.x * M, z: o.y * M, h: (o.h || 50) * M, from: o.from && { x: o.from.x * M, z: o.from.y * M, h: o.from.h * M } });
export const warm = () => Spells.warm(renderer, camera);
export const flies = (l) => Decor.butterflies(l.map((f) => ({ ...f, x: f.x * M, y: f.y * M, h: f.h * M })));
export function board(id, art, x, y, s = 1, lift = 0) {
  let b = boards.get(id); if (!b || b.userData.art !== art) { if (b) b.removeFromParent(); const t = new T.CanvasTexture(art.img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; b = new T.Mesh(new T.PlaneGeometry(art.w * M, art.h * M).translate(0, (art.h / 2 - 8) * M, 0), new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.25 })); b.userData.art = art; b.rotation.x = PITCH - Math.PI / 2 + Math.PI / 2 - 0.92; boards.set(id, b); scene.add(b); }
  b.rotation.x = -PITCH; b.scale.setScalar(s); b.position.set(x * M, height(x, y) * 0 + 0.04 + lift * M, y * M); b.userData.seen = turn; return b;
}
/** Place quelqu'un dans le monde : { id, look, x, y, h, face (angle), pace (0 à 1), tall }. */
function folk(dt, list) {
  for (const f of list) {
    let p = people.get(f.id); if (p && p.key !== f.key) { p.who.dispose(); people.delete(f.id); p = null; }
    if (!p) { const who = alive(f.look, f.idle, f.arme); scene.add(who.root); people.set(f.id, p = { who, root: who.root, key: f.key, face: f.face, tall: (f.tall || 1) * 2.7 }); who.root.traverse((q) => { if (q.isLight) q.layers.enable(1); }); }
    p.seen = turn; p.root.visible = true; p.root.position.set(f.x * M, Math.max(0, height(f.x, f.y)) * 0 + (f.h || 0) * M, f.y * M); p.root.scale.setScalar(f.tall || 1); const d = Math.atan2(Math.sin(f.face - p.face), Math.cos(f.face - p.face)); p.face += d * Math.min(1, dt * 11); p.root.rotation.y = p.face; p.pace = p.who.move(dt, f.pace || 0); if (f.shot && p.shot !== f.shot.id) { p.shot = f.shot.id; p.who.act(f.shot.clip, f.shot.last, f.shot.stay); } p.who.hold(dt); if (f.hide) p.root.visible = false; if (f.tip) p.root.rotation.z = f.tip; else p.root.rotation.z = 0;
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
  turn++; uTime.value += dt; const shown = Decor.settle(); const hero = list[0]; folk(dt, list); const p = center ? { pace: 0, root: { position: new T.Vector3(center.x * M, 0, center.y * M) } } : people.get(hero.id); uArena.value.set(center ? center.x * M : 0, center ? center.y * M : 0, center ? 7.6 : 0); if (!!center !== shade.duel) { shade.duel = !!center; shade.x = NaN; } if (center) uHero.value.set(0, -99, 0); else uHero.value.copy(p.root.position); uPace.value += (p.pace - uPace.value) * Math.min(1, dt * 6);
  for (const b of boards.values()) b.visible = b.userData.seen === turn - 1 || b.userData.seen === turn;
  // Même point de vue que la caméra du jeu : inclinaison, recul, focale, et point de fuite décalé
  const x = cam.x * M, z = cam.y * M, D = cam.D * M; camera.aspect = cam.w / cam.h; camera.fov = 2 * Math.atan(cam.h / 2 / cam.F) * 57.29578; camera.position.set(x - cam.sin * D * COS * 1, D * SIN, z + cam.cos * D * COS); camera.up.set(0, 1, 0); camera.lookAt(x, 0, z); camera.setViewOffset(cam.w, cam.h, 0, cam.h / 2 - cam.cy, cam.w, cam.h); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  uView.value.set(p.root.position.x, p.root.position.y + 0.9, p.root.position.z).applyMatrix4(camera.matrixWorldInverse); uView.value.z *= -1; uOpen.value = center ? center.open : 0.07; uInk.value = 1.1; uCape.value.set(p.pace * 0.5, 0, uTime.value * (3 + p.pace * 6));
  // Le soleil avance par pas de 5 m : entre deux pas, les ombres du décor sont gardées telles quelles (la moitié du travail en moins)
  const sx = Math.round(x / 5) * 5, sz = Math.round(z / 5) * 5; if (sx !== shade.x || sz !== shade.z || shown !== shade.n || turn < 6) { Object.assign(shade, { x: sx, z: sz, n: shown }); sun.position.set(sx - 15, 30, sz - 13); sun.target.position.set(sx, 0, sz - 3); renderer.shadowMap.needsUpdate = true; }
  fill.position.set(x + 5, 9, z + 14); fill.target.position.set(x, 0, z); dust.position.set(x, 0, z);
  for (const l of lamps) { l.visible = !(center && Math.hypot(l.position.x - center.x * M, l.position.z - center.y * M) < 8) && Math.abs(l.position.x - x) < 26 && Math.abs(l.position.z - z) < 40; }
  shadows(); painter.draw(scene, camera, Spells.step(center ? dt : 9, camera));
  // Le temps réel entre deux images décide de la finesse ; une longue pause (onglet caché, menu) ne compte pas
  const now = performance.now(), ms = now - stamp; stamp = now; tune(ms);
}
/** Coût de la dernière image, toutes passes comprises (contrôles). */
export const stats = () => ({ ...renderer.info.render, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures });
export const probe = () => ({ T, renderer, scene, camera, painter, sun });

/** Vue aérienne du monde entier, pour la carte (outil : tools/carte.py). Une tuile à la fois : col, row sur n. */
export function photo(n, col, row) {
  const fog = scene.fog, w = WW / n, h = WH / n, x = (col + 0.5) * w, z = (row + 0.5) * h, c = new T.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 130); scene.fog = null; dust.visible = false; turn++; Decor.settle(); for (const l of lamps) l.visible = true; for (const p of people.values()) p.root.visible = false;
  c.position.set(x, 70, z + 0.01); c.up.set(0, 0, -1); c.lookAt(x, 0, z); c.setViewOffset(size.w, size.h, 0, 0, size.w, size.h); c.updateProjectionMatrix(); c.updateMatrixWorld(); uView.value.set(0, 0, 0.001); uHero.value.set(0, -99, 0);
  sun.position.set(x - 15, 30, z - 13); sun.target.position.set(x, 0, z); sun.target.updateMatrixWorld(); fill.position.set(x + 5, 9, z + 14); fill.target.position.set(x, 0, z); renderer.shadowMap.needsUpdate = true; painter.draw(scene, c); const url = renderer.domElement.toDataURL('image/png'); scene.fog = fog; dust.visible = true; return url;
}
