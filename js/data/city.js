// Hautelampe, la ville du départ (demande de Romain, 2 janv. : grande, très belle, pas des bâtiments collés). Aucun affichage ici : seulement le plan.
// Des places reliées par des rues pavées ; les maisons s'alignent d'elles-mêmes le long des rues, sans jamais se toucher. Modèles : js/ui3d/ville.js.
// Décalages depuis la grande lanterne (CAMP), en pas : x vers la droite, y vers le bas de l'écran.
export const CENTER = { x: 13600, y: 25200 };
export const CITY = { name: 'Hautelampe', x: CENTER.x - 250, y: CENTER.y - 100, a: 1950, b: 1700 };
/** 0 au centre, 1 sur les remparts. */
export const ring = (x, y) => Math.hypot((x - CITY.x) / CITY.a, (y - CITY.y) / CITY.b);
export const inCity = (x, y, k = 1) => ring(x, y) < k;

/** Places : [x, y, rayon]. */
export const SQUARES = { place: [0, 0, 480], sanctuaire: [-1330, -700, 380], ruines: [830, -960, 350], guilde: [1130, 290, 290], forge: [-1400, 300, 270], marche: [40, 1040, 340] };
/** Rues : d'une place à l'autre. w : demi-largeur. */
export const STREETS = [
  { key: 'nord', w: 130, pts: [[0, 0], [63, -186], [82, -492], [-5, -808], [-145, -1092], [-282, -1274], [-449, -1488], [-631, -1730], [-760, -1900]] },
  { key: 'cercle', w: 100, pts: [[0, 0], [-420, -150], [-820, -440], [-1120, -610], [-1330, -720]] },
  { key: 'arche', w: 98, pts: [[0, 0], [300, -230], [560, -560], [800, -930]] },
  { key: 'tente', w: 98, pts: [[0, 0], [420, 90], [760, 120], [1130, 290]] },
  { key: 'forge', w: 98, pts: [[0, 0], [-480, 60], [-920, 190], [-1380, 290]] },
  { key: 'sud', w: 125, pts: [[0, 0], [30, 380], [70, 700], [40, 1040]] },
  { key: 'est', w: 76, pts: [[640, 110], [800, -40], [985, -279], [1291, -627], [1462, -820], [1644, -1025]] },
  { key: 'quaiouest', w: 82, pts: [[-1380, 290], [-1180, 760], [-700, 1090], [-300, 1120], [40, 1040]] },
  { key: 'quaiest', w: 82, pts: [[1130, 290], [1060, 660], [680, 960], [40, 1040]] },
  { key: 'haute', w: 90, pts: [[-1330, -720], [-1060, -1120], [-720, -1330], [-340, -1360]] },
  { key: 'ronde', w: 72, pts: [[-1330, -720], [-1560, -250], [-1380, 290]] },
];
/** Portes : là où une route traverse les remparts. */
const at = (p) => [CENTER.x + p[0], CENTER.y + p[1]];
const walk = (pts, step) => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / step)); for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, Math.atan2(b[0] - a[0], b[1] - a[1])]); } return out; };
/** Courbe douce par tous les points. */
const smooth = (pts) => { const o = [], P = (i) => pts[Math.min(pts.length - 1, Math.max(0, i))]; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 6; k++) { const t = k / 6, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; o.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } o.push(pts.at(-1)); return o; };
export const WAYS = STREETS.map((s) => ({ ...s, pts: smooth(s.pts) }));
const gate = (key) => { const l = walk(WAYS.find((w) => w.key === key).pts, 12).filter((p) => ring(...at(p)) >= 1)[0]; return { x: l[0], y: l[1], a: l[2] }; };
export const GATES = [gate('nord'), gate('est')];
/** Distance au pavé le plus proche : négative dessus. */
export function pave(x, y) {
  const dx = x - CENTER.x, dy = y - CENTER.y; let d = Infinity;
  for (const [a, b, r] of Object.values(SQUARES)) d = Math.min(d, Math.hypot(dx - a, dy - b) - r);
  for (const s of WAYS) for (let i = 0; i < s.pts.length - 1; i++) { const [p, q] = [s.pts[i], s.pts[i + 1]], ux = q[0] - p[0], uy = q[1] - p[1], t = Math.max(0, Math.min(1, ((dx - p[0]) * ux + (dy - p[1]) * uy) / (ux * ux + uy * uy || 1))); d = Math.min(d, Math.hypot(dx - p[0] - ux * t, dy - p[1] - uy * t) - s.w); }
  return d;
}

