// Essai en vraie 3D : un morceau du monde d'AetherDex, d'après le moodboard de Romain. Tout est construit par le code.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import animsGlb from './models/anims.glb'; import knightGlb from './models/Knight.glb'; import knightPng from './models/Knight.png'; import knightMat from './models/Knight_mat.png'; import barbGlb from './models/Barbarian.glb'; import barbPng from './models/Barbarian.png'; import barbMat from './models/Barbarian_mat.png'; import mageGlb from './models/Mage.glb'; import magePng from './models/Mage.png'; import mageMat from './models/Mage_mat.png'; import rogueGlb from './models/Rogue.glb'; import roguePng from './models/Rogue.png'; import rogueMat from './models/Rogue_mat.png'; import hoodGlb from './models/Rogue_Hooded.glb'; import hoodPng from './models/Rogue_Hooded.png'; import hoodMat from './models/Rogue_Hooded_mat.png';

/* ---------- Hasard fixe et bruit ---------- */
let seed = 7; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

/* ---------- Scène, lumière, brume ---------- */
const canvas = document.getElementById('c'), renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
const scene = new T.Scene(), MIST = new T.Color('#8cbccb'); scene.background = MIST; scene.fog = new T.Fog(MIST, 31, 66);
const camera = new T.PerspectiveCamera(38, 1, 0.5, 160);
scene.add(new T.HemisphereLight('#bfe4ff', '#4c5a34', 1.25));
const sun = new T.DirectionalLight('#ffe2b0', 3.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -31, right: 31, top: 31, bottom: -31, near: 1, far: 90 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
const fill = new T.DirectionalLight('#ffe9d2', 1.25); scene.add(fill, fill.target);
const uTime = { value: 0 }, uHero = { value: new T.Vector3() };

/* ---------- Ce qui passe devant le héros s'efface : l'écran reste toujours dégagé ---------- */
const uView = { value: new T.Vector3(0, 0, 15) }, uAspect = { value: 1 };
/** Trame fine plutôt que transparence : pas de tri, et rien ne coûte plus cher. */
const SEE = `
  { vec3 q = -vViewPosition; float dep = vViewPosition.z, front = smoothstep(uView.z - 0.6, uView.z - 2.2, dep);
    vec2 a = vViewPosition.xy / dep + uView.xy / uView.z; a.y = -a.y; a.x = -a.x; float ring = smoothstep(uOpen * 0.62, uOpen, length(a * vec2(1., .8)));
    float keep = min(mix(1., ring, front), smoothstep(uView.z * 0.16, uView.z * 0.28, dep));
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (keep < 0.995 && keep <= grain) discard; }`;
const uOpen = { value: 0.3 };
function clearable(m) { const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old?.call(m, s, r); s.uniforms.uView = uView; s.uniforms.uOpen = uOpen; s.fragmentShader = 'uniform vec3 uView; uniform float uOpen;\n' + s.fragmentShader.replace('void main() {', 'void main() {' + SEE); }; return m; }

/* ---------- Relief : un vallon, un sentier, une rivière ---------- */
const SIZE = 96, riverX = (z) => 9 + Math.sin(z * 0.13) * 3.4 + Math.sin(z * 0.31) * 0.8, pathX = (z) => Math.sin(z * 0.11 + 0.6) * 4.2 - 2.5, CROSS = -3.5;
const river = (x, z) => Math.abs(x - riverX(z)), path = (x, z) => Math.min(Math.abs(x - pathX(z)), Math.abs(z - CROSS - Math.sin(x * 0.3) * 0.5) + (x < pathX(CROSS) - 0.5 ? 99 : 0));
function height(x, z) {
  let h = fbm(x * 0.09 + 5, z * 0.09) * 2.4 - 1; const d = Math.hypot(x - 2, z);
  h += smooth(17, 40, d) * (5 + fbm(x * 0.07, z * 0.07 + 9) * 7);
  h = lerp(h, 0.1 + fbm(x * 0.2, z * 0.2) * 0.35, 1 - smooth(1.4, 4.4, path(x, z)));
  const r = river(x, z); h = lerp(-1.5, h, smooth(1.7, 3.7, r)); return h;
}
const ground = new T.PlaneGeometry(SIZE, SIZE, 190, 190).rotateX(-Math.PI / 2); {
  const p = ground.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color(), a = new T.Color(), pal = ['#3e6b34', '#6f9a43', '#a3b856', '#8f7a58', '#6c7468', '#b39f78'].map((k) => new T.Color(k));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = height(x, z), n = fbm(x * 0.35, z * 0.35), slope = Math.abs(height(x + 0.4, z) - height(x - 0.4, z)) + Math.abs(height(x, z + 0.4) - height(x, z - 0.4)); p.setY(i, y);
    c.copy(pal[0]).lerp(pal[1], smooth(0.3, 0.62, n)).lerp(pal[2], smooth(0.6, 0.85, n) * 0.7); c.lerp(a.copy(pal[3]).lerp(pal[5], n), (1 - smooth(0.7, 1.5 + n * 0.7, path(x, z))) * 0.92); c.lerp(pal[4], smooth(1.0, 1.9, slope) * 0.75); c.lerp(pal[5], (1 - smooth(1.7, 3, river(x, z))) * 0.55);
    col.set([c.r, c.g, c.b], i * 3);
  }
  ground.setAttribute('color', new T.BufferAttribute(col, 3)); ground.computeVertexNormals();
}
const land = new T.Mesh(ground, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 })); land.receiveShadow = true; scene.add(land);

