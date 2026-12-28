// Dessins provisoires du monde : formes simples, pré-rendues une fois. À remplacer lors de l'étape design.
import { figureSvg, pivot } from './figures.js';
import { artOf } from './sprites.js';
import { ART } from '../data/art-list.js';
import { lookOf } from '../data/characters.js';
import { NPCS } from '../data/story-config.js';

const cache = new Map();
const NAMES = { n: 'ressource-', b: 'lieu-', x: 'epreuve-', p: 'decor-', m: 'monument-' };
/** Sol peint d'un biome (art/monde/sol-<biome>), répété sans raccord ; null tant qu'il n'existe pas. */
const grounds = {};
export function ground(id) {
  if (!(id in grounds)) { grounds[id] = null; const src = ART[`monde/sol-${id}`]; if (src) { const im = new Image(); im.onload = () => { grounds[id] = im; }; im.src = src; } }
  return grounds[id];
}
/** Dessine une fois dans une image ; l'ancrage est au milieu du bas. */
function bake(key, w, h, draw) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'), q = 1.8;
  c.width = w * q; c.height = h * q;
  const g = c.getContext('2d');
  g.scale(q, q); g.translate(w / 2, h - 8); g.lineCap = 'round'; g.lineJoin = 'round';
  draw(g);
  const out = { img: c, w, h };
  // Une image déposée dans art/monde/ remplace le dessin, à la même taille et au même ancrage.
  const src = ART[`monde/${NAMES[key[0]] || ''}${key.slice(1)}`];
  if (src) { const im = new Image(); im.onload = () => { out.img = im; }; im.src = src; }
  cache.set(key, out);
  return out;
}
const poly = (g, color, ...p) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.closePath(); g.fill(); };
const oval = (g, color, x, y, rx, ry = rx, a = 1) => { g.globalAlpha = a; g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.globalAlpha = 1; };
const line = (g, color, w, ...p) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.stroke(); };
const shade = (g, rx) => oval(g, '#000', 0, 0, rx, rx * 0.32, 0.28);