/* ---------- Bâtiments ---------- */
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** Modèles : demi-largeur et demi-profondeur au sol, en pas. */
export const SIZE = { maisonA: [118, 105], maisonB: [140, 118], maisonC: [102, 112], maisonD: [165, 112], maisonE: [112, 104], boulangerie: [150, 118], beffroi: [105, 105], guilde: [235, 165], halleforge: [215, 150], moulin: [120, 120], porte: [0, 0], tour: [82, 82], statues: [130, 90] };
/** Grands repères, posés à la main : [modèle, x, y, angle]. */
export const MAJOR = [['guilde', 1300, -60, 0], ['halleforge', -1480, 10, 0.12], ['beffroi', 300, -640, 0], ['boulangerie', -455, 480, 2.45], ['moulin', 1010, 1010, -0.5]];
const box = ([k, x, y, a]) => ({ k, x, y, a, w: SIZE[k][0], d: SIZE[k][1] });
const corners = (b, m = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [1, 0], [-1, 0], [0, 0]].map(([i, j]) => { const u = i * (b.w + m), v = j * (b.d + m), c = Math.cos(b.a), s = Math.sin(b.a); return [b.x + u * c + v * s, b.y - u * s + v * c]; });
const within = (b, x, y, m) => { const dx = x - b.x, dy = y - b.y, c = Math.cos(b.a), s = Math.sin(b.a); return Math.abs(dx * c - dy * s) < b.w + m && Math.abs(dx * s + dy * c) < b.d + m; };
export const HOUSES = MAJOR.map(box);
/** Au sud d'une place, rien de haut : on la voit en entier en y arrivant. */
/** Une maison cache ce qui est juste au nord d'elle (caméra haute) : jamais le pavé. */
const north = (b, d) => [0.2, 0.45, 0.7, 1].every((k) => pave(...at([b.x, b.y - d * k])) > 0 && pave(...at([b.x - 70, b.y - d * k])) > 0 && pave(...at([b.x + 70, b.y - d * k])) > 0);
const view = (b) => north(b, 185) && Object.values(SQUARES).every(([x, y, r]) => !(b.y - y > r * 0.5 && b.y - y < r + 290 && Math.abs(b.x - x) < r * 0.62));
const fits = (b) => view(b) && corners(b, 8).every(([x, y]) => ring(...at([x, y])) < 0.94 && pave(...at([x, y])) > 3) && !HOUSES.some((o) => corners(b, 15).some((p) => within(o, p[0], p[1], 0)) || corners(o, 15).some((p) => within(b, p[0], p[1], 0)));
const KINDS = ['maisonA', 'maisonB', 'maisonC', 'maisonD', 'maisonE'];
// Autour des places, puis le long des rues : la façade regarde le pavé
const fronts = [];
for (const [x, y, r] of Object.values(SQUARES)) for (let i = 0; i < 44; i++) { const t = i / 44 * Math.PI * 2 + 0.1; fronts.push([x + Math.sin(t) * r, y + Math.cos(t) * r, t + Math.PI]); }
for (const s of WAYS) for (const e of [1, -1]) for (const [x, y, a] of walk(s.pts, 36)) fronts.push([x + Math.cos(a) * s.w * e, y - Math.sin(a) * s.w * e, a - Math.PI / 2 * e]);
for (const [x, y, a] of fronts) for (let t = 0; t < 3; t++) { const k = KINDS[Math.floor(rnd() * 5)], [w, d] = SIZE[k], off = d + 22 + rnd() * 26 + t * 14, b = { k, x: x - Math.sin(a) * off, y: y - Math.cos(a) * off, a, w, d }; if (fits(b)) { HOUSES.push(b); break; } }