/* ---------- Eau ---------- */
const waterMat = new T.ShaderMaterial({ transparent: true, fog: false, uniforms: { t: uTime, mist: { value: MIST } },
  vertexShader: 'varying vec3 w; varying float s; attribute float side; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; s=side; gl_Position=projectionMatrix*viewMatrix*p; }',
  fragmentShader: `varying vec3 w; varying float s; uniform float t; uniform vec3 mist; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){ float a=n(vec2(w.x*1.5,w.z*.7-t*1.1)), b=n(vec2(w.x*3.1+4.,w.z*1.5-t*1.9)); vec3 c=mix(vec3(.05,.25,.33),vec3(.16,.55,.6),a); float edge=smoothstep(.62,1.,abs(s)+b*.22); c=mix(c,vec3(.86,.97,.95),edge*.75); c+=smoothstep(.78,.86,a*.6+b*.45)*.55; float d=length(w-cameraPosition); c=mix(c,mist,smoothstep(31.,66.,d)); gl_FragColor=vec4(c,mix(.86,.97,edge));
#include <colorspace_fragment>
  }` });
{ const v = [], s = [], ix = []; for (let i = 0; i <= 120; i++) { const z = -SIZE / 2 + i * SIZE / 120; for (const k of [-1, 1]) { v.push(riverX(z) + k * 3, -0.42, z); s.push(k); } if (i) { const a = i * 2; ix.push(a - 2, a, a - 1, a - 1, a, a + 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('side', new T.Float32BufferAttribute(s, 1)); g.setIndex(ix); scene.add(new T.Mesh(g, waterMat)); }

/* ---------- Feuillage : des centaines de touffes peintes, éclairées comme un volume ---------- */
function leafTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  if (kind === 'leaf') for (let i = 0; i < 120; i++) { const a = rnd(6.28), d = Math.sqrt(rnd()) * 52, l = 175 + rnd(80); g.save(); g.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); g.rotate(a + rnd(-0.8, 0.8)); g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.ellipse(0, 0, 8, 3.8, 0, 0, 7); g.fill(); g.restore(); }
  else for (let i = 0; i < 15; i++) { const x = 14 + i * 7 + rnd(-3, 3), h = rnd(62, 118), b = rnd(-15, 15), gr = g.createLinearGradient(0, 128, 0, 128 - h); gr.addColorStop(0, '#777'); gr.addColorStop(1, '#fff'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - 3.6, 128); g.quadraticCurveTo(x - 2 + b * 0.3, 128 - h * 0.6, x + b, 128 - h); g.quadraticCurveTo(x + 3 + b * 0.3, 128 - h * 0.6, x + 3.6, 128); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Matière qui bouge avec le vent, et s'écarte du héros pour l'herbe. */
function windy(map, power, part = false, cut = 0.5) {
  const m = new T.MeshStandardMaterial(map ? { map, alphaTest: cut, side: T.DoubleSide, roughness: 0.9 } : { vertexColors: true, side: T.DoubleSide, roughness: 0.95 });
  m.onBeforeCompile = (s) => { s.uniforms.t = uTime; s.uniforms.hero = uHero;
    s.vertexShader = 'uniform float t; uniform vec3 hero;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 iw = vec4(transformed,1.);
      #ifdef USE_INSTANCING
        iw = instanceMatrix * iw;
      #endif
      float k = ${part ? 'uv.y' : '1.'}; float wv = sin(t*1.7+iw.x*.55+iw.z*.4)+.5*sin(t*3.9+iw.x*1.9); iw.x += wv*${power.toFixed(3)}*k; iw.y += ${part ? '0.' : `sin(t*2.6+iw.z*2.)*${(power * 0.5).toFixed(3)}`};
      ${part ? 'vec2 away = iw.xz-hero.xz; float d=length(away); iw.xz += normalize(away+.001)*smoothstep(1.1,.1,d)*.55*k; iw.y -= smoothstep(1.1,.1,d)*.25*k;' : ''}
      vec4 mvPosition = modelViewMatrix * iw; gl_Position = projectionMatrix * mvPosition;`);
    // La lumière traverse un peu les feuilles : pas d'envers noir.
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); };
  return m;
}
const leafMap = leafTexture('leaf'), leafMat = windy(leafMap, 0.05), leafGeo = new T.PlaneGeometry(1, 1), tufts = [];
const tuft = (x, y, z, cx, cy, cz, size, color) => tufts.push({ x, y, z, n: new T.Vector3(x - cx, (y - cy) * 1.15 + 0.35, z - cz).normalize(), size, color });
const bark = clearable(new T.MeshStandardMaterial({ color: '#6b5140', roughness: 1 })), barkParts = [], solids = [];
function limb(a, b, r0, r1) { const d = new T.Vector3().subVectors(b, a), g = new T.CylinderGeometry(r1, r0, d.length(), 9, 3); g.translate(0, d.length() / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + (noise(p.getX(i) * 6 + a.x, p.getY(i) * 2 + a.z) - 0.5) * 0.4; p.setX(i, p.getX(i) * n); p.setZ(i, p.getZ(i) * n); } g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); barkParts.push(g); }
const GREENS = [['#2f5a2c', '#5c8f36', '#a8c451'], ['#2a5433', '#4b8443', '#8fb85a'], ['#4b6a26', '#84a339', '#d0cf60']];
function blob(cx, cy, cz, r, pal, n) { for (let i = 0; i < n; i++) { const u = rnd(-0.55, 1), a = rnd(6.283), q = Math.sqrt(1 - u * u), k = r * rnd(0.8, 1.02), x = cx + Math.cos(a) * q * k, y = cy + u * k * 0.8, z = cz + Math.sin(a) * q * k, c = new T.Color(pal[0]).lerp(new T.Color(pal[1]), smooth(-0.5, 0.35, u)).lerp(new T.Color(pal[2]), smooth(0.25, 1, u) * rnd(0.4, 0.9)); tuft(x, y, z, cx, cy, cz, r * rnd(0.62, 0.92), c); } }
function tree(x, z, s) {
  const y = height(x, z) - 0.2, pal = GREENS[Math.floor(rnd(3))], top = new T.Vector3(x + rnd(-0.7, 0.7) * s, y + 3.7 * s, z + rnd(-0.5, 0.5) * s), base = new T.Vector3(x, y, z), mid = new T.Vector3(lerp(x, top.x, 0.4) + rnd(-0.3, 0.3), y + 1.7 * s, z);
  limb(base, mid, 0.46 * s, 0.3 * s); limb(mid, top, 0.3 * s, 0.17 * s); for (let i = 0; i < 5; i++) { const a = i * 1.257 + rnd(0.5); limb(base.clone().add(new T.Vector3(0, 0.35 * s, 0)), new T.Vector3(x + Math.cos(a) * 1.0 * s, y - 0.1, z + Math.sin(a) * 1.0 * s), 0.2 * s, 0.07 * s); }
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd(0.7), d = rnd(1.0, 1.7) * s, p = new T.Vector3(top.x + Math.cos(a) * d, top.y + rnd(-0.5, 0.9) * s, top.z + Math.sin(a) * d); limb(mid.clone().lerp(top, 0.55), p, 0.13 * s, 0.05 * s); blob(p.x, p.y + 0.35 * s, p.z, rnd(0.95, 1.3) * s, pal, 17); }
  blob(top.x, top.y + 1.3 * s, top.z, 1.5 * s, pal, 24); solids.push([x, z, 0.6 * s]);
}
/* Une clairière au milieu, la forêt autour */
const clear = (x, z, m) => path(x, z) > m && river(x, z) > m + 2.2; let placed = [];
for (let i = 0; i < 1500 && placed.length < 62; i++) { const x = rnd(-34, 36), z = rnd(-34, 24), d = Math.hypot(x - 1, z - 1); if (d < 10.5 || !clear(x, z, 2.4) || (Math.abs(z + 14) < 4.5 && Math.abs(x - 1) < 15) || placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3.6)) continue; placed.push([x, z]); tree(x, z, rnd(0.95, 1.55)); }
for (const [x, z] of [[-8.5, 5.5], [-9.5, -3], [5.2, 8.5]]) tree(x, z, 1.15);

/* ---------- Pierre moussue, arche géante, rochers ---------- */
const stoneMat = clearable(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
/** Peint une pierre : mousse sur tout ce qui regarde le ciel. */
function moss(g, amount = 0.5, wood = false) { if (wood) g.computeVertexNormals(); g = g.toNonIndexed(); if (!wood) g.computeVertexNormals(); const n = g.attributes.normal, p = g.attributes.position, c = new Float32Array(n.count * 3), a = new T.Color(wood ? '#6b4f3c' : '#6f7780'), b = new T.Color(wood ? '#a07c5c' : '#8d9089'), m = new T.Color('#5f8a35'), l = new T.Color('#a5bd52'), k = new T.Color(); for (let i = 0; i < n.count; i++) { const q = fbm(p.getX(i) * 0.9 + p.getY(i), p.getZ(i) * 0.9), up = smooth(amount - 0.35, amount + 0.15, n.getY(i) + (q - 0.5) * 0.7); k.copy(a).lerp(b, q).lerp(m.clone().lerp(l, smooth(0.45, 0.75, q)), up); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; }
const stones = [];
function rock(x, z, s, sink = 0.3) { const g = new T.IcosahedronGeometry(s, 3), p = g.attributes.position, o = rnd(90); for (let i = 0; i < p.count; i++) { const v = new T.Vector3().fromBufferAttribute(p, i), n = 0.72 + Math.floor((noise(v.x / s * 1.7 + o, v.y / s * 1.7 + v.z / s) * 0.6) * 7) / 7; v.multiplyScalar(n); v.y *= 0.76; p.setXYZ(i, v.x, v.y, v.z); } g.translate(x, height(x, z) + s * (0.4 - sink), z); stones.push(moss(g, 0.35)); }
for (let i = 0; i < 46; i++) { const x = rnd(-22, 24), z = rnd(-22, 20); if (path(x, z) < 1.5 || (river(x, z) < 2 && rnd() < 0.7)) continue; const s = rnd(0.25, 0.95); rock(x, z, s); if (s > 0.55) solids.push([x, z, s * 0.7]); }
const ARCH = { x: 1, z: -14.5 }; {
  const pts = [[-10.5, -2, 1.5], [-9, 2.2, 0.6], [-7.4, 6.4, -0.4], [-3.4, 8.2, -1], [0.6, 7, -0.6], [4.4, 7.6, 0.2], [7.4, 4.4, 0.8], [8.2, -2, 1.6]].map(([x, y, z]) => new T.Vector3(ARCH.x + x * 1.4, y * 1.12, ARCH.z + z)), curve = new T.CatmullRomCurve3(pts), g = new T.TubeGeometry(curve, 90, 1, 22, false), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 23) / 90, c = curve.getPointAt(clamp(t)), v = new T.Vector3().fromBufferAttribute(p, i).sub(c), foot = Math.pow(Math.abs(t - 0.5) * 2, 2), n = fbm(v.x * 1.6 + c.x * 0.5, v.y * 1.6 + c.y * 0.45 + v.z); const tw = Math.sin(Math.atan2(v.y, v.x + v.z * 0.7) * 5 + t * 26); v.multiplyScalar((0.95 + foot * 1.5) * (0.9 + tw * 0.13 + (n - 0.5) * 0.5)); p.setXYZ(i, c.x + v.x, c.y + v.y, c.z + v.z); }
  stones.push(moss(g, 0.62, true)); /* une seconde racine s'enroule autour de la première */ { const h = new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 26 }, (_, i) => { const t = i / 25, c = curve.getPointAt(t); return new T.Vector3(c.x + Math.cos(t * 15) * 1.25, c.y + Math.sin(t * 15) * 1.1, c.z + Math.cos(t * 15 + 1.2) * 1.25); })), 150, 0.42, 10, false); stones.push(moss(h, 0.6, true)); } solids.push([ARCH.x - 13.5, ARCH.z + 0.8, 2.6], [ARCH.x + 11.3, ARCH.z + 1, 2.6]);
  for (let i = 0; i < 26; i++) { const c = curve.getPointAt(0.24 + i / 26 * 0.52); blob(c.x + rnd(-0.8, 0.8), c.y + rnd(0.7, 1.4), c.z + rnd(-1, 1), rnd(0.55, 1.05), GREENS[i % 3], 9); }
  for (let i = 0; i < 9; i++) { const c = curve.getPointAt(0.27 + i / 8 * 0.46); lantern(c.x, c.y - 1.1, c.z + 0.5, rnd(0.8, 2.6)); }
}
/* ---------- Lanternes ---------- */
var glowMat, lamps; function lantern(x, y, z, drop) {
  glowMat ||= new T.MeshBasicMaterial({ color: new T.Color('#ffd58a').multiplyScalar(2.2) }); lamps ||= [];
  const g = new T.Group(); g.position.set(x, y, z); const rope = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, drop), bark); rope.position.y = -drop / 2; const body = new T.Mesh(new T.SphereGeometry(0.24, 10, 8).scale(1, 1.25, 1), glowMat); body.position.y = -drop - 0.25; const cap = new T.Mesh(new T.ConeGeometry(0.26, 0.2, 8), bark); cap.position.y = -drop + 0.08; g.add(rope, body, cap, halo(0.95, 0, -drop - 0.25, 0)); scene.add(g); lamps.push(g);
}
var haloTex; function halo(size, x, y, z, color = '#ffc56b') { if (!haloTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.85)'); r.addColorStop(0.3, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); haloTex = new T.CanvasTexture(c); } const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.scale.setScalar(size * 2); s.position.set(x, y, z); return s; }

/* ---------- Pont ---------- */
{ const wood = new T.MeshStandardMaterial({ color: '#9a6d45', roughness: 0.9 }), dark = new T.MeshStandardMaterial({ color: '#5f412c', roughness: 1 }), parts = [], posts = [], x0 = riverX(CROSS) - 3.7, x1 = riverX(CROSS) + 3.7, up = (t) => 0.42 + Math.sin(t * Math.PI) * 0.85;
  for (let i = 0; i <= 22; i++) { const t = i / 22, g = new T.BoxGeometry(0.29, 0.13, 2.3 + rnd(0.2)); g.rotateY(rnd(-0.03, 0.03)); g.rotateZ(Math.cos(t * Math.PI) * 0.34); g.translate(lerp(x0, x1, t), up(t), CROSS); parts.push(g); }
  for (const s of [-1, 1]) for (let i = 0; i <= 4; i++) { const t = i / 4, x = lerp(x0, x1, t), g = new T.CylinderGeometry(0.09, 0.11, 1.35, 8); g.translate(x, up(t) + 0.5, CROSS + s * 1.12); posts.push(g); if (i) { const q = (i - 1) / 4, a = new T.Vector3(lerp(x0, x1, q), up(q) + 1, CROSS + s * 1.12), b = new T.Vector3(x, up(t) + 1, CROSS + s * 1.12), d = b.clone().sub(a), r = new T.CylinderGeometry(0.06, 0.06, d.length(), 6); r.translate(0, d.length() / 2, 0); r.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); r.translate(a.x, a.y, a.z); posts.push(r); } else { const l = new T.Mesh(new T.SphereGeometry(0.16, 10, 8), glowMat); l.position.set(x, up(t) + 1.35, CROSS + s * 1.12); scene.add(l); const h = halo(0.8, x, up(t) + 1.35, CROSS + s * 1.12); scene.add(h); } }
  for (const [g, m] of [[parts, wood], [posts, dark]]) { const k = new T.Mesh(mergeGeometries(g), m); k.castShadow = k.receiveShadow = true; scene.add(k); }
  globalThis.deck = (x, z) => (x > x0 - 0.1 && x < x1 + 0.1 && Math.abs(z - CROSS) < 1.05 ? up((x - x0) / (x1 - x0)) + 0.07 : null);
}
/* ---------- Champignons, fleurs, buissons ---------- */
{ const caps = [], stems = [], cap = (x, z, s, c) => { const y = height(x, z), g = new T.SphereGeometry(s, 18, 9, 0, 6.283, 0, 1.62); g.scale(1, 0.72, 1); g.translate(x, y + s * 1.5, z); const col = new Float32Array(g.attributes.position.count * 3), k = new T.Color(); for (let i = 0; i < col.length / 3; i++) { const v = noise(g.attributes.position.getX(i) * 4 / s, g.attributes.position.getZ(i) * 4 / s); k.set(c); if (v > 0.74) k.set('#fff1d4'); col.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(col, 3)); caps.push(g); const t = new T.CylinderGeometry(s * 0.24, s * 0.36, s * 1.6, 9); t.translate(x, y + s * 0.75, z); stems.push(t); };
  for (let i = 0; i < 40; i++) { const x = rnd(-14, 15), z = rnd(-13, 12); if (clear(x, z, 1.7)) for (let k = 0; k < 3; k++) cap(x + rnd(-0.6, 0.6), z + rnd(-0.6, 0.6), rnd(0.1, 0.26), ['#c0553a', '#d08a3c', '#a8543f'][i % 3]); }
  const m = new T.Mesh(mergeGeometries(caps), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })), n = new T.Mesh(mergeGeometries(stems), new T.MeshStandardMaterial({ color: '#e9dcc2', roughness: 0.9 })); m.castShadow = n.castShadow = m.receiveShadow = true; scene.add(m, n);
  for (let i = 0; i < 60; i++) { const x = rnd(-19, 20), z = rnd(-18, 15); if (clear(x, z, 1.9)) blob(x, height(x, z) + 0.25, z, rnd(0.4, 0.8), GREENS[i % 3], 12); }
}
{ const g = mergeGeometries(stones), m = new T.Mesh(g, stoneMat); m.castShadow = m.receiveShadow = true; scene.add(m); const b = new T.Mesh(mergeGeometries(barkParts), bark); b.castShadow = b.receiveShadow = true; scene.add(b); }
/* Les touffes : tournées vers la caméra, mais éclairées selon leur place dans le volume */
{ const n = tufts.length, g = new T.InstancedBufferGeometry(); g.index = leafGeo.index; g.setAttribute('position', leafGeo.attributes.position); g.setAttribute('uv', leafGeo.attributes.uv); const pos = new Float32Array(n * 4), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); tufts.forEach((t, i) => { pos.set([t.x, t.y, t.z, t.size], i * 4); nor.set([t.n.x, t.n.y, t.n.z], i * 3); col.set([t.color.r, t.color.g, t.color.b], i * 3); }); g.setAttribute('ip', new T.InstancedBufferAttribute(pos, 4)); g.setAttribute('normal', new T.InstancedBufferAttribute(nor, 3)); g.setAttribute('ic', new T.InstancedBufferAttribute(col, 3)); g.instanceCount = n;
  const place = (s, eye = true) => { s.uniforms.t = uTime; s.uniforms.uView = uView; s.uniforms.uOpen = uOpen; s.vertexShader = 'uniform float t; uniform vec3 uView; uniform float uOpen; attribute vec4 ip; attribute vec3 ic; varying vec3 vIc;\n' + s.vertexShader.replace('#include <begin_vertex>', `vIc=ic; float an=fract(sin(ip.x*12.9+ip.z*78.2)*43758.5)*6.283+sin(t*1.5+ip.x)*.07; vec2 q=mat2(cos(an),-sin(an),sin(an),cos(an))*position.xy*ip.w*1.5; vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); ${eye ? `vec4 vc=viewMatrix*vec4(ip.xyz,1.); float dep=-vc.z; vec2 a=vc.xy/dep-uView.xy/uView.z; float front=smoothstep(uView.z-.5,uView.z-1.8,dep); q*=min(mix(1.,smoothstep(uOpen*.62,uOpen*1.05,length(a*vec2(1.,.8))),front),smoothstep(uView.z*.16,uView.z*.3,dep));` : ''} vec3 transformed=ip.xyz+rt*q.x+up*q.y; transformed.x+=sin(t*1.6+ip.x*.5+ip.z*.4)*.06; transformed.y+=sin(t*2.3+ip.z)*.03;`); };
  const m = new T.MeshStandardMaterial({ map: leafMap, alphaTest: 0.5, roughness: 0.95 }); m.onBeforeCompile = (s) => { place(s); s.fragmentShader = 'varying vec3 vIc;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=vIc*1.12;').replace('#include <opaque_fragment>', 'outgoingLight += vIc*vec3(1.,.95,.6)*.13;\n#include <opaque_fragment>'); };
  const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: leafMap, alphaTest: 0.5 }); d.onBeforeCompile = (s) => place(s, false);
  const k = new T.Mesh(g, m); k.customDepthMaterial = d; k.castShadow = k.receiveShadow = true; k.frustumCulled = false; scene.add(k); }

/* ---------- Herbe et fleurs ---------- */
/** Une touffe : de vrais brins courbés qui s'ouvrent en couronne, beaux aussi vus d'en haut. */
function sprig(n, spread) { const v = [], u = [], cl = [], ix = []; for (let b = 0; b < n; b++) { const a = b * 2.39996 + rnd(-0.3, 0.3), h = rnd(0.62, 1), out = spread * rnd(0.55, 1.15), w = rnd(0.045, 0.07), dx = Math.cos(a), dz = Math.sin(a), ox = dx * 0.1, oz = dz * 0.1, at = v.length / 3; for (let s = 0; s <= 3; s++) { const q = s / 3, l = q * q * out + q * 0.12, y = h * q * (1 - 0.22 * q), ww = w * (1 - q * q) ; for (const e of s === 3 ? [0] : [-1, 1]) { v.push(ox + dx * l - dz * ww * e, y, oz + dz * l + dx * ww * e); u.push(0.5, q * q); const k = lerp(0.8, 1.32, q); cl.push(k, k, k * lerp(1, 0.86, q)); } } ix.push(at, at + 1, at + 2, at + 1, at + 3, at + 2, at + 2, at + 3, at + 4, at + 3, at + 5, at + 4, at + 4, at + 5, at + 6); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); return g; }
const groundAt = (x, z, c) => { const i = Math.round((x + SIZE / 2) / SIZE * 190), j = Math.round((z + SIZE / 2) / SIZE * 190); return c.fromBufferAttribute(ground.attributes.color, clamp(j, 0, 190) * 191 + clamp(i, 0, 190)); };
{ const o = new T.Object3D(), c = new T.Color(), warm = new T.Color('#d3d873'), blades = windy(null, 0.07, true);
  for (const [N, geo, lo, hi] of [[7200, sprig(7, 0.42), 0.26, 0.46], [2600, sprig(9, 0.6), 0.42, 0.72]]) { const m = new T.InstancedMesh(geo, blades, N); let k = 0; for (let i = 0; i < 90000 && k < N; i++) { const x = rnd(-23, 24), z = rnd(-23, 18), q = fbm(x * 0.3, z * 0.3); if (path(x, z) < 0.75 + q * 0.9 || river(x, z) < 2.5 || rnd() > q * 1.9 - (hi > 0.5 ? 0.35 : 0)) continue; o.position.set(x, height(x, z) - 0.03, z); o.rotation.set(rnd(-0.12, 0.12), rnd(6.28), rnd(-0.12, 0.12)); const s = rnd(lo, hi) * (0.75 + q * 0.6); o.scale.set(s * 1.15, s, s * 1.15); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, groundAt(x, z, c).multiplyScalar(rnd(0.98, 1.22)).lerp(warm, rnd(0.02, 0.16))); k++; } m.count = k; m.receiveShadow = true; scene.add(m); }
  // Fleurs à cinq pétales, cœur doré
  const petal = (c) => { const g = []; for (let i = 0; i < 5; i++) { const a = i * 1.2566; g.push(new T.CircleGeometry(0.27, 7).scale(0.8, 1.15, 1).translate(0, 0.3, 0).rotateZ(a)); } g.push(new T.CircleGeometry(0.15, 7).translate(0, 0, 0.03)); g.forEach((q, i) => { const k = new T.Color(i < 5 ? '#ffffff' : '#e8a52e'), n = q.attributes.position.count, b = new Float32Array(n * 3); for (let j = 0; j < n; j++) { const s = i < 5 ? 0.78 + 0.3 * Math.hypot(q.attributes.position.getX(j), q.attributes.position.getY(j)) : 1; b.set([k.r * s, k.g * s, k.b * s], j * 3); } q.setAttribute('color', new T.BufferAttribute(b, 3)); }); return mergeGeometries(g).rotateX(-1.35); };
  const f = new T.InstancedMesh(petal(), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.8, vertexColors: true, emissive: '#1c1a18' }), 900); let j = 0;
  for (let i = 0; i < 9000 && j < 900; i++) { const x = rnd(-17, 18), z = rnd(-16, 13); if (!clear(x, z, 1.1) || noise(x * 0.35 + 30, z * 0.35) < 0.6) continue; o.position.set(x, height(x, z) + rnd(0.28, 0.5), z); o.rotation.set(rnd(-0.4, 0.4), rnd(6), rnd(-0.4, 0.4)); o.scale.setScalar(rnd(0.15, 0.25)); o.updateMatrix(); f.setMatrixAt(j, o.matrix); f.setColorAt(j, c.set(['#fff6e2', '#f3b9c4', '#ffd66b', '#b9a8e6'][Math.floor(noise(x * 0.2, z * 0.2) * 3.99)])); j++; } f.count = j; scene.add(f); }

/* ---------- Rais de lumière et poussières ---------- */
const rays = []; { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 64, 0); a.addColorStop(0, '#0000'); a.addColorStop(0.5, '#ffffff'); a.addColorStop(1, '#0000'); g.fillStyle = a; g.fillRect(0, 0, 64, 256); g.globalCompositeOperation = 'destination-in'; const b = g.createLinearGradient(0, 0, 0, 256); b.addColorStop(0, '#fff0'); b.addColorStop(0.25, '#fff'); b.addColorStop(1, '#fff0'); g.fillStyle = b; g.fillRect(0, 0, 64, 256); const t = new T.CanvasTexture(c);
  for (let i = 0; i < 11; i++) { const m = new T.Mesh(new T.PlaneGeometry(rnd(1.6, 3.8), 19), new T.MeshBasicMaterial({ map: t, color: '#d8efff', transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); m.position.set(rnd(-15, 16), 7, rnd(-14, 3)); m.rotation.set(-0.15, rnd(-0.25, 0.25), -0.55); m.userData.p = rnd(6); scene.add(m); rays.push(m); } }
const dust = (() => { const n = 130, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([rnd(-15, 17), rnd(0.4, 6), rnd(-13, 12)], i * 3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); halo(1, 0, 0, 0); const m = new T.Points(g, new T.PointsMaterial({ map: haloTex, color: '#ffe7a8', size: 0.34, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); scene.add(m); return m; })();

/* ---------- Les personnages : modèles KayKit (Kay Lousberg, CC0), repeints aux couleurs d'AetherDex ---------- */
const gltf = new GLTFLoader(), open = (u8) => new Promise((ok, no) => gltf.parse(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength), '', ok, no)), uCape = { value: new T.Vector3() };
// arme : ce qui reste visible ; geste : l'animation d'attaque ; coup : le moment où le sort part ; pris : temps sans bouger
const CAST = [
  { glb: knightGlb, png: knightPng, mat: knightMat, keep: ['1H_Sword', 'Badge_Shield'], hide: 'Knight_Helmet', idle: 'Idle', act: '1H_Melee_Attack_Slice_Diagonal', rate: 1.05, hit: 0.4, lock: 0.75, mode: 'slash', color: '#ffc64a', el: 'lumiere' },
  { glb: mageGlb, png: magePng, mat: mageMat, keep: ['2H_Staff'], body: { chest: [0.8, 1.1, 0.68], waist: [0.7, 1.12, 0.66], hips: [0.8, 1, 0.76], arm: 0.78 }, idle: '2H_Melee_Idle', act: 'Spellcast_Raise', rate: 1.7, hit: 0.35, lock: 1.05, mode: 'meteor', color: '#ff7a2c', el: 'feu' },
  { glb: barbGlb, png: barbPng, mat: barbMat, keep: ['2H_Axe'], body: { chest: [1.16, 1.18, 0.92], waist: [0.9, 1.12, 0.82], hips: [0.9, 1, 0.84], arm: 1.05, reach: 1.5, leg: 1.12, head: 0.49 }, idle: '2H_Melee_Idle', act: '2H_Melee_Attack_Spin', rate: 2.1, hit: 0.5, lock: 0.95, mode: 'quake', color: '#c9a04a', el: 'terre' },
  { glb: rogueGlb, png: roguePng, mat: rogueMat, keep: ['Knife', 'Knife_Offhand'], body: { chest: [0.74, 1.08, 0.66], waist: [0.6, 1.12, 0.6], hips: [0.76, 1, 0.74], arm: 0.7, leg: 0.9 }, idle: 'Unarmed_Idle', act: 'Throw', rate: 1.9, hit: 0.36, lock: 0.6, mode: 'bolt', color: '#8ff0e0', el: 'air' },
  { glb: hoodGlb, png: hoodPng, mat: hoodMat, keep: ['1H_Crossbow'], body: { chest: [0.82, 1.1, 0.68], waist: [0.66, 1.14, 0.62], arm: 0.76, leg: 0.92 }, idle: 'Unarmed_Idle', act: '1H_Ranged_Shoot', rate: 1.1, hit: 0.22, lock: 0.6, mode: 'bolt', color: '#a56bff', el: 'ombre' },
];
/* Des proportions de vrais aventuriers, pas de grosses têtes : chaque os est étiré dans son propre repère, squelette et animations suivent sans se déformer. */
const HEAD = 0.46, LEG = 2.45, build = ({ chest = [0.92, 1.12, 0.74], waist = [0.74, 1.12, 0.7], hips = [0.8, 1, 0.76], arm = 0.82, reach = 1.42, leg = 0.98, head = HEAD } = {}) => ({ root: [1, 1, 1], hips, spine: waist, chest, head: [head * 0.94, head * 1.04, head], upperarm: [arm, reach, arm], lowerarm: [arm, reach, arm], wrist: [arm, 1, arm], hand: [arm, 1, arm], handslot: [0.85, 0.85, 0.85], upperleg: [leg, LEG, leg], lowerleg: [leg, LEG, leg], foot: [0.95, 1.05, 0.95], toes: [0.95, 1.05, 0.95] });
const boneOf = (n) => n.replace(/[lr]$/, (x) => (/^(upper|lower|wrist|hand|foot|toes)/.test(n) ? '' : x));
const hipsY = (y) => 0.14 + (y + 0.11 - 0.14) * LEG - 0.11;
function reshape(o, S) {
  const of = (b) => S[boneOf(b.name)], done = new Set(), sc = new T.Vector3(), bones = []; o.traverse((n) => { if (n.isBone || of(n)) bones.push(n); });
  o.traverse((n) => { if (!n.isSkinnedMesh) return; const k = n.skeleton, g = n.geometry, N = g.attributes.normal, I = g.attributes.skinIndex, W = g.attributes.skinWeight, v = new T.Vector3();
    for (let i = 0; i < N.count; i++) { let b = 0; for (let j = 1; j < 4; j++) if (W.getComponent(i, j) > W.getComponent(i, b)) b = j; const q = I.getComponent(i, b), s = of(k.bones[q]); if (!s) continue; const R = new T.Matrix3().setFromMatrix4(k.userInv?.[q] || k.boneInverses[q]); v.fromBufferAttribute(N, i).applyMatrix3(R).divide(sc.set(...s)).divide(sc).applyMatrix3(R.transpose()).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
    if (done.has(k)) return; done.add(k); k.userInv = k.boneInverses; k.boneInverses = k.boneInverses.map((x, i) => { const s = of(k.bones[i]); return s ? new T.Matrix4().makeScale(...s).multiply(x) : x.clone(); }); });
  for (const b of bones) { const s = of(b); if (!s) continue; for (const c of b.children) { c.position.multiply(sc.set(...s)); if (c.isMesh && !c.isSkinnedMesh) c.geometry.scale(...s); } }
  const h = o.getObjectByName('hips'); h.position.y = hipsY(h.position.y);
  return (c) => { c = c.clone(); for (const t of c.tracks) { const [n, p] = t.name.split('.'); if (p !== 'position') continue; const b = o.getObjectByName(n), s = b && S[boneOf(b.parent.name)]; for (let i = 0; i < t.values.length; i += 3) { if (n === 'hips') { t.values[i] *= 1.4; t.values[i + 1] = hipsY(t.values[i + 1]); t.values[i + 2] *= 1.4; } else if (s) for (let j = 0; j < 3; j++) t.values[i + j] *= s[j]; } } return c; };
}
const hero = { root: new T.Group(), lean: new T.Group(), who: 0 }; hero.root.add(hero.lean); hero.root.position.set(pathX(6), 0, 6); scene.add(hero.root);
const clips = (await open(animsGlb)).animations, clip = (n) => clips.find((c) => c.name === n);
await Promise.all(CAST.map(async (d) => {
  const [g, map, mat] = await Promise.all([open(d.glb), new T.TextureLoader().loadAsync(d.png), new T.TextureLoader().loadAsync(d.mat)]); mat.flipY = false; mat.magFilter = mat.minFilter = T.NearestFilter; mat.generateMipmaps = false; map.anisotropy = 4; map.flipY = false; map.colorSpace = T.SRGBColorSpace;
  const make = (cape) => { const m = new T.MeshStandardMaterial({ map, roughnessMap: mat, metalnessMap: mat, roughness: 1, metalness: 1, side: T.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.uCape = uCape;
    if (cape) s.vertexShader = 'uniform vec3 uCape;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float k = clamp((${cape.max.y.toFixed(3)} - position.y) / ${(cape.max.y - cape.min.y).toFixed(3)}, 0., 1.); transformed.z -= k*k*uCape.x + sin(uCape.z - k*5. + position.x*2.5)*k*(.03 + uCape.x*.12); transformed.x += k*k*uCape.y; }`);
    // Ombres peintes : le bas du vêtement s'assombrit, et la matière n'est jamais parfaitement lisse
    s.vertexShader = 'varying vec3 vBody;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vBody = position;\n#include <beginnormal_vertex>');
    s.fragmentShader = 'varying vec3 vBody;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 q = vBody*5.; float n = sin(q.x*2.1+sin(q.y*3.3))*sin(q.y*2.7+sin(q.z*2.9))*sin(q.z*2.3+sin(q.x*3.1)); diffuseColor.rgb *= 1. + n*.13; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.62,.6,.78), ${cape ? 'smoothstep(.1,-1.,vBody.y)*.5' : "smoothstep(.95,.1,vBody.y)*.55 + smoothstep(.16,.0,abs(vBody.y-1.14))*.3"}); }`);
    // Un liseré clair détache le personnage du décor
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); totalEmissiveRadiance += (diffuseColor.rgb*.55 + vec3(.32,.3,.22)) * rim * ${cape ? '.12' : '.5'} * smoothstep(-.4, .7, normal.y); }`); }; m.customProgramCacheKey = () => 'perso' + (cape ? cape.min.y : ''); return m; };
  const S = build(d.body), skin = make(), o = g.scene; o.scale.setScalar(0.8); o.visible = false;
  o.traverse((n) => { if (!n.isMesh) return; const gear = !/^(Knight|Barbarian|Mage|Rogue)_(Arm|Body|Head|Leg|Cape|Hat|Helmet)/.test(n.name); n.visible = gear ? d.keep.includes(n.name) : n.name !== d.hide; if (n.name === 'Mage_Hat') { n.geometry.computeBoundingBox(); const b = n.geometry.boundingBox, by = b.min.y; n.geometry.translate(0, -by, 0); n.geometry.scale(0.8, 0.9, 0.8); n.geometry.rotateX(-0.3); n.geometry.translate(0, by + 0.1, -0.06); } n.castShadow = true; n.receiveShadow = false; n.frustumCulled = false; if (/Cape/.test(n.name)) { n.geometry.scale(1, 1.45, 1); n.geometry.computeBoundingBox(); const b = n.geometry.boundingBox.clone(), s = S.chest; b.min.y *= s[1]; b.max.y *= s[1]; n.material = make(b); } else n.material = skin; });
  // Un éclat dans chaque œil : le regard prend vie
  o.updateMatrixWorld(true); o.traverse((n) => { if (!n.isMesh || !/_Head/.test(n.name)) return; const P = n.geometry.attributes.position, U = n.geometry.attributes.uv, eye = { L: new T.Box3(), R: new T.Box3() }; for (let i = 0; i < P.count; i++) if (Math.floor(U.getX(i) * 8) === 2 && U.getY(i) < 0.25 && P.getZ(i) > 0.2) eye[P.getX(i) < 0 ? 'L' : 'R'].expandByPoint(new T.Vector3().fromBufferAttribute(P, i));
    const head = o.getObjectByName('head'); d.eyes = []; for (const b of [eye.L, eye.R]) { if (b.isEmpty()) continue; const c = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()); d.eyes.push([...c.toArray(), ...z.toArray()].map((v) => +v.toFixed(2))); for (const [k, u, v] of [[0.27, 0.16, 0.2], [0.14, -0.16, -0.2]]) { const e = new T.Mesh(new T.SphereGeometry(z.y * k * 0.6, 10, 8), new T.MeshBasicMaterial({ color: '#fffaf0' })); e.position.copy(head.worldToLocal(n.localToWorld(new T.Vector3(c.x + z.x * u, c.y + z.y * v, b.max.z)))); e.scale.z = 0.35; head.add(e); } } });
  const fit = reshape(o, S); d.o = o; d.mix = new T.AnimationMixer(o); d.a = {}; for (const [k, n] of [['idle', d.idle], ['walk', 'Walking_A'], ['run', 'Running_A'], ['act', d.act]]) { const a = d.a[k] = d.mix.clipAction(fit(clip(n))); a.play(); a.setEffectiveWeight(k === 'idle' ? 1 : 0); if (k === 'act') { a.setLoop(T.LoopOnce); a.clampWhenFinished = true; } }
  hero.lean.add(o);
}));
const GLYPH = { feu: 'M25 4c3 9 14 13 14 25a15 15 0 0 1-30 0c0-7 4-10 6-15 2 3 3 5 3 8 4-4 7-10 7-18Z', lumiere: 'M24 3l4 14 13-6-6 13 10 4-12 3 4 13-11-8-8 9-1-13-13 1 9-9L3 17l15 0Z', terre: 'M6 40 16 18l7 9 8-19 12 32Z', air: 'M4 18h24a6 6 0 1 0-6-6h-4A10 10 0 1 1 28 22H4Zm0 8h30a8 8 0 1 1-8 8h4a4 4 0 1 0 4-4H4Z', ombre: 'M30 4a20 20 0 1 0 14 27A17 17 0 0 1 30 4Z' };
function wear(i) { CAST[hero.who].o.visible = false; hero.who = (i + CAST.length) % CAST.length; const d = CAST[hero.who]; d.o.visible = true; const b = document.getElementById('spell'); b.style.setProperty('--c', d.color); b.querySelector('path').setAttribute('d', GLYPH[d.el]); }
wear(0);

/* ---------- Commandes ---------- */
const stick = document.getElementById('stick'), knob = stick.firstElementChild, move = { x: 0, y: 0, id: null, ox: 0, oy: 0 }, keys = {};
canvas.addEventListener('pointerdown', (e) => { if (move.id !== null) return; move.id = e.pointerId; move.ox = e.clientX; move.oy = e.clientY; canvas.setPointerCapture(e.pointerId); Object.assign(stick.style, { left: e.clientX - 56 + 'px', top: e.clientY - 56 + 'px', bottom: 'auto', opacity: 1 }); });
canvas.addEventListener('pointermove', (e) => { if (e.pointerId !== move.id) return; const dx = e.clientX - move.ox, dy = e.clientY - move.oy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 50); move.x = dx / d * k; move.y = dy / d * k; knob.style.transform = `translate(${move.x * 36}px, ${move.y * 36}px)`; });
const drop = (e) => { if (e.pointerId !== move.id) return; move.id = null; move.x = move.y = 0; knob.style.transform = ''; Object.assign(stick.style, { left: '', top: '', bottom: '', opacity: '' }); }; canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
addEventListener('keydown', (e) => { keys[e.code] = 1; if (e.code === 'Space') { e.preventDefault(); cast(); } }); addEventListener('keyup', (e) => { keys[e.code] = 0; });

/* ---------- Un sort en 3D : météore, onde de choc, éclats, lumière ---------- */
const spells = [], flash = new T.PointLight('#ff8a3c', 0, 18, 1.6); scene.add(flash); let shake = 0, castT = 9;
function cast() {
  const d = CAST[hero.who]; if (castT < d.lock + 0.15) return; castT = 0; d.a.act.reset(); d.a.act.timeScale = d.rate;
  const f = hero.root.rotation.y, h = hero.root.position, sx = Math.sin(f), cz = Math.cos(f), far = { meteor: 4.4, slash: 2.2, quake: 0, bolt: 5.6 }[d.mode], x = h.x + sx * far, z = h.z + cz * far, y = Math.max(height(x, z), -0.4), size = { meteor: 1, slash: 0.62, quake: 0.95, bolt: 0.5 }[d.mode], col = new T.Color(d.color), glow = (o, op = 0, two) => new T.MeshBasicMaterial({ color: o, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, side: two ? T.DoubleSide : T.FrontSide });
  const from = d.mode === 'meteor' ? new T.Vector3(x + 5, y + 12, z - 3) : new T.Vector3(h.x + sx * 0.7, h.y + 1.1, h.z + cz * 0.7), to = new T.Vector3(x, y + (d.mode === 'bolt' ? 0.8 : 0.3), z);
  const core = new T.Mesh(d.mode === 'bolt' ? new T.ConeGeometry(0.12, 1.1, 6).rotateX(1.57) : new T.IcosahedronGeometry(0.62, 2), new T.MeshBasicMaterial({ color: col.clone().multiplyScalar(2.4) })), fire = halo(d.mode === 'bolt' ? 1.5 : 2.6, 0, 0, 0, d.color); core.add(fire); core.visible = false; core.rotation.y = f;
  const ring = new T.Mesh(new T.TorusGeometry(1, 0.09, 8, 48).rotateX(1.57), glow(col.clone().multiplyScalar(0.8), 1)), mark = new T.Mesh(new T.CircleGeometry(1.9 * size, 36).rotateX(-1.57), glow(col)), dome = new T.Mesh(new T.SphereGeometry(1, 28, 16), glow(col, 0, true));
  ring.visible = false; mark.position.set(x, y + 0.12, z); ring.position.set(x, y + 0.3, z); dome.position.set(x, y, z);
  // Le croissant de lame : il balaie l'air devant le héros
  const span = d.mode === 'quake' ? 5.4 : 2.7, big = d.mode === 'quake' ? 2.3 : 1.95, ag = new T.RingGeometry(0.75, big, 48, 6, 0, span), ap = ag.attributes.position, ac = new Float32Array(ap.count * 3); for (let i = 0; i < ap.count; i++) { let a = Math.atan2(ap.getY(i), ap.getX(i)); if (a < -0.001) a += 6.2832; const e = clamp(a / span), q = clamp((Math.hypot(ap.getX(i), ap.getY(i)) - 0.75) / (big - 0.75)), l = e ** 1.6 * (q < 0.85 ? q ** 2.2 : (1 - q) * 4.4) * smooth(1, 0.93, e); ac.set([l, l, l], i * 3); } ag.setAttribute('color', new T.BufferAttribute(ac, 3));
  const arc = new T.Mesh(ag.rotateX(-1.57), glow(col.clone().multiplyScalar(2.6), 0, true)); arc.material.vertexColors = true; arc.position.set(h.x, h.y + 0.95, h.z); arc.rotation.set(0, f, 0); arc.visible = d.mode === 'slash' || d.mode === 'quake';
  const dirt = { terre: ['#7b5c3c', '#8f9a5a'], feu: ['#6b5140', '#4a4038'] }[d.el] || [d.color, '#fff2d0'], bits = Array.from({ length: Math.round(34 * size) }, () => { const m = new T.Mesh(new T.TetrahedronGeometry(rnd(0.08, 0.24)), new T.MeshStandardMaterial({ color: dirt[rnd() < 0.5 ? 0 : 1], emissive: col, emissiveIntensity: 1.6 })); m.visible = false; m.castShadow = true; scene.add(m); const a = rnd(6.28), v = rnd(2.5, 7) * lerp(0.6, 1, size); return { m, v: new T.Vector3(Math.cos(a) * v, rnd(4, 10) * lerp(0.6, 1, size), Math.sin(a) * v) }; });
  const smoke = Array.from({ length: Math.round(12 * size) }, () => { const q = halo(rnd(0.8, 1.7) * lerp(0.7, 1, size), x + rnd(-1.2, 1.2), y + rnd(0.2, 0.8), z + rnd(-1.2, 1.2), d.color); q.visible = false; scene.add(q); return q; }); scene.add(core, ring, mark, dome, arc);
  spells.push({ t: 0, x, y, z, core, ring, mark, dome, bits, smoke, arc, from, to, f, mode: d.mode, wait: d.hit, H: d.hit + { meteor: 0.6, slash: 0.1, quake: 0.12, bolt: 0.2 }[d.mode], size, color: d.color });
}
document.getElementById('swap').addEventListener('click', () => { if (castT > 1) wear(hero.who + 1); });
document.getElementById('spell').addEventListener('click', cast);
function spellsTick(dt) {
  for (const s of spells) { const was = s.t; s.t += dt; const H = s.H; if (s.arc.visible) { const q = clamp((s.t - s.wait + 0.16) / 0.34); s.arc.material.opacity = Math.sin(q * 3.14159) * 0.75; s.arc.rotation.y = s.f - 2.6 + q * (s.mode === 'quake' ? 9 : 2.3); s.arc.scale.setScalar(0.8 + q * 0.35); }
    if (s.t < H) { const k = clamp((s.t - s.wait) / (H - s.wait)), e = s.mode === 'meteor' ? k * k : k; s.core.visible = k > 0 && (s.mode === 'meteor' || s.mode === 'bolt'); s.core.position.lerpVectors(s.from, s.to, e); if (s.mode === 'meteor') s.core.rotation.set(s.t * 9, s.t * 7, 0); s.mark.material.opacity = 0.4 * k; s.mark.scale.setScalar(1.25 - k * 0.25); continue; }
    if (was < H) { s.core.visible = false; s.ring.visible = true; shake = s.size ** 2; flash.color.set(s.color); flash.position.set(s.x, s.y + 1.6, s.z); flash.intensity = 80 * s.size; for (const b of s.bits) { b.m.visible = true; b.m.position.set(s.x, s.y + 0.3, s.z); } for (const h of s.smoke) h.visible = true; navigator.vibrate?.(35); }
    const k = clamp((s.t - H) / 0.75), e = 1 - (1 - k) ** 3; s.ring.scale.set(1 + e * 4.2 * s.size, 1 - k * 0.6, 1 + e * 4.2 * s.size); s.ring.material.opacity = 1 - k; s.dome.scale.setScalar((0.4 + e * 2.5) * s.size); s.dome.material.opacity = 0.16 * (1 - k); s.mark.material.opacity = 0.28 * (1 - clamp((s.t - H) / 2.2));
    for (const b of s.bits) { b.v.y -= 19 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 8; b.m.rotation.y += dt * 6; const g = height(b.m.position.x, b.m.position.z) + 0.08; if (b.m.position.y < g) { b.m.position.y = g; b.v.multiplyScalar(0.35); b.v.y *= -1; } b.m.material.emissiveIntensity = Math.max(0, 1.7 - (s.t - H) * 1.1); if (s.t > 2.4) b.m.scale.setScalar(Math.max(0.01, 1 - (s.t - 2.4) * 1.6)); }
    for (const h of s.smoke) { h.position.y += dt * 1.9; h.material.opacity = Math.max(0, 0.34 - (s.t - H) * 0.34); h.scale.multiplyScalar(1 + dt * 0.7); } }
  while (spells.length && spells[0].t > 3.2) { const s = spells.shift(); for (const o of [s.core, s.ring, s.mark, s.dome, s.arc, ...s.bits.map((b) => b.m), ...s.smoke]) { scene.remove(o); if (!o.isSprite) o.geometry.dispose(); o.material.dispose(); } }
  flash.intensity *= Math.exp(-dt * 6); shake *= Math.exp(-dt * 6);
}

/* ---------- Boucle ---------- */
/** Ressort : l'inclinaison et la cape suivent avec un temps de retard. */
const spring = (k, c) => { let x = 0, v = 0; return (to, dt) => { v += ((to - x) * k - v * c) * dt; x += v * dt; return x; }; };
const leanX = spring(70, 11), leanZ = spring(60, 9), capeS = spring(26, 5), capeX = spring(30, 5); let prevYaw = 0, prevSpeed = 0, acting = 0;
let speed = 0; const target = new T.Vector3(), look = new T.Vector3(); look.copy(hero.root.position);
const WALK = 3.2, RUN = 0.98;
const feet = (x, z) => globalThis.deck(x, z) ?? height(x, z);
function tick(dt) {
  uTime.value += dt; const t = uTime.value; let dx = move.x + (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), dz = move.y + (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0); const d = Math.hypot(dx, dz), want = Math.min(1, d); if (d > 1) { dx /= d; dz /= d; } castT += dt; const D0 = CAST[hero.who], busy = castT < D0.lock; if (busy) { dx = dz = 0; }
  speed += ((busy ? 0 : want) - speed) * Math.min(1, dt * 10); const p = hero.root.position; let x = p.x + dx * 5.2 * dt, z = p.z + dz * 5.2 * dt;
  for (const [sx, sz, r] of solids) { const ex = x - sx, ez = z - sz, q = Math.hypot(ex, ez), need = r + 0.32; if (q < need) { x = sx + ex / (q || 1) * need; z = sz + ez / (q || 1) * need; } }
  const dry = (a, b) => (river(a, b) > 2.35 || globalThis.deck(a, b) !== null) && Math.hypot(a - 1, b) < 24 && b < 14; if (!dry(x, z)) { if (dry(x, p.z)) z = p.z; else if (dry(p.x, z)) x = p.x; else { x = p.x; z = p.z; } }
  p.x = x; p.z = z; p.y += (feet(x, z) - p.y) * Math.min(1, dt * 14); if (want > 0.1 && !busy) { let a = Math.atan2(dx, dz) - hero.root.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); hero.root.rotation.y += a * Math.min(1, dt * 11); }
  // Repos, marche et course se fondent l'un dans l'autre ; le geste du sort passe par-dessus
  const A = D0.a, w = smooth(0.02, 0.4, speed), run = smooth(0.45, 0.8, speed); acting += ((busy ? 1 : 0) - acting) * Math.min(1, dt * (busy ? 22 : 9)); const calm = 1 - acting;
  A.idle.setEffectiveWeight((1 - w) * calm); A.walk.setEffectiveWeight(w * (1 - run) * calm); A.run.setEffectiveWeight(w * run * calm); A.act.setEffectiveWeight(acting); A.walk.timeScale = WALK * clamp(speed, 0.3, 1); A.run.timeScale = RUN * clamp(speed, 0.6, 1); D0.mix.update(dt);
  const yawV = Math.atan2(Math.sin(hero.root.rotation.y - prevYaw), Math.cos(hero.root.rotation.y - prevYaw)) / Math.max(dt, 0.001), acc = (speed - prevSpeed) / Math.max(dt, 0.001); prevYaw = hero.root.rotation.y; prevSpeed = speed;
  hero.lean.rotation.set(leanX(clamp(acc * 0.05, -0.2, 0.2) + 0.06 * run * w, dt), 0, leanZ(clamp(-yawV * 0.04 * w, -0.26, 0.26), dt)); uCape.value.set(Math.max(0, capeS(speed * 0.5 + clamp(acc * 0.05, -0.2, 0.3), dt)), capeX(clamp(-yawV * 0.05, -0.3, 0.3), dt), t * (3 + w * 6));
  uHero.value.copy(p); spellsTick(dt); lamps.forEach((l, i) => { l.rotation.z = Math.sin(t * 0.9 + i) * 0.09; }); rays.forEach((r) => { r.material.opacity = 0.2 + Math.sin(t * 0.4 + r.userData.p) * 0.08; }); dust.position.set(Math.sin(t * 0.2) * 0.8, Math.sin(t * 0.33) * 0.5, Math.cos(t * 0.17) * 0.8);
  // Caméra haute, qui suit avec douceur
  const tall = innerHeight > innerWidth, D = (tall ? 27 : 23) * (globalThis.demo?.zoom || 1); target.set(p.x, p.y + 0.9, p.z - (tall ? 0.6 : 0.2)); look.lerp(target, Math.min(1, dt * 4.5)); camera.position.set(look.x + (Math.random() - 0.5) * shake * 0.35, look.y + D * 0.79 + (Math.random() - 0.5) * shake * 0.35, look.z + D * 0.62); camera.lookAt(look.x, look.y, look.z); camera.updateMatrixWorld(); uView.value.set(p.x, p.y + 0.8, p.z).applyMatrix4(camera.matrixWorldInverse); uView.value.z *= -1; uOpen.value = tall ? 0.062 : 0.058; sun.position.set(look.x - 15, 30, look.z - 13); sun.target.position.copy(look); fill.position.set(look.x + 5, look.y + 9, look.z + 14); fill.target.position.copy(look);
}
let ratio = Math.min(1.75, devicePixelRatio || 1); function size() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = innerHeight > innerWidth ? 44 : 36; camera.updateProjectionMatrix(); } addEventListener('resize', size); size();
let last = 0, slow = 0; function frame(now) { const ms = now - last; last = now; tick(Math.min(0.05, ms / 1000)); renderer.render(scene, camera); slow = slow * 0.96 + (ms > 25 && ms < 200 ? 0.04 : 0); if (slow > 0.75 && ratio > 0.8) { ratio = Math.max(0.8, ratio - 0.3); slow = 0; size(); if (ratio < 1.2) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } } requestAnimationFrame(frame); }
globalThis.demo = { tick, cast, hero, wear, CAST, T, clip, draw: () => renderer.render(scene, camera), snap: () => { look.copy(hero.root.position); }, keys, tufts: tufts.length, info: renderer.info };
document.getElementById('load').remove(); if (!/arret/.test(location.hash)) requestAnimationFrame((n) => { last = n; frame(n); });