const PROPS = {
  chene: [210, 230, (g, v) => { shade(g, 44); const c = [['#1f4238', '#2f5e48', '#47805a'], ['#23453a', '#376450', '#548a62'], ['#2b4434', '#456144', '#6a8650']][v]; poly(g, '#3a2b2a', -15, 0, -10, -92, 12, -92, 17, 0); poly(g, '#4e3a35', -15, 0, -10, -92, -1, -92, -4, 0); line(g, '#3a2b2a', 8, 0, -70, -36, -112); line(g, '#3a2b2a', 8, 4, -78, 40, -118); for (const [x, y, r] of [[-54, -112, 38], [54, -116, 38], [0, -104, 44], [-32, -156, 42], [36, -158, 40], [2, -182, 34]]) oval(g, c[0], x, y, r, r * 0.86); for (const [x, y, r] of [[-60, -120, 27], [44, -126, 27], [-8, -122, 30], [-38, -166, 30], [28, -168, 28], [-4, -192, 23]]) oval(g, c[1], x, y, r, r * 0.8); for (const [x, y, r] of [[-68, -130, 13], [36, -136, 13], [-46, -178, 15], [20, -180, 13], [-12, -200, 11], [-16, -132, 12]]) oval(g, c[2], x, y, r, r * 0.7); }],
  bouleau: [130, 200, (g, v) => { shade(g, 28); poly(g, '#b9b6b8', -8, 0, -5, -120, 6, -120, 8, 0); poly(g, '#dedbd8', -8, 0, -5, -120, -1, -120, -2, 0); for (const y of [-18, -40, -58, -83, -101]) line(g, '#4a4550', 2.5, -5, y, 3, y - 3); const c = [['#46694e', '#6f9560'], ['#54704a', '#86a05e'], ['#3e6452', '#639069']][v]; for (const [x, y, r] of [[-24, -118, 26], [24, -122, 25], [0, -146, 31], [2, -172, 21]]) oval(g, c[0], x, y, r, r * 0.95); for (const [x, y, r] of [[-30, -126, 16], [17, -131, 15], [-8, -156, 19], [-3, -180, 12]]) oval(g, c[1], x, y, r, r * 0.85); }],
  herbe: [80, 50, (g, v) => { const c = ['#4d7a5a', '#5d8658', '#41705a'][v]; for (let i = -5; i < 6; i++) { g.strokeStyle = i % 2 ? c : '#7da36c'; g.lineWidth = 3; g.beginPath(); g.moveTo(i * 4, 0); g.quadraticCurveTo(i * 5, -16, i * 7 + (v - 1) * 4, -26 - (i * i * 7 + v * 5) % 13); g.stroke(); } }],
  tronc: [150, 60, (g, v) => { oval(g, '#000', 0, -2, 58, 11, 0.28); poly(g, '#4a3730', -54, -6, -50, -30, 52, -26, 54, -2); poly(g, '#6a5043', -52, -20, -50, -30, 52, -26, 52, -17); oval(g, '#8d6d55', -52, -18, 8, 13); oval(g, '#5e4538', -52, -18, 4, 7); for (const [x, r] of [[-20, 13], [12, 17], [36, 10]]) oval(g, '#54804f', x, -28, r, 5); if (v) for (const [x, y] of [[-2, -31], [6, -33]]) oval(g, '#e3a07a', x, y, 5, 3); }],
  mare: [330, 190, (g) => { oval(g, '#2a3f42', 0, -85, 150, 76, 0.9); oval(g, '#3f7382', 0, -87, 138, 67); oval(g, '#5c9aa6', -14, -95, 108, 46, 0.8); oval(g, '#b8d9dc', -40, -108, 42, 10, 0.5); oval(g, '#f0b7ae', 34, -78, 30, 6, 0.35); for (const [x, y, r] of [[60, -110, 15], [82, -98, 11], [-84, -70, 13]]) oval(g, '#4d9a6a', x, y, r, r * 0.55); for (const [x, y] of [[-128, -50], [-116, -44], [126, -58], [116, -48], [104, -40]]) { line(g, '#5a8462', 3, x, y, x - 4, y - 30); line(g, '#7da36c', 3, x + 5, y, x + 9, y - 24); } }],
  morsure: [150, 60, (g, v) => { g.fillStyle = '#1a1230'; g.globalAlpha = 0.72; g.beginPath(); g.moveTo(-60, -20); for (let i = 0; i < 6; i++) g.quadraticCurveTo(-52 + i * 20, -40 - (v & 1) * 5, -40 + i * 20, -24); g.quadraticCurveTo(58, 2, 0, 4); g.quadraticCurveTo(-58, 2, -60, -20); g.fill(); g.globalAlpha = 1; line(g, '#ff9fc0', 2.5, -56, -18, -30, -2, 10, 1, 48, -10); }],
  soleil: [90, 90, (g, v) => { shade(g, 26); const h = [58, 44, 70][v]; poly(g, '#b9762f', -20, 0, -26, -h * 0.55, -8, -h, 10, -h * 0.72, 22, -h * 0.3, 18, 0); poly(g, '#ffd98a', -20, 0, -26, -h * 0.55, -8, -h, -2, -h * 0.4, -6, 0); line(g, '#fff6d0', 3, -14, -h * 0.5, -8, -h * 0.82); }],
  fougere: [70, 50, (g, v) => { const c = ['#4f8a5c', '#5c9a5a', '#3f7a5e'][v]; for (let i = -3; i < 4; i++) { g.strokeStyle = c; g.lineWidth = 3.5; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(i * 5, -20 + Math.abs(i) * 3, i * 9, -26 + Math.abs(i) * 5); g.stroke(); } }],
  fleurs: [80, 36, (g, v) => { const c = ['#f0a6c8', '#ffe09a', '#b7a4f2'][v]; for (const [x, y] of [[-24, -3], [-10, -10], [4, -4], [17, -11], [27, -3]]) { line(g, '#4f8a5c', 2.5, x, y, x, y - 9); oval(g, c, x, y - 11, 4.5, 3.6); oval(g, '#fff6d6', x, y - 11.5, 1.7); } }],
  champignon: [90, 110, (g, v) => { shade(g, 25); const c = [['#c65b5b', '#ee8f7c'], ['#8a5bb8', '#b78ae0'], ['#c98a3f', '#f0bf6c']][v]; poly(g, '#e6d8bd', -9, 0, -7, -52, 8, -52, 11, 0); poly(g, '#bfae92', 3, 0, 3, -52, 8, -52, 11, 0); g.fillStyle = c[0]; g.beginPath(); g.moveTo(-38, -46); g.quadraticCurveTo(0, -112, 38, -46); g.quadraticCurveTo(0, -36, -38, -46); g.fill(); g.fillStyle = c[1]; g.beginPath(); g.moveTo(-38, -46); g.quadraticCurveTo(-8, -104, 8, -78); g.quadraticCurveTo(-14, -64, -38, -46); g.fill(); for (const [x, y, r] of [[-12, -64, 5], [8, -74, 4], [19, -56, 4.500]]) oval(g, '#fff3d6', x, y, r, r * 0.8); }],
  flaque: [130, 60, (g, v) => { oval(g, '#7fc4d8', 0, -18, 50 - v * 7, 15, 0.45); oval(g, '#c9f1f7', -12, -21, 22, 5, 0.5); }],
  nenuphar: [90, 44, (g, v) => { oval(g, '#6fb4c9', 0, -10, 40, 12, 0.4); for (const [x, y, r] of [[-15, -9, 12], [11, -14, 10], [15, -4, 8]]) { oval(g, '#4d9a6a', x, y, r, r * 0.45); } if (v) { oval(g, '#f6b3d2', -14, -14, 6, 5); oval(g, '#ffe9f3', -14, -15, 3, 2.500); } }],
  colonne: [80, 150, (g, v) => { shade(g, 28); const h = [112, 78, 130][v]; poly(g, '#6d6f86', -17, 0, -15, -h, 15, -h - 8, 17, 0); poly(g, '#8f92ab', -17, 0, -15, -h, -4, -h - 3, -4, 0); poly(g, '#5a5c71', -24, 0, -22, -14, 22, -14, 24, 0); if (v !== 1) poly(g, '#a3a6bf', -23, -h, -23, -h - 14, 23, -h - 20, 23, -h - 6); line(g, '#5a7a58', 4, 9, -8, 13, -40, 6, -62); }],
  bruyere: [70, 36, (g, v) => { for (let i = -3; i < 4; i++) { line(g, '#5d5a4a', 2, i * 8, 0, i * 9, -14); oval(g, ['#b07ac0', '#8a78c8', '#c888a8'][v], i * 9, -16 - (i & 1) * 5, 5.5, 7); } }],
  calcine: [120, 160, (g, v) => { shade(g, 26); line(g, '#1d1517', 13, 0, 0, -4, -50, 6, -92); line(g, '#1d1517', 7, -2, -52, -32, -86, -30, -118); line(g, '#1d1517', 7, 3, -70, 34, -100, 40, -128); line(g, '#1d1517', 4, 5, -90, -4, -130); line(g, '#ff8a3c', 2.5, -2, -10, -5, -40, 1, -64); if (v) for (const [x, y] of [[-30, -120], [40, -130], [-3, -132]]) { oval(g, '#ff8a3c', x, y, 8, 8, 0.35); oval(g, '#ffd98a', x, y, 3.5); } }],
  fissure: [130, 50, (g) => { for (const [w, c] of [[9, '#c2401f'], [4, '#ffb347'], [1.5, '#fff0b5']]) line(g, c, w, -52, -8, -30, -18, -12, -8, 8, -20, 26, -10, 50, -18); }],
  congere: [130, 50, (g, v) => { oval(g, '#c4d6e4', 0, -8, 54 - v * 8, 13); oval(g, '#f2f8fc', -8, -13, 40 - v * 6, 10); }],
  sapinneige: [110, 170, (g, v) => { shade(g, 32); line(g, '#2f2a32', 9, 0, 0, 0, -30); for (let i = 0; i < 4; i++) { const y = -22 - i * 29, w = 43 - i * 8; poly(g, '#3f6275', -w, y, 0, y - 46, w, y); poly(g, '#eaf4fa', -w * 0.72, y - 11, 0, y - 46, w * 0.5, y - 20, 0, y - 24); } }],
  sapin: [110, 160, (g, v) => { shade(g, 32); line(g, '#2a1f1f', 9, 0, 0, 0, -30); const c = [['#1c3a37', '#25504a'], ['#1a3436', '#224748'], ['#203b31', '#2b5342']][v]; for (let i = 0; i < 4; i++) { const y = -22 - i * 27, w = 42 - i * 8; poly(g, c[0], -w, y, 0, y - 46, w, y); poly(g, c[1], -w, y, 0, y - 46, -w * 0.15, y - 3); } }],
  arbre: [130, 160, (g, v) => { shade(g, 26); const c = ['#3b2d30', '#443532', '#33292f'][v]; line(g, c, 12, 0, 0, -3, -46, 4, -78); line(g, c, 7, -2, -48, -28, -84, -34, -112); line(g, c, 7, 2, -62, 30, -92, 32, -124); line(g, c, 4, 4, -78, -4, -112, 2, -138); line(g, c, 4, -26, -82, -46, -92); line(g, c, 4, 28, -90, 50, -96); }],
  souche: [90, 70, (g) => { shade(g, 30); poly(g, '#3d2e2b', -24, 0, -20, -30, 20, -32, 25, 0); oval(g, '#6d5344', 0, -31, 20, 8); oval(g, '#4d3932', 0, -31, 12, 4.5); line(g, '#3d2e2b', 8, -20, -4, -34, 1); }],
  rocher: [100, 80, (g, v) => { shade(g, 36); const h = 36 + v * 9; poly(g, '#4a5160', -33, 0, -26, -h * 0.7, -4, -h, 22, -h * 0.8, 34, 0); poly(g, '#667083', -26, -h * 0.7, -4, -h, 22, -h * 0.8, 2, -h * 0.5); }],
  cairn: [80, 110, (g) => { shade(g, 28); [[27, 12, 0], [21, 10, -20], [16, 9, -38], [10, 7, -54]].forEach(([rx, ry, y], i) => { oval(g, ['#545766', '#626678', '#565a6b', '#747a8c'][i], i % 2 ? 3 : -2, y - 9, rx, ry); }); }],
  cristal: [80, 110, (g) => { shade(g, 24); poly(g, '#7f9ab0', -20, 0, -24, -34, -12, -52, -4, 0); poly(g, '#a5bfd0', -6, 0, -10, -66, 4, -92, 14, -60, 12, 0); poly(g, '#d2e2ea', -10, -66, 4, -92, 3, 0, -6, 0); poly(g, '#8ca8bb', 10, 0, 16, -36, 26, -26, 24, 0); }],
  buisson: [80, 50, (g, v) => { shade(g, 24); const c = ['#27493f', '#30503c', '#254341'][v]; oval(g, c, -12, -10, 15, 12); oval(g, c, 12, -10, 15, 11); oval(g, '#3a6250', 0, -17, 14, 12); }],
  roseau: [60, 80, (g, v) => { for (let i = -2; i < 3; i++) { line(g, '#4c6c60', 3, i * 6, 0, i * 9 + v, -40 - (i & 1) * 12); oval(g, '#7a5a48', i * 9 + v, -46 - (i & 1) * 12, 3, 8); } }],
};
export const prop = (kind, v) => { const [w, h, fn] = PROPS[kind]; return bake(`p${kind}${v}`, w, h, (g) => fn(g, v)); };