// Derrière, des maisons de fond de cour, tournées vers le sud
for (let i = 0; i < 2400; i++) { const k = KINDS[Math.floor(rnd() * 5)], [w, d] = SIZE[k], b = { k, x: (rnd() * 2 - 1) * CITY.a - 250, y: (rnd() * 2 - 1) * CITY.b - 100, a: (rnd() - 0.5) * 0.5, w, d }; if (fits(b) && !HOUSES.some((o) => corners(b, 30).some((p) => within(o, p[0], p[1], 0)))) HOUSES.push(b); }

/* ---------- Mobilier, jardins, remparts ---------- */
/** Ce qui ne bouge pas : [modèle, x, y, angle, échelle, rayon solide]. */
export const DRESS = [];
/** Ce qui occupe déjà les places : lanterne, sanctuaire, ruines, tableau. */
const KEEP = [[40, -60, 190], [-76, 150, 110], [-1330, -790, 300], [830, -1060, 380], [300, 235, 90], [1300, 150, 90], [-1470, 235, 110]];
const clear = (x, y, m) => !KEEP.some(([a, b, r]) => Math.hypot(a - x, b - y) < r + m) && !HOUSES.some((o) => within(o, x, y, m)) && !DRESS.some((o) => Math.hypot(o[1] - x, o[2] - y) < m + 40);
DRESS.push(['fontaine', 40, 1040, 0, 1.15, 145], ['statues', -262, -250, 0.75, 1.65, 128]);
for (const [k, x, y, a] of [['etal', -190, 890, 0.5], ['etal2', 270, 900, -0.5], ['etal3', -135, 1270, 2.5], ['etal', 300, 1170, -0.8], ['etal2', -120, 560, 1.2], ['etal3', 215, 590, -1.2], ['etal', 330, 300, -0.9], ['charrette', -1180, 170, 1.2], ['charrette', 420, 1230, 0.4], ['tonneaux', -1215, 420, 0], ['tonneaux', -640, 700, 0], ['tonneaux', 900, 420, 1], ['bois', -1600, 330, 0.3], ['puits', -760, 860, 0], ['puits', -860, -900, 0]]) if (clear(x, y, 46)) DRESS.push([k, x, y, a, 1, k === 'charrette' ? 40 : k === 'puits' ? 34 : 44]);
for (const [x, y, r] of Object.values(SQUARES)) { const n = Math.round(r / 52); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * Math.PI * 2, px = x + Math.sin(t) * (r - 46), py = y + Math.cos(t) * (r - 46); if (!STREETS.some((s) => walk(s.pts, 60).some((q) => Math.hypot(q[0] - px, q[1] - py) < s.w + 20))) if (clear(px, py, 16)) DRESS.push([['reverbere', 'bac', 'banniere', 'banc'][i % 4], px, py, t + (i % 4 === 3 ? Math.PI : 0), 1, i % 4 === 3 ? 18 : 12]); } }
for (const s of WAYS) walk(s.pts, 150).forEach(([x, y, a], i) => { const e = i % 2 ? 1 : -1, px = x + Math.cos(a) * (s.w - 14) * e, py = y - Math.sin(a) * (s.w - 14) * e; if (pave(...at([px, py])) > -40 && clear(px, py, 14) && !DRESS.some((o) => o[0] === 'reverbere' && Math.hypot(o[1] - px, o[2] - py) < 200) && !Object.values(SQUARES).some(([u, v, r]) => Math.hypot(px - u, py - v) < r)) DRESS.push([i % 3 === 2 ? 'bac' : 'reverbere', px, py, e > 0 ? a : a + Math.PI, 1, 10]); });
/** Arbres de la ville : ils remplacent la forêt d'avant. */
export const GREEN = [];
for (let i = 0; i < 2600; i++) { const x = (rnd() * 2 - 1) * CITY.a - 250, y = (rnd() * 2 - 1) * CITY.b - 100, p = pave(...at([x, y])), r = ring(...at([x, y])); if (r > 0.93 || p < 46 || HOUSES.some((o) => within(o, x, y, 46))) continue; const tree = p > 90 && rnd() < 0.34 && north({ x, y }, 330), gap = tree ? 150 : 62; if (GREEN.some((g) => Math.hypot(g.x - x, g.y - y) < Math.min(gap, g.tree ? 105 : 62)) || DRESS.some((o) => Math.hypot(o[1] - x, o[2] - y) < 60)) continue; const l = tree ? ['cerisier', 'bouleau', 'pommier', 'hetre', 'erable', 'peuplier'] : ['hortensia', 'rosier', 'buisson', 'fleurs', 'lys', 'clochette', 'fleurs']; GREEN.push({ kind: l[Math.floor(rnd() * l.length)], x, y, s: tree ? 0.62 + rnd() * 0.22 : 0.8 + rnd() * 0.35, v: Math.floor(rnd() * 3), tree }); }
/** Remparts : pans de mur et tours, interrompus aux portes. */
export const WALL = [];
{ const n = 52, P = (i) => { const t = i / n * Math.PI * 2; return [Math.sin(t) * CITY.a - 250, Math.cos(t) * CITY.b - 100]; }; for (let i = 0; i < n; i++) { const a = P(i), b = P(i + 1), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]), g = Math.min(...GATES.map((q) => Math.hypot(q.x - x, q.y - y))); if (g > 205) WALL.push({ k: 'mur', x, y, a: Math.atan2(-(b[1] - a[1]), b[0] - a[0]), len, w: len / 2, d: 26 }); if (i % 4 === 0 && Math.min(...GATES.map((q) => Math.hypot(q.x - a[0], q.y - a[1]))) > 260) WALL.push({ k: 'tour', x: a[0], y: a[1], a: 0, len: 0, w: 70, d: 70 }); } }
// Du dernier pan de mur jusqu'aux tours de la porte
for (const g of GATES) for (const e of [-1, 1]) { const t = [g.x + Math.cos(g.a) * 215 * e, g.y - Math.sin(g.a) * 215 * e]; let best = null; for (const w of WALL) if (w.k === 'mur') for (const f of [-1, 1]) { const p = [w.x + Math.cos(w.a) * w.w * f, w.y - Math.sin(w.a) * w.w * f], d = Math.hypot(p[0] - t[0], p[1] - t[1]); if (!best || d < best.d) best = { d, p }; } const l = best.d; if (l > 12) WALL.push({ k: 'mur', x: (best.p[0] + t[0]) / 2, y: (best.p[1] + t[1]) / 2, a: Math.atan2(-(t[1] - best.p[1]), t[0] - best.p[0]), len: l + 16, w: l / 2 + 8, d: 26 }); }
for (const g of GATES) WALL.push({ k: 'porte', x: g.x, y: g.y, a: g.a, len: 0, w: 0, d: 0 });
/** Tout ce qui arrête les pas, en coordonnées du monde : rectangles tournés et ronds. */
export const BOXES = [...HOUSES, ...WALL.filter((q) => q.w)].map((b) => ({ x: CENTER.x + b.x, y: CENTER.y + b.y, w: b.w, d: b.d, c: Math.cos(b.a), s: Math.sin(b.a), r: Math.hypot(b.w, b.d) }));
export const ROUNDS = [...DRESS.filter((d) => d[5]).map(([, x, y, , , r]) => ({ x: CENTER.x + x, y: CENTER.y + y, r })), ...GATES.flatMap((g) => [-1, 1].map((e) => ({ x: CENTER.x + g.x + Math.cos(g.a) * 178 * e, y: CENTER.y + g.y - Math.sin(g.a) * 178 * e, r: 78 })))];
/** Lieux des premières quêtes. */
const spot = (x, y) => ({ x: CENTER.x + x, y: CENTER.y + y, r: 60 });
export const SPOTS = { 'find-ville-0': spot(-335, 335), 'find-ville-1': spot(345, -495), 'find-ville-2': spot(-148, -128), 'find-ville-3': spot(-1290, -420), 'find-lampes-0': spot(-1175, 745), 'find-lampes-1': spot(1050, 650), 'find-lampes-2': spot(-1015, -1115) };
/** Ce qui bouge : posé à chaque image par world-view.js. [modèle, x, y, angle, échelle, hauteur, tour par seconde]. */
const mill = MAJOR.find((m) => m[0] === 'moulin');
export const LIVING = [['moulinailes', mill[1] + Math.sin(mill[3]) * 112, mill[2] + Math.cos(mill[3]) * 112, mill[3], 1, 295], ['fontaineau', 40, 1040, 0, 1.15, 0], ['grandelueur', -67, -34, 0, 1, 236]];
