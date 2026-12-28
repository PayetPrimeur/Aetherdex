// Dessins provisoires du monde : formes simples, pré-rendues une fois. À remplacer lors de l'étape design.
import { creatureSvg } from './sprites.js';
import { all } from '../data/catalog-provider.js';
import { classOf } from '../data/classes.js';
import { NPCS } from '../data/story-config.js';

const cache = new Map();
/** Dessine une fois dans une image ; l'ancrage est au milieu du bas. */
function bake(key, w, h, draw) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'), q = 2;
  c.width = w * q; c.height = h * q;
  const g = c.getContext('2d');
  g.scale(q, q); g.translate(w / 2, h - 8); g.lineCap = 'round'; g.lineJoin = 'round';
  draw(g);
  const out = { img: c, w, h };
  cache.set(key, out);
  return out;
}
const poly = (g, color, ...p) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.closePath(); g.fill(); };
const oval = (g, color, x, y, rx, ry = rx, a = 1) => { g.globalAlpha = a; g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.globalAlpha = 1; };
const line = (g, color, w, ...p) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.stroke(); };
const shade = (g, rx) => oval(g, '#000', 0, 0, rx, rx * 0.32, 0.28);

const PROPS = {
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
  echo: [70, 110, (g) => { shade(g, 26); poly(g, '#4b5566', -19, 0, -15, -82, 2, -96, 17, -80, 20, 0); poly(g, '#66728a', -19, 0, -15, -82, 2, -96, -2, 0); for (const [y, c] of [[-70, '#8fd8e8'], [-52, '#ffd98a'], [-34, '#c9a6ff'], [-16, '#a6e8a0']]) oval(g, c, 2, y, 5, 5); }],
  course: [70, 90, (g) => { shade(g, 25); poly(g, '#3c3740', -9, 0, -13, -34, 13, -34, 9, 0); poly(g, '#59525e', -22, -34, -15, -46, 15, -46, 22, -34); poly(g, '#4fb4dc', -13, -45, -7, -66, 0, -80, 8, -64, 13, -45); poly(g, '#d5f6ff', -6, -45, -1, -62, 6, -45); }],
  source: [80, 100, (g) => { shade(g, 26); poly(g, '#4b5566', -20, 0, -15, -24, 15, -24, 20, 0); poly(g, '#66728a', -24, -24, -17, -34, 17, -34, 24, -24); oval(g, '#ffe9a8', 0, -44, 19, 19, 0.35); oval(g, '#fff6d6', 0, -44, 12); }],
  veilleur: [70, 90, (g) => { shade(g, 22); poly(g, '#47526a', -17, 0, -12, -52, 0, -64, 12, -52, 17, 0); poly(g, '#65738f', -17, 0, -12, -52, 0, -64, -2, 0); oval(g, '#26304a', 0, -34, 14); oval(g, '#7c8bab', 0, -34, 10); }],
  cristal: [70, 100, (g) => { shade(g, 22); poly(g, '#4b5566', -20, 0, -14, -16, 14, -16, 20, 0); poly(g, '#5c7f98', 0, -76, 15, -46, 0, -16, -15, -46); poly(g, '#83a9c2', 0, -76, -15, -46, 0, -40); }],
  cristalOn: [70, 100, (g) => { shade(g, 22); poly(g, '#4b5566', -20, 0, -14, -16, 14, -16, 20, 0); poly(g, '#ffd98a', 0, -76, 15, -46, 0, -16, -15, -46); poly(g, '#fff6d6', 0, -76, -15, -46, 0, -40); }],
  autel: [130, 90, (g) => { shade(g, 52); poly(g, '#454d60', -42, 0, -36, -34, 36, -34, 42, 0); poly(g, '#5d677e', -52, -34, -44, -48, 44, -48, 52, -34); oval(g, '#8f9ab4', 0, -42, 28, 5); oval(g, '#9fe3e6', -20, -17, 4); oval(g, '#9fe3e6', 0, -17, 4); oval(g, '#9fe3e6', 20, -17, 4); }],
  dormeur: [80, 100, (g) => { shade(g, 27); poly(g, '#56607a', -25, 0, -27, -34, -17, -60, 0, -70, 17, -60, 27, -34, 25, 0); poly(g, '#717d9b', -25, 0, -27, -34, -17, -60, 0, -70, -4, -30, -6, 0); line(g, '#2b3247', 3.5, -13, -42, -5, -40); line(g, '#2b3247', 3.5, 6, -40, 14, -42); line(g, '#2b3247', 3, -4, -27, 5, -27); poly(g, '#dcb76c', -8, -56, 0, -63, 8, -56, 0, -50); }],
  i_souche: [60, 56, (g) => { shade(g, 21); poly(g, '#4d3b35', -17, 0, -15, -24, 15, -24, 18, 0); oval(g, '#8a6b55', 0, -25, 15, 6); oval(g, '#5d4639', 0, -25, 9, 3.5); oval(g, '#8a6b55', 0, -25, 4, 1.6); }],
  i_feu: [60, 64, (g) => { shade(g, 19); poly(g, '#4a4450', -16, 0, -12, -10, 12, -10, 16, 0); poly(g, '#ef8a45', -12, -9, -10, -28, 0, -46, 11, -26, 12, -9); poly(g, '#ffe09a', -6, -9, -3, -24, 2, -32, 6, -9); }],
  i_fleur: [56, 60, (g) => { shade(g, 14); line(g, '#4f7a5c', 4, 0, 0, 1, -24); for (let i = 0; i < 6; i++) { const a = i * 1.047; oval(g, '#f0a6c8', 1 + Math.cos(a) * 9, -32 + Math.sin(a) * 9, 7); } oval(g, '#ffe09a', 1, -32, 6); }],
  i_cairn: [60, 70, (g) => { shade(g, 21); oval(g, '#5b6072', 0, -8, 20, 9); oval(g, '#737a90', 2, -22, 15, 8); oval(g, '#646a7e', -1, -35, 11, 7); oval(g, '#8a92a9', 1, -46, 7, 5); }],
  i_lanterne: [56, 70, (g) => { shade(g, 16); poly(g, '#39323a', -12, 0, -14, -6, 14, -6, 12, 0); poly(g, '#ffd98a', -10, -6, -10, -32, 10, -32, 10, -6); poly(g, '#39323a', -14, -32, 0, -44, 14, -32); line(g, '#39323a', 3, -10, -8, -10, -32); line(g, '#39323a', 3, 10, -8, 10, -32); g.strokeStyle = '#8c7a55'; g.lineWidth = 3; g.beginPath(); g.arc(0, -47, 6, 0, 7); g.stroke(); }],
  i_cle: [56, 60, (g) => { shade(g, 16); g.strokeStyle = '#dcb76c'; g.lineWidth = 6; g.beginPath(); g.arc(-8, -32, 9, 0, 7); g.stroke(); line(g, '#dcb76c', 6, -2, -25, 14, -7); line(g, '#dcb76c', 5, 8, -14, 14, -20); }],
};
export const siteArt = (kind) => { const [w, h, fn] = SITE[kind]; return bake('x' + kind, w, h, fn); };
export const placeArt = (id) => { const [w, h, fn] = PLACE[id]; return bake('b' + id, w, h, fn); };