const NODE = {
  or: (g) => { shade(g, 20); poly(g, '#4d4a56', -20, 0, -15, -20, 3, -28, 20, -12, 19, 0); poly(g, '#e9b94c', -9, -12, -3, -22, 6, -15, -1, -7); poly(g, '#ffe09a', 7, -9, 13, -14, 16, -5); },
  poudre: (g) => { shade(g, 18); for (const [x, y, r] of [[-8, -14, 11], [9, -20, 9], [3, -8, 7]]) { line(g, '#cfc3dd', 5, x, 0, x, y); oval(g, '#a47bd8', x, y, r, r * 0.65); oval(g, '#e2cdfb', x - 2, y - 2, r * 0.4, r * 0.25); } },
  fleur: (g) => { shade(g, 14); line(g, '#4f7a5c', 4, 0, 0, 2, -24); oval(g, '#4f7a5c', -7, -9, 8, 4); for (let i = 0; i < 5; i++) { const a = i * 1.257 - 1.57; oval(g, '#8fe0c8', 2 + Math.cos(a) * 8, -28 + Math.sin(a) * 8, 6); } oval(g, '#fff3c4', 2, -28, 5); },
  eclat: (g) => { shade(g, 16); poly(g, '#e88f6c', -12, 0, -15, -18, -5, -32, 2, 0); poly(g, '#ffc3a6', 0, 0, 3, -26, 12, -36, 15, -10, 11, 0); },
  coffre: (g) => { shade(g, 28); poly(g, '#6a4a3c', -25, 0, -25, -22, 25, -22, 25, 0); poly(g, '#7f5a48', -25, -22, -21, -39, 21, -39, 25, -22); for (const x of [-18, 12]) poly(g, '#dcb76c', x, 0, x, -39, x + 6, -39, x + 6, 0); poly(g, '#f3e7c6', -5, -27, 5, -27, 5, -17, 0, -12, -5, -17); },
};
export const nodeArt = (kind) => bake('n' + kind, 70, 60, NODE[kind]);

const PLACE = {
  lanterne: [200, 270, (g) => { shade(g, 56); oval(g, '#55525c', 0, -4, 50, 17); oval(g, '#6d6a74', 0, -10, 40, 13); line(g, '#4a3831', 12, 0, -10, -5, -130, 8, -214, 46, -232); line(g, '#4a3831', 8, -3, -120, -34, -152); line(g, '#8c7a55', 3, 44, -230, 44, -196); poly(g, '#3a3338', 26, -196, 62, -196, 54, -208, 34, -208); poly(g, '#ffdf94', 28, -194, 60, -194, 56, -146, 32, -146); poly(g, '#fff6d8', 38, -186, 50, -186, 48, -152, 40, -152); poly(g, '#3a3338', 28, -146, 60, -146, 54, -136, 34, -136); }],
  cercle: [220, 150, (g) => { g.globalAlpha = 0.9; g.strokeStyle = '#8f84c9'; g.lineWidth = 4; g.beginPath(); g.ellipse(0, -28, 78, 30, 0, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.ellipse(0, -28, 50, 18, 0, 0, 7); g.stroke(); g.globalAlpha = 1; for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, x = Math.cos(a) * 78, y = -28 + Math.sin(a) * 30, h = 38 + (i % 3) * 10; poly(g, '#4e4b62', x - 9, y + 4, x - 7, y - h, x + 5, y - h - 6, x + 10, y + 4); poly(g, '#b9adf2', x - 2, y - h * 0.7, x + 2, y - h * 0.7, x + 1, y - h * 0.35, x - 1, y - h * 0.35); } }],
  tente: [240, 190, (g) => { shade(g, 92); poly(g, '#5b3f4a', -92, 0, 0, -138, 92, 0); poly(g, '#7a5561', -92, 0, 0, -138, -16, 0); poly(g, '#241c28', -22, 0, 0, -84, 24, 0); poly(g, '#dcb76c', -58, -51, -51, -61, -8, 0, -22, 0); line(g, '#c8a765', 4, 0, -138, 0, -166); poly(g, '#d8685f', 0, -166, 32, -157, 0, -148); }],
  graveur: [130, 150, (g) => { shade(g, 46); poly(g, '#535a68', -34, 0, -40, -88, -18, -118, 22, -112, 38, -80, 34, 0); poly(g, '#6d7585', -34, 0, -40, -88, -18, -118, -10, 0); g.strokeStyle = '#c9a6ff'; g.lineWidth = 4; g.lineCap = 'round'; for (const p of [[-6, -92, 6, -78, -6, -66], [14, -92, 14, -66], [-4, -48, 14, -48, 4, -30]]) { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); } }],
  forge: [200, 170, (g) => { shade(g, 74); poly(g, '#443d4b', -66, 0, -66, -72, 66, -72, 66, 0); poly(g, '#2f2937', -80, -70, -52, -112, 54, -112, 80, -70); poly(g, '#ef9b54', -20, 0, -20, -34, 0, -50, 20, -34, 20, 0); poly(g, '#ffd98a', -10, 0, -8, -22, 0, -32, 9, -20, 10, 0); poly(g, '#a9b6c2', 34, -12, 62, -12, 56, -24, 40, -24); line(g, '#6d6a74', 9, 42, -110, 42, -138); }],
  arche: [190, 200, (g) => { shade(g, 70); poly(g, '#10131f', -36, 0, -36, -104, 0, -134, 36, -104, 36, 0); poly(g, '#33406b', -20, 0, -16, -64, 0, -88, 16, -64, 20, 0); for (const s of [-1, 1]) { poly(g, '#535a68', s * 36, 0, s * 40, -112, s * 66, -104, s * 70, 0); poly(g, '#6d7585', s * 38, -60, s * 40, -112, s * 66, -104, s * 67, -60); } poly(g, '#626a7a', -66, -102, -34, -150, 34, -150, 66, -102, 38, -108, 0, -132, -38, -108); }],
  tableau: [130, 130, (g) => { shade(g, 44); line(g, '#4a3831', 9, -38, 0, -38, -86); line(g, '#4a3831', 9, 38, 0, 38, -86); poly(g, '#69503f', -50, -30, -50, -84, 50, -84, 50, -30); poly(g, '#3b2d2a', -58, -84, 0, -106, 58, -84); for (const [x, y, c] of [[-38, -76, '#f3e7c6'], [-8, -72, '#e4d3a5'], [18, -78, '#f3e7c6'], [-22, -52, '#d9c08c']]) poly(g, c, x, y, x + 20, y + 1, x + 19, y + 20, x + 1, y + 19); }],
};
/* ---------- Lieux d'exploration ---------- */
const SITE = {
  echo: [70, 110, (g) => { shade(g, 26); poly(g, '#4b5566', -19, 0, -15, -82, 2, -96, 17, -80, 20, 0); poly(g, '#66728a', -19, 0, -15, -82, 2, -96, -2, 0); for (const y of [-70, -52, -34, -16]) oval(g, '#8794a6', 2, y, 4, 4, 0.6); oval(g, '#54804f', -4, -92, 13, 5); oval(g, '#54804f', -13, -4, 12, 5); oval(g, '#6b9a5c', 14, -2, 11, 5); }],
  course: [70, 90, (g) => { shade(g, 25); poly(g, '#3c3740', -9, 0, -13, -34, 13, -34, 9, 0); poly(g, '#59525e', -22, -34, -15, -46, 15, -46, 22, -34); oval(g, '#26222b', 0, -45, 15, 4); oval(g, '#4fb4dc', 0, -47, 6, 3, 0.7); oval(g, '#54804f', -10, -2, 12, 5); line(g, '#54804f', 3, 12, -34, 16, -20, 12, -8); }],
  source: [80, 100, (g) => { shade(g, 26); poly(g, '#4b5566', -20, 0, -15, -24, 15, -24, 20, 0); poly(g, '#66728a', -24, -24, -17, -34, 17, -34, 24, -24); oval(g, '#ffe9a8', 0, -44, 19, 19, 0.35); oval(g, '#fff6d6', 0, -44, 12); }],
  veilleur: [70, 90, (g) => { shade(g, 22); poly(g, '#47526a', -17, 0, -12, -52, 0, -64, 12, -52, 17, 0); poly(g, '#65738f', -17, 0, -12, -52, 0, -64, -2, 0); oval(g, '#26304a', 0, -34, 14); oval(g, '#7c8bab', 0, -34, 10); oval(g, '#54804f', 0, -62, 10, 4); oval(g, '#54804f', -11, -2, 12, 5); }],
  cristal: [70, 100, (g) => { shade(g, 22); poly(g, '#4b5566', -20, 0, -14, -16, 14, -16, 20, 0); poly(g, '#5c7f98', 0, -76, 15, -46, 0, -16, -15, -46); poly(g, '#83a9c2', 0, -76, -15, -46, 0, -40); }],
  cristalOn: [70, 100, (g) => { shade(g, 22); poly(g, '#4b5566', -20, 0, -14, -16, 14, -16, 20, 0); poly(g, '#ffd98a', 0, -76, 15, -46, 0, -16, -15, -46); poly(g, '#fff6d6', 0, -76, -15, -46, 0, -40); }],
  autel: [130, 90, (g) => { shade(g, 52); poly(g, '#454d60', -42, 0, -36, -34, 36, -34, 42, 0); poly(g, '#5d677e', -52, -34, -44, -48, 44, -48, 52, -34); oval(g, '#8f9ab4', 0, -42, 28, 5); for (const x of [-20, 0, 20]) oval(g, '#8794a6', x, -17, 4, 4, 0.7); oval(g, '#54804f', -38, -46, 16, 5); oval(g, '#54804f', 34, -2, 20, 6); line(g, '#54804f', 4, -44, -44, -47, -28, -42, -12); }],
  dormeur: [80, 100, (g) => { shade(g, 27); poly(g, '#56607a', -25, 0, -27, -34, -17, -60, 0, -70, 17, -60, 27, -34, 25, 0); poly(g, '#717d9b', -25, 0, -27, -34, -17, -60, 0, -70, -4, -30, -6, 0); line(g, '#2b3247', 3.5, -13, -42, -5, -40); line(g, '#2b3247', 3.5, 6, -40, 14, -42); line(g, '#2b3247', 3, -4, -27, 5, -27); oval(g, '#54804f', -3, -67, 17, 6); oval(g, '#6b9a5c', 13, -57, 9, 5); oval(g, '#54804f', -19, -2, 12, 5); }],
  i_souche: [60, 56, (g) => { shade(g, 21); poly(g, '#4d3b35', -17, 0, -15, -24, 15, -24, 18, 0); oval(g, '#8a6b55', 0, -25, 15, 6); oval(g, '#5d4639', 0, -25, 9, 3.5); oval(g, '#8a6b55', 0, -25, 4, 1.6); }],
  i_feu: [60, 64, (g) => { shade(g, 19); poly(g, '#4a4450', -16, 0, -12, -10, 12, -10, 16, 0); poly(g, '#ef8a45', -12, -9, -10, -28, 0, -46, 11, -26, 12, -9); poly(g, '#ffe09a', -6, -9, -3, -24, 2, -32, 6, -9); }],
  i_fleur: [56, 60, (g) => { shade(g, 14); line(g, '#4f7a5c', 4, 0, 0, 1, -24); for (let i = 0; i < 6; i++) { const a = i * 1.047; oval(g, '#f0a6c8', 1 + Math.cos(a) * 9, -32 + Math.sin(a) * 9, 7); } oval(g, '#ffe09a', 1, -32, 6); }],
  i_cairn: [60, 70, (g) => { shade(g, 21); oval(g, '#5b6072', 0, -8, 20, 9); oval(g, '#737a90', 2, -22, 15, 8); oval(g, '#646a7e', -1, -35, 11, 7); oval(g, '#8a92a9', 1, -46, 7, 5); }],
  i_lanterne: [56, 70, (g) => { shade(g, 16); poly(g, '#39323a', -12, 0, -14, -6, 14, -6, 12, 0); poly(g, '#ffd98a', -10, -6, -10, -32, 10, -32, 10, -6); poly(g, '#39323a', -14, -32, 0, -44, 14, -32); line(g, '#39323a', 3, -10, -8, -10, -32); line(g, '#39323a', 3, 10, -8, 10, -32); g.strokeStyle = '#8c7a55'; g.lineWidth = 3; g.beginPath(); g.arc(0, -47, 6, 0, 7); g.stroke(); }],
  i_cle: [56, 60, (g) => { shade(g, 16); g.strokeStyle = '#dcb76c'; g.lineWidth = 6; g.beginPath(); g.arc(-8, -32, 9, 0, 7); g.stroke(); line(g, '#dcb76c', 6, -2, -25, 14, -7); line(g, '#dcb76c', 5, 8, -14, 14, -20); }],
};
/* ---------- Monuments : un par zone, visible de loin ---------- */
const MARK = {
  lisiere: (g) => { shade(g, 92); for (const s of [-1, 1]) { poly(g, '#5b4636', s * 96, 0, s * 84, -120, s * 40, -206, s * 22, -196, s * 52, -112, s * 56, 0); poly(g, '#7d6249', s * 96, 0, s * 84, -120, s * 40, -206, s * 72, -112, s * 78, 0); } poly(g, '#8fe0a8', -50, -6, -46, -110, 0, -176, 46, -110, 50, -6); g.globalAlpha = 0.6; poly(g, '#e6ffe4', -26, -6, -22, -100, 0, -140, 22, -100, 26, -6); g.globalAlpha = 1; for (const [x, y, r] of [[-54, -196, 30], [0, -226, 38], [54, -198, 30], [-86, -150, 22], [88, -150, 22]]) { oval(g, '#3f8a5e', x, y, r, r * 0.8); oval(g, '#6bbd78', x - 6, y - 7, r * 0.6, r * 0.45); } },
  souches: (g) => { shade(g, 104); poly(g, '#5a3f33', -104, 0, -82, -40, -74, -132, 74, -140, 84, -40, 108, 0); poly(g, '#7a5846', -104, 0, -82, -40, -74, -132, -30, -134, -40, -40, -50, 0); oval(g, '#d9b384', 0, -138, 76, 26); for (const r of [58, 42, 27, 12]) { g.strokeStyle = '#9c7150'; g.lineWidth = 4; g.beginPath(); g.ellipse(0, -138, r, r * 0.34, 0, 0, 7); g.stroke(); } poly(g, '#1d1218', -24, 0, -22, -50, 0, -70, 22, -50, 24, 0); oval(g, '#ffcf7a', 0, -26, 10, 13, 0.9); for (const [x, y] of [[-66, -146], [58, -152], [78, -62]]) { oval(g, '#e87a6a', x, y, 17, 9); oval(g, '#fff0d6', x - 4, y - 3, 3); } },
  gue: (g) => { oval(g, '#8fd8e8', 0, -8, 118, 30, 0.4); oval(g, '#d5f6ff', 0, -10, 84, 18, 0.35); line(g, '#4a5a66', 13, -86, -4, -70, -206); line(g, '#4a5a66', 13, 86, -4, 70, -206); line(g, '#66798a', 15, -88, -204, 88, -204); line(g, '#c8a765', 5, 0, -204, 0, -178); g.fillStyle = '#3f8f8a'; g.beginPath(); g.moveTo(-52, -52); g.quadraticCurveTo(-40, -84, -38, -128); g.quadraticCurveTo(-34, -178, 0, -180); g.quadraticCurveTo(34, -178, 38, -128); g.quadraticCurveTo(40, -84, 52, -52); g.closePath(); g.fill(); poly(g, '#7fd0c4', -40, -58, -28, -130, -10, -172, -14, -58); line(g, '#dcb76c', 7, -53, -54, 53, -54); oval(g, '#dcb76c', 0, -40, 10, 12); },
  cairns: (g) => { shade(g, 100); poly(g, '#62667f', -92, 0, -98, -60, -62, -96, 62, -96, 98, -60, 92, 0); poly(g, '#7f849f', -92, 0, -98, -60, -62, -96, -20, -96, -36, -40, -40, 0); poly(g, '#72778f', -56, -90, -64, -150, -30, -186, 30, -186, 64, -150, 56, -90); poly(g, '#969bb7', -56, -90, -64, -150, -30, -186, -6, -186, -20, -90); poly(g, '#868ba6', -34, -180, -32, -222, 0, -238, 32, -222, 34, -180); oval(g, '#ffe9a8', -13, -206, 5, 6); oval(g, '#ffe9a8', 13, -206, 5, 6); poly(g, '#6e738c', -98, -60, -116, -20, -84, -8, -70, -40); poly(g, '#5b5f77', 98, -60, 116, -20, 84, -8, 70, -40); line(g, '#6fa06a', 8, -54, -150, -30, -186, 0, -184); oval(g, '#6fa06a', 46, -98, 26, 8); },
  // Un disque de pierre dorée à demi enterré, dont un grand morceau a été arraché : la marque du Mangeur d'aubes.
  cendres: (g) => { shade(g, 108); g.save(); g.beginPath(); g.rect(-140, -260, 280, 262); g.clip(); oval(g, '#8a5526', 6, -92, 106); oval(g, '#e0a548', 0, -96, 104); oval(g, '#ffd98a', -8, -104, 82); g.strokeStyle = '#b9762f'; g.lineWidth = 5; for (const r of [82, 58]) { g.beginPath(); g.arc(-4, -98, r, 0, 7); g.stroke(); } for (let i = 0; i < 12; i++) { const a = i * 0.5236; line(g, '#b9762f', 4, -4 + Math.cos(a) * 62, -98 + Math.sin(a) * 62, -4 + Math.cos(a) * 78, -98 + Math.sin(a) * 78); } g.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of [[92, -176, 46], [48, -204, 34], [112, -118, 36], [14, -214, 20]]) oval(g, '#000', x, y, r); g.globalCompositeOperation = 'source-over'; g.restore(); poly(g, '#3f4a44', -120, 2, -92, -24, -40, -14, 10, -28, 70, -12, 118, 2); poly(g, '#5b6f62', -120, 2, -92, -24, -40, -14, -20, 2); },
  seuil: (g) => { shade(g, 104); for (const [w, c] of [[40, '#a9c4dc'], [20, '#e6f3fb']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-88, -4); g.lineTo(-88, -110); g.quadraticCurveTo(-84, -214, 0, -218); g.quadraticCurveTo(84, -214, 88, -110); g.lineTo(88, -4); g.stroke(); } const a = g.createLinearGradient(0, -200, 0, 0); a.addColorStop(0, '#ff9fc0'); a.addColorStop(0.4, '#ffd98a'); a.addColorStop(0.75, '#8fe6e0'); a.addColorStop(1, '#b9a5ff'); g.globalAlpha = 0.72; g.fillStyle = a; g.beginPath(); g.moveTo(-68, -4); g.lineTo(-68, -110); g.quadraticCurveTo(-64, -194, 0, -198); g.quadraticCurveTo(64, -194, 68, -110); g.lineTo(68, -4); g.fill(); g.globalAlpha = 1; for (const [x, y, h] of [[-112, 0, 58], [110, 2, 70], [128, 0, 38]]) { poly(g, '#8fb4d6', x - 14, y, x, y - h, x + 14, y); poly(g, '#e6f3fb', x - 14, y, x, y - h, x - 2, y); } },
};
export const markArt = (id) => bake('m' + id, 290, 280, MARK[id]);
export const siteArt = (kind) => { const [w, h, fn] = SITE[kind]; return bake('x' + kind, w, h, fn); };
export const placeArt = (id) => { const [w, h, fn] = PLACE[id]; return bake('b' + id, w, h, fn); };