/* ---------- Personnages : les portraits existants, convertis une fois en image ---------- */
export function actor(sp, shiny = false) {
  const key = `a${sp.id}${shiny}`;
  if (!cache.has(key)) {
    const out = { img: null, w: 100, h: 100 };
    cache.set(key, out);
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 220; c.getContext('2d').drawImage(im, 0, 0, 220, 220); out.img = c; };
    im.src = sp.sprite ? (shiny && sp.spriteShiny) || sp.sprite : 'data:image/svg+xml,' + encodeURIComponent(creatureSvg(sp, shiny).replace(/<ellipse cx="60" cy="110"[^>]*>/, '').replace('<svg ', '<svg width="220" height="220" '));
  }
  return cache.get(key);
}
/** Apparence du héros selon sa classe : un portrait existant, en attendant l'étape design. */
const looks = {};
export const heroLook = (cls) => (looks[cls] ||= all().find((s) => classOf(s) === (cls || 'lanternier') && s.stage === 1) || all().find((s) => classOf(s) === cls) || all()[0]);
/** Portrait provisoire d'un personnage. */
export const npcLook = (id) => { const c = NPCS[id], list = all().filter((s) => classOf(s) === c.cls); return looks['pnj' + id] ||= list[c.look % list.length] || all()[0]; };