/* ---------- Personnages : le corps d'un côté, le bras armé de l'autre, pour les animer ---------- */
const PX = 360;
function raster(src, done) { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = PX; c.getContext('2d').drawImage(im, 0, 0, PX, PX); done(c); }; im.src = src; }
const inline = (svg) => 'data:image/svg+xml,' + encodeURIComponent(svg.replace(/<ellipse cx="60" cy="110"[^>]*>/, '').replace('<svg ', `<svg width="${PX}" height="${PX}" `));
export function actor(sp, shiny = false) {
  const key = `a${sp.key}${shiny}`;
  if (!cache.has(key)) {
    const out = { img: null, arm: null, at: pivot(sp) }, own = artOf(sp, shiny);
    cache.set(key, out);
    if (own) raster(own, (c) => { out.img = c; });
    else raster(inline(figureSvg(sp, shiny, 'bras')), (arm) => raster(inline(figureSvg(sp, shiny, 'corps')), (c) => { out.arm = arm; out.img = c; }));
  }
  return cache.get(key);
}
/** Silhouette blanche, pour l'éclair d'un coup reçu. */
function white(a, k) { const w = 'w' + k; if (!a[w]) { const c = a[w] = document.createElement('canvas'); c.width = c.height = PX; const t = c.getContext('2d'); t.drawImage(a[k], 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = '#fff'; t.fillRect(0, 0, PX, PX); } return a[w]; }
/** Personnage debout en (x, y). o : dir, lift, sx, sy, rot, arm (radians, + = vers l'avant), a (opacité), flash. */
export function drawActor(g, a, x, y, size, o = {}) {
  const { dir = 1, lift = 0, sx = 1, sy = 1, rot = 0, arm = 0, a: alpha = 1, flash = 0 } = o, k = Math.max(0.4, 1 - lift / 190);
  g.globalAlpha = 0.32 * alpha * k; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y, size * 0.3 * k, size * 0.1 * k, 0, 0, 7); g.fill();
  if (!a.img) { g.globalAlpha = 1; return; }
  const px = -size / 2 + a.at[0] * size, py = -size * 0.92 + a.at[1] * size;
  const body = (im, limb) => { g.drawImage(im, -size / 2, -size * 0.92, size, size); if (limb) { g.save(); g.translate(px, py); g.rotate(arm); g.drawImage(limb, -size / 2 - px, -size * 0.92 - py, size, size); g.restore(); } };
  g.save(); g.globalAlpha = alpha; g.translate(x, y - lift); g.scale(dir * sx, sy); g.rotate(rot); body(a.img, a.arm);
  if (flash > 0.02) { g.globalAlpha = alpha * Math.min(0.62, flash * 0.75); body(white(a, 'img'), a.arm && white(a, 'arm')); }
  g.restore(); g.globalAlpha = 1;
}
/** Apparence provisoire du héros, par classe : la même personne, qui change de tenue. */
const looks = {};
const HERO = { rougeserment: 'feu', portecime: 'terre', tissebraise: 'feu', passebrume: 'air', chanteracine: 'terre' };
export const heroLook = (cls) => (looks[cls] ||= { id: 900, key: `heros-${cls || 'arrivee'}`, name: 'Héros', cls: cls || 'lanternier', rarity: cls ? 'epique' : 'commun', types: [HERO[cls] || 'lumiere'], look: lookOf('m 1 meches brun'), art: `heros/${cls || 'arrivee'}` });
/** Portrait provisoire d'un habitant. */
export const npcLook = (id) => (looks['pnj' + id] ||= { id: 910 + Object.keys(NPCS).indexOf(id), key: `pnj-${id}`, name: NPCS[id].name, cls: NPCS[id].cls, rarity: 'rare', types: [NPCS[id].el], look: lookOf(NPCS[id].look), art: `pnj/${id}` });
