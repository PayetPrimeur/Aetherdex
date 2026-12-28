// Portraits procéduraux des Aethermons : silhouettes SVG originales dérivées de (types, look, stade).
// Si le catalogue fournit une URL dans `sprite`, elle est utilisée à la place.
import { ART } from '../data/art-list.js';
import { TYPES } from '../data/types.js';
import { seeded, pick } from '../core/rng.js';
import { classOf, CLASSES } from '../data/classes.js';

/* ---------- Couleurs ---------- */
function hsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}
const col = ([h, s, l], dl = 0, dh = 0, ds = 0) =>
  `hsl(${Math.round((h + dh + 360) % 360)} ${Math.round(Math.min(95, Math.max(0, s + ds)))}% ${Math.round(Math.min(96, Math.max(8, l + dl)))}%)`;

/* ---------- Ornements par type, dessinés pointe vers le haut depuis (0,0) ---------- */
const ORN = {
  feu: (c) => `<path d="M0 4C-11-2-9-13-3-19-3-13 1-13 2-26 11-17 13-5 0 4Z" fill="${c.hot}"/><path d="M0 3C-5-1-4-7 0-12 4-8 6-2 0 3Z" fill="#ffe08a"/>`,
  eau: (c) => `<path d="M0 4C-12 0-11-14 4-25 1-15 12-8 0 4Z" fill="${c.acc}"/><path d="M-1 0C-6-4-4-11 1-15" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>`,
  plante: (c) => `<path d="M0 4C-13-5-9-19 1-28 11-18 12-4 0 4Z" fill="${c.acc}"/><path d="M0 3V-20" stroke="${c.deep}" stroke-width="1.6"/>`,
  electrique: (c) => `<path d="M-3 4 -8-10-1-9-4-26 9-7 2-8 5 4Z" fill="${c.acc}"/>`,
  glace: (c) => `<path d="M0 5-7-8 0-28 7-8Z" fill="${c.acc}"/><path d="M0 5V-28L7-8Z" fill="#fff" fill-opacity=".45"/>`,
  combat: (c) => `<path d="M-5 4-7-14 0-20 7-14 5 4Z" fill="${c.acc}"/><path d="M-7-10H7" stroke="${c.lite}" stroke-width="3"/>`,
  poison: (c) => `<circle cy="-8" r="8" fill="${c.acc}"/><circle cx="6" cy="-20" r="5" fill="${c.acc}"/><circle cx="-3" cy="-11" r="2" fill="#fff" fill-opacity=".6"/>`,
  sol: (c) => `<path d="M-8 4-5-12 2-18 8-9 9 4Z" fill="${c.acc}"/><path d="M-5-4H7" stroke="${c.deep}" stroke-width="2"/>`,
  vol: (c) => `<path d="M0 4C-9-4-7-18 5-27 8-16 9-4 0 4Z" fill="${c.acc}"/><path d="M0 3C-1-8 1-17 5-26" fill="none" stroke="${c.lite}" stroke-width="1.8"/>`,
  psy: (c) => `<path d="M0 4C-4-6 0-10 0-12" stroke="${c.deep}" stroke-width="2.5" fill="none"/><circle cy="-18" r="7" fill="${c.acc}"/><circle cy="-18" r="3" fill="${c.lite}"/>`,
  insecte: (c) => `<path d="M0 4C-1-12 3-18 9-22" stroke="${c.deep}" stroke-width="3" fill="none"/><circle cx="10" cy="-23" r="4" fill="${c.acc}"/>`,
  roche: (c) => `<path d="M-8 4-9-9-2-21 7-13 8 4Z" fill="${c.acc}"/><path d="M-2-21 7-13 8 4 0-2Z" fill="${c.deep}" fill-opacity=".35"/>`,
  spectre: (c) => `<path d="M0 4C-9-3 4-9-3-16-6-21 1-25 5-27 2-20 10-16 7-8 6-3 3 0 0 4Z" fill="${c.acc}"/>`,
  dragon: (c) => `<path d="M-5 4C-7-8 0-20 9-26 6-14 9-4 5 4Z" fill="${c.acc}"/><path d="M-5-3 6-5M-3-11 6-12" stroke="${c.deep}" stroke-width="1.8"/>`,
  tenebres: (c) => `<path d="M-6 4C-9-10-4-20 6-28 2-14 8-4 6 4Z" fill="${c.deep}"/><path d="M-3 2C-4-8-1-16 4-22" stroke="${c.acc}" stroke-width="2" fill="none"/>`,
  acier: (c) => `<path d="M-6 4V-14L0-22 6-14V4Z" fill="${c.acc}"/><path d="M0-22 6-14V4H0Z" fill="#fff" fill-opacity=".4"/>`,
  fee: (c) => `<path d="M0 4C-12-1-12-15-5-17-1-18 0-13 0-13 0-13 1-18 5-17 12-15 12-1 0 4Z" fill="${c.acc}"/><circle cy="-22" r="3" fill="${c.lite}"/>`,
  normal: (c) => `<path d="M-7 4C-9-10-4-18 0-22 4-18 9-10 7 4Z" fill="${c.acc}"/><path d="M-3 2C-4-6-2-12 0-14 2-12 4-6 3 2Z" fill="${c.lite}"/>`,
};
const at = (body, x, y, rot = 0, sc = 1, flip = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${sc * flip} ${sc})">${body}</g>`;

/* ---------- Yeux ---------- */
function eye(x, y, r, c, mood, dir = 1) {
  if (mood === 3) return `<path d="M${x - r} ${y}q${r} ${-r * 1.4} ${r * 2} 0" fill="none" stroke="${c.ink}" stroke-width="2.6" stroke-linecap="round"/>`;
  const lid = mood === 1 ? `<path d="M${x - r * 1.4} ${y - r * (dir > 0 ? 1.5 : 0.5)}L${x + r * 1.4} ${y - r * (dir > 0 ? 0.5 : 1.5)}V${y - r * 2}H${x - r * 1.4}Z" fill="${c.main}"/>` : '';
  const iris = mood === 2 ? c.iris : c.ink;
  return `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.15}" fill="#fff"/><ellipse cx="${x + dir * r * 0.15}" cy="${y + r * 0.1}" rx="${r * 0.66}" ry="${r * 0.85}" fill="${iris}"/>${mood === 2 ? `<circle cx="${x + dir * r * 0.15}" cy="${y}" r="${r * 0.35}" fill="${c.ink}"/>` : ''}<circle cx="${x - r * 0.2}" cy="${y - r * 0.35}" r="${r * 0.28}" fill="#fff"/>${lid}`;
}
const face = (x, y, gap, r, c, mood, mouth) => eye(x - gap, y, r, c, mood, 1) + eye(x + gap, y, r, c, mood, -1) + [
  `<path d="M${x - 4} ${y + r + 4}q4 4 8 0" fill="none" stroke="${c.ink}" stroke-width="2" stroke-linecap="round"/>`,
  `<path d="M${x - 5} ${y + r + 3}h10l-2 4-3-3-3 3Z" fill="#fff" stroke="${c.ink}" stroke-width="1.4" stroke-linejoin="round"/>`,
  `<ellipse cx="${x}" cy="${y + r + 5}" rx="3" ry="2.4" fill="${c.ink}"/>`,
][mouth];

/* ---------- Motifs, découpés à la forme du corps ---------- */
function pattern(kind, c, rng) {
  if (kind === 0) return `<path d="M20 58h80v7H20zM20 73h80v6H20zM20 87h80v5H20z" fill="${c.deep}" fill-opacity=".3"/>`;
  if (kind === 1) {
    let s = '';
    for (let i = 0; i < 9; i++) s += `<circle cx="${22 + rng() * 76}" cy="${30 + rng() * 72}" r="${3 + rng() * 5}"/>`;
    return `<g fill="${c.acc}" fill-opacity=".55">${s}</g>`;
  }
  if (kind === 2) return `<path d="M60 0H130V130H60Z" fill="${c.deep}" fill-opacity=".22"/>`;
  return '';
}

/* ---------- Humanoïdes ----------
   Silhouettes élancées, sans contour : cape, torse, tenue et arme propres à chaque classe. */
const GEAR = {
  // [derrière le corps, devant le corps]
  pavois: (c) => ['', `<path d="M12 58 34 50 40 66 36 92 24 104 12 90Z" fill="${c.steel}"/><path d="M12 58 34 50 40 66 36 92 24 104Z" fill="#fff" fill-opacity=".14"/><path d="M24 58 31 74 25 94 17 76Z" fill="${c.acc}"/>`],
  masse: (c) => [`<path d="M94 104 88 40" stroke="${c.wood}" stroke-width="4.5" stroke-linecap="round"/><path d="M78 40 82 26 94 22 102 32 98 44 86 48Z" fill="${c.bone}"/><circle cx="86" cy="35" r="3" fill="${c.ink}"/><circle cx="95" cy="33" r="3" fill="${c.ink}"/>`, ''],
  croissant: (c) => [`<path d="M92 66C112 58 116 34 98 16 106 34 102 50 86 58Z" fill="${c.steel}"/><path d="M92 66C108 58 113 38 98 16 109 36 104 54 89 62Z" fill="#fff" fill-opacity=".45"/>`, ''],
  espadon: (c) => ['', `<path d="M88 62 97 8 104 2 105 12 95 64Z" fill="${c.steel}"/><path d="M92 62 104 2 105 12 95 64Z" fill="#fff" fill-opacity=".35"/><path d="M80 60 103 66" stroke="${c.acc}" stroke-width="5" stroke-linecap="round"/><path d="M91 64 88 78" stroke="${c.wood}" stroke-width="4.5" stroke-linecap="round"/>`],
  orbe: (c) => ['', `<circle cx="96" cy="50" r="17" fill="${c.glow}" fill-opacity=".22"/><circle cx="96" cy="50" r="9" fill="${c.glow}"/><circle cx="93" cy="47" r="3" fill="#fff" fill-opacity=".8"/><circle cx="24" cy="64" r="4" fill="${c.glow}" fill-opacity=".8"/><circle cx="18" cy="50" r="2.5" fill="${c.glow}" fill-opacity=".6"/>`],
  livre: (c) => ['', `<ellipse cx="94" cy="56" rx="20" ry="14" fill="${c.glow}" fill-opacity=".18"/><path d="M78 56 94 60 110 54 109 68 94 74 79 70Z" fill="${c.wood}"/><path d="M80 54 94 58 94 71 81 67ZM94 58 108 52 107 65 94 71Z" fill="${c.bone}"/><path d="M96 48q4-7-1-13M88 46q-4-5 0-10" stroke="${c.glow}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`],
  dagues: (c) => ['', `<path d="M27 74 14 94 24 92 33 78Z" fill="${c.steel}"/><path d="M93 74 106 94 96 92 87 78Z" fill="${c.steel}"/><path d="M25 70 36 79M95 70 84 79" stroke="${c.acc}" stroke-width="4" stroke-linecap="round"/>`],
  arc: (c) => [`<path d="M88 14C112 30 112 76 88 96" stroke="${c.wood}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M88 14 84 55 88 96" stroke="${c.bone}" stroke-width="1.2" fill="none"/>`, `<path d="M70 58 112 54" stroke="${c.bone}" stroke-width="2"/><path d="M118 53 109 49 110 59Z" fill="${c.steel}"/>`],
  baton: (c) => ['', `<path d="M94 108C96 80 90 60 94 34" stroke="${c.wood}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M94 36C84 30 84 18 93 12M94 36C104 32 107 22 101 13" stroke="${c.wood}" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="96" cy="23" r="5.5" fill="${c.glow}"/><circle cx="96" cy="23" r="11" fill="${c.glow}" fill-opacity=".22"/>`],
  lanterne: (c) => ['', `<path d="M82 60C92 46 102 46 104 56" stroke="${c.wood}" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="104" cy="70" r="20" fill="${c.glow}" fill-opacity=".2"/><path d="M97 60H111L113 78H95Z" fill="${c.steel}"/><path d="M99 63H109L110 75H98Z" fill="${c.glow}"/>`],
};
const HEADWEAR = [
  // capuche
  (c) => `<path d="M60 8C44 10 40 28 43 46 50 40 70 40 77 46 80 28 76 10 60 8Z" fill="${c.cloth}"/><path d="M60 8C52 14 49 26 50 38 46 40 44 44 43 46 40 28 44 10 60 8Z" fill="${c.dark}"/>`,
  // chevelure longue
  (c) => `<path d="M60 10C44 10 41 24 43 34 46 26 54 22 62 22 70 22 75 27 77 36 80 22 74 10 60 10Z" fill="${c.hair}"/>`,
  // heaume ouvert
  (c) => `<path d="M42 34C40 16 50 8 60 8 70 8 80 16 78 34L74 44 72 30H48L46 44Z" fill="${c.steel}"/><path d="M57 4H63V30H57Z" fill="${c.acc}"/>`,
  // cornes et mèches
  (c) => `<path d="M46 22C34 18 32 8 36 0 38 10 46 12 52 16ZM74 22C86 18 88 8 84 0 82 10 74 12 68 16Z" fill="${c.bone}"/><path d="M60 11C46 11 42 22 44 34 48 26 54 24 58 27 64 23 73 26 76 34 78 22 74 11 60 11Z" fill="${c.hair}"/>`,
];
const SKIN = ['#e8c3a4', '#c99872', '#9a6b4c', '#6d4a38', '#b9c2cf', '#a9bfa6', '#b3a0c4'];
const HAIR = ['#e6dcc8', '#3a2f38', '#7d4634', '#b98d4f', '#8d97a8', '#5d3b52'];

function humanoid(sp, c, o, rng, k) {
  const cls = CLASSES[classOf(sp)], heavy = cls.role === 'gardien' || cls.role === 'lame', robe = cls.role === 'arcaniste' || cls.role === 'soutien';
  c.skin = pick(SKIN, rng); c.hair = pick(HAIR, rng); c.cloth = c.main;
  const head = heavy ? pick([1, 2, 3], rng) : pick([0, 0, 1, 3], rng);
  const [behind, before] = GEAR[cls.gear](c);
  const w = heavy ? 25 : 20;                                    // largeur d'épaules
  const cape = `<path d="M${60 - w + 4} 48C${30 - k * 3} 70 ${26 - k * 4} 92 ${28 - k * 4} 106L44 100 60 108 76 100 ${92 + k * 4} 106C${94 + k * 4} 92 ${90 + k * 3} 70 ${60 + w - 4} 48Z" fill="${c.deep}"/>`;
  const locks = head === 1 ? `<path d="M44 26C36 44 40 58 44 68L52 50H68L76 68C80 58 84 44 76 26Z" fill="${c.hair}"/>` : '';
  const legs = robe ? '' : `<path d="M47 78 44 110H56L59 84ZM73 78 76 110H64L61 84Z" fill="${c.deep}"/><path d="M45 97 43 111H57L57 97ZM75 97 77 111H63L63 97Z" fill="${heavy ? c.steel : c.wood}"/>`;
  const body = robe ? `M${60 - w} 50C48 43 72 43 ${60 + w} 50L76 74 86 111H34L44 74Z` : `M${60 - w} 50C48 43 72 43 ${60 + w} 50L77 82 60 92 43 82Z`;
  const arms = `<path d="M${61 - w} 52C${50 - w} 60 ${52 - w} 72 ${58 - w} 78" stroke="${c.dark}" stroke-width="9.5" fill="none" stroke-linecap="round"/><path d="M${59 + w} 52C${70 + w} 60 ${68 + w} 70 ${63 + w} 76" stroke="${c.dark}" stroke-width="9.5" fill="none" stroke-linecap="round"/><circle cx="${58 - w}" cy="80" r="4.8" fill="${c.skin}"/><circle cx="${63 + w}" cy="77" r="4.8" fill="${c.skin}"/>`;
  const trim = robe ? `<path d="M56 48H64L68 111H52Z" fill="${c.acc}" fill-opacity=".85"/><path d="M42 76Q60 84 78 76" stroke="${c.wood}" stroke-width="4" fill="none"/>` : `<path d="M50 48 60 60 70 48 66 82H54Z" fill="${c.acc}" fill-opacity=".8"/><path d="M43 79Q60 87 77 79" stroke="${c.wood}" stroke-width="5" fill="none"/>`;
  const pads = heavy || k > 1 ? `<path d="M${54 - w} 56C${54 - w} 43 ${64 - w} 41 ${72 - w} 48L${68 - w} 58ZM${66 + w} 56C${66 + w} 43 ${56 + w} 41 ${48 + w} 48L${52 + w} 58Z" fill="${heavy ? c.steel : c.acc}"/>` : '';
  const crest = k ? at(o, 60, 11, 0, 0.55 + k * 0.12) : '';
  const face = `<path d="M47 27C47 17 73 17 73 27 74 39 67 47 60 47 53 47 46 39 47 27Z" fill="${c.skin}"/>${head === 0 ? `<path d="M46 24H74V34C66 29 54 29 46 34Z" fill="${c.ink}" fill-opacity=".38"/>` : ''}
    <path d="M50.500 33.500Q54 30.500 57.500 33.500 54 36.500 50.500 33.500ZM62.500 33.500Q66 30.500 69.500 33.500 66 36.500 62.500 33.500Z" fill="${k ? c.glow : '#fff'}"/><circle cx="54.300" cy="33.500" r="1.500" fill="${c.ink}"/><circle cx="65.700" cy="33.500" r="1.500" fill="${c.ink}"/><path d="M57.500 41.500q2.500 1.200 5 0" stroke="${c.ink}" stroke-opacity=".5" stroke-width="1.300" fill="none" stroke-linecap="round"/>`;
  const aura = k > 1 ? `<path d="M10 104C24 92 34 98 44 102 60 92 78 96 110 104 88 112 32 112 10 104Z" fill="${c.glow}" fill-opacity=".22"/>` : '';
  return { body, back: aura + behind + cape + locks + legs, front: trim + arms + pads + crest + face + HEADWEAR[head](c) + before };
}

/* ---------- Silhouettes ---------- */
const BODIES = {
  // Petit bipède trapu, de face
  trapu(c, o, r, k) {
    const ears = pick([
      () => at(o, 42, 38, -24, 1) + at(o, 78, 38, 24, 1, -1),
      () => `<ellipse cx="38" cy="30" rx="8" ry="17" transform="rotate(-22 38 30)" fill="${c.main}"/><ellipse cx="82" cy="30" rx="8" ry="17" transform="rotate(22 82 30)" fill="${c.main}"/><ellipse cx="39" cy="31" rx="4" ry="11" transform="rotate(-22 39 31)" fill="${c.acc}"/><ellipse cx="81" cy="31" rx="4" ry="11" transform="rotate(22 81 31)" fill="${c.acc}"/>`,
      () => `<circle cx="37" cy="34" r="10" fill="${c.main}"/><circle cx="83" cy="34" r="10" fill="${c.main}"/><circle cx="37" cy="34" r="5" fill="${c.acc}"/><circle cx="83" cy="34" r="5" fill="${c.acc}"/>${at(o, 60, 28, 0, 0.9)}`,
    ], r)();
    const body = 'M60 26C86 26 92 46 88 60 98 74 94 104 60 104 26 104 22 74 32 60 28 46 34 26 60 26Z';
    return {
      body, back: at(o, 88, 92, 62, 1 + k * 0.25) + ears + `<ellipse cx="45" cy="104" rx="12" ry="7" fill="${c.deep}"/><ellipse cx="75" cy="104" rx="12" ry="7" fill="${c.deep}"/>`,
      front: `<ellipse cx="60" cy="86" rx="17" ry="15" fill="${c.lite}"/><ellipse cx="29" cy="76" rx="6" ry="11" transform="rotate(24 29 76)" fill="${c.dark}"/><ellipse cx="91" cy="76" rx="6" ry="11" transform="rotate(-24 91 76)" fill="${c.dark}"/>`,
      face: [60, 50, 13],
    };
  },
  // Quadrupède, tête à gauche
  quadrupede(c, o, r, k) {
    const legs = [40, 54, 78, 90].map((x, i) => `<rect x="${x - 5}" y="80" width="11" height="25" rx="5" fill="${i % 2 ? c.dark : c.deep}"/>`).join('');
    let spine = '';
    for (let i = 0; i <= k + 1; i++) spine += at(o, 60 + i * 11, 56 + i * 2, 12 + i * 10, 0.62 + k * 0.1);
    return {
      body: 'M34 30C54 26 60 42 60 52 76 48 100 54 100 74 100 92 84 94 66 93 50 94 36 88 38 72 18 72 12 58 16 46 19 36 26 31 34 30Z',
      back: at(o, 98, 66, 58, 1.05 + k * 0.25) + spine + at(o, 26, 36, -26, 0.8 + k * 0.12) + at(o, 46, 34, 20, 0.8 + k * 0.12, -1) + legs,
      front: `<ellipse cx="27" cy="62" rx="10" ry="6.5" fill="${c.lite}"/><path d="M60 92q18 4 32-4" stroke="${c.lite}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
      face: [33, 49, 9],
    };
  },
  // Oiseau
  oiseau(c, o, r, k) {
    const w = 20 + k * 7;
    const wing = (s) => `<path d="M${60 + s * 24} 56C${60 + s * (36 + w)} ${44 - k * 5} ${60 + s * (34 + w)} 84 ${60 + s * 22} 92 ${60 + s * 34} 78 ${60 + s * 32} 66 ${60 + s * 24} 56Z" fill="${c.dark}"/><path d="M${60 + s * 28} 62C${60 + s * (30 + w)} 58 ${60 + s * (28 + w)} 76 ${60 + s * 28} 84" fill="${c.acc}" fill-opacity=".8"/>`;
    return {
      body: 'M60 22C80 22 88 40 87 58 86 84 78 100 60 100 42 100 34 84 33 58 32 40 40 22 60 22Z',
      back: at(o, 50, 98, -152, 0.9) + at(o, 60, 100, 180, 1.05) + at(o, 70, 98, 152, 0.9) + wing(-1) + wing(1) + at(o, 53, 26, -18, 0.75 + k * 0.15) + at(o, 63, 25, 14, 0.9 + k * 0.15) + `<path d="M50 98v9M70 98v9M45 108h10M65 108h10" stroke="${c.beak}" stroke-width="3.4" stroke-linecap="round"/>`,
      front: `<path d="M60 62C76 62 78 78 60 94 42 78 44 62 60 62Z" fill="${c.lite}"/><path d="M52 52H68L60 64Z" fill="${c.beak}"/><path d="M52 52H68L66 55H54Z" fill="#fff" fill-opacity=".35"/>`,
      face: [60, 44, 12], noMouth: true,
    };
  },
  // Poisson flottant
  nageur(c, o, r, k) {
    return {
      body: 'M14 62C18 36 44 26 66 34 82 40 92 52 94 62 92 74 82 86 66 91 44 98 18 88 14 62Z',
      back: `<path d="M86 62C96 44 108 38 114 36 108 54 108 70 114 90 104 86 94 78 86 62Z" fill="${c.dark}"/>` + at(o, 54, 36, 6, 1.1 + k * 0.2) + at(o, 70, 40, 24, 0.9 + k * 0.15) + at(o, 56, 88, 170, 0.9) + (k ? at(o, 34, 36, -14, 0.8 + k * 0.15) : ''),
      front: `<path d="M18 72C34 92 62 92 82 76 62 82 38 82 18 72Z" fill="${c.lite}"/><path d="M52 62C64 58 72 64 70 76 62 78 54 72 52 62Z" fill="${c.dark}"/>`,
      face: [32, 57, 9],
    };
  },
  // Serpent lové
  serpent(c, o, r, k) {
    return {
      body: 'M42 18C62 14 74 28 70 44 68 54 62 58 66 66 84 62 104 70 104 86 104 102 84 108 58 108 30 108 14 102 16 88 18 76 34 74 40 66 36 58 24 56 22 42 21 28 30 20 42 18Z',
      back: at(o, 34, 24, -24, 0.9 + k * 0.2) + at(o, 56, 22, 20, 0.9 + k * 0.2, -1) + at(o, 100, 78, 34, 0.9 + k * 0.2) + (k > 1 ? at(o, 74, 46, 70, 1) + at(o, 74, 60, 84, 0.8) : ''),
      front: `<path d="M44 66C50 76 48 86 42 98" stroke="${c.lite}" stroke-width="12" fill="none" stroke-linecap="round" stroke-opacity=".9"/><path d="M54 90C70 82 86 82 98 88" stroke="${c.dark}" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="42" cy="52" rx="12" ry="6" fill="${c.lite}"/>`,
      face: [44, 38, 11],
    };
  },
  // Insecte vu de face
  insecte(c, o, r, k) {
    const wing = (s) => `<ellipse cx="${60 + s * 33}" cy="${50 - k * 3}" rx="${17 + k * 4}" ry="${11 + k * 2}" transform="rotate(${s * -30} ${60 + s * 33} ${50 - k * 3})" fill="${c.acc}" fill-opacity=".75"/><ellipse cx="${60 + s * 30}" cy="70" rx="${12 + k * 3}" ry="8" transform="rotate(${s * 24} ${60 + s * 30} 70)" fill="${c.acc}" fill-opacity=".55"/>`;
    const legs = [-1, 1].map((s) => [74, 84, 94].map((y, i) => `<path d="M${60 + s * 16} ${y}L${60 + s * (32 + i)} ${y + 2}L${60 + s * (36 + i * 2)} ${y + 14}" stroke="${c.deep}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('')).join('');
    return {
      body: 'M60 24C78 24 84 36 81 48 79 54 74 58 74 60 84 70 82 104 60 110 38 104 36 70 46 60 46 58 41 54 39 48 36 36 42 24 60 24Z',
      back: legs + wing(-1) + wing(1) + at(o, 50, 28, -22, 0.85 + k * 0.15) + at(o, 70, 28, 22, 0.85 + k * 0.15, -1),
      front: `<path d="M46 76q14 7 28 0M45 88q15 7 30 0M50 99q10 5 20 0" stroke="${c.lite}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M52 57l-4 8 8-3M68 57l4 8-8-3" fill="${c.beak}"/>`,
      face: [60, 42, 11], noMouth: true,
    };
  },
  // Colosse minéral aux poings flottants
  colosse(c, o, r, k) {
    const fist = (s) => `<path d="M${60 + s * 36} 64l${s * 14}-6 ${s * 10} 10 ${s * -2} 14 ${s * -14} 6 ${s * -10}-9Z" fill="${c.dark}"/><path d="M${60 + s * 38} 68l${s * 12}-5 ${s * 5} 6 ${s * -14} 8Z" fill="${c.lite}" fill-opacity=".5"/>`;
    return {
      body: 'M44 24 78 22 92 44 88 78 74 96 42 96 28 74 28 42Z',
      back: at(o, 40, 32, -30, 1 + k * 0.2) + at(o, 80, 30, 30, 1 + k * 0.2, -1) + (k ? at(o, 60, 26, 0, 0.9 + k * 0.2) : '') + `<path d="M42 92 36 108H56L58 92ZM64 92 66 108H86L78 90Z" fill="${c.deep}"/>`,
      front: `<path d="M44 24 60 40 78 22ZM28 42 44 24 60 40 44 56Z" fill="#fff" fill-opacity=".14"/><path d="M52 74 60 66 68 74 60 86Z" fill="${c.acc}"/><path d="M60 66 68 74 60 86Z" fill="#fff" fill-opacity=".35"/>` + fist(-1) + fist(1),
      face: [60, 52, 13],
    };
  },
  // Béhémoth voûté, bras massifs
  behemoth(c, o, r, k) {
    return {
      body: 'M34 46C40 26 78 20 94 42 106 60 100 92 88 100 72 104 48 104 36 98 26 84 28 60 34 46Z',
      back: at(o, 58, 32, -6, 1 + k * 0.25) + at(o, 76, 34, 20, 0.9 + k * 0.22) + at(o, 92, 46, 44, 0.8 + k * 0.2) + `<path d="M50 96V110H66V96ZM76 96V110H92V94Z" fill="${c.deep}"/>`,
      front: `<path d="M36 56C18 60 12 82 18 104H36C32 88 38 78 46 70ZM92 58C108 64 112 84 106 104H90C94 90 90 80 82 72Z" fill="${c.dark}"/><path d="M18 104l4-7 4 7 4-7 5 7ZM90 104l5-7 4 7 4-7 4 7Z" fill="${c.bone}"/><path d="M40 52C46 42 66 42 72 54 74 68 66 76 56 76 44 76 38 66 40 52Z" fill="${c.main}"/><path d="M42 50C32 46 28 36 32 26 36 36 46 38 50 45ZM68 48C78 44 82 34 78 24 74 34 66 36 62 44Z" fill="${c.bone}"/><path d="M47 68 51 74 54 68ZM59 68 62 74 66 68Z" fill="${c.bone}"/>`,
      face: [56, 58, 8], noMouth: true,
    };
  },
  // Esprit flottant
  esprit(c, o, r, k) {
    const orbs = Array.from({ length: k + 1 }, (_, i) => `<circle cx="${[16, 104, 100][i]}" cy="${[50, 40, 92][i]}" r="${[6, 7, 5][i]}" fill="${c.acc}"/><circle cx="${[14, 102, 98][i]}" cy="${[48, 38, 90][i]}" r="2" fill="#fff" fill-opacity=".7"/>`).join('');
    return {
      body: 'M60 20C84 20 94 40 92 62 91 78 98 88 100 102 88 104 84 94 77 100 70 108 66 98 60 100 53 98 50 110 42 101 36 94 30 104 20 102 24 88 29 78 28 62 26 40 36 20 60 20Z',
      back: at(o, 60, 25, 4, 1.05 + k * 0.2) + (k ? at(o, 38, 32, -34, 0.8 + k * 0.1) + at(o, 82, 32, 34, 0.8 + k * 0.1, -1) : ''),
      front: orbs + `<path d="M30 68C18 66 16 78 24 82M90 68C102 66 104 78 96 82" stroke="${c.main}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M46 84q14 8 28 0" stroke="${c.lite}" stroke-width="4" stroke-opacity=".6" fill="none" stroke-linecap="round"/>`,
      face: [60, 52, 14],
    };
  },
};
const AFFINITY = {
  normal: 'quadrupede behemoth trapu', feu: 'quadrupede behemoth oiseau', eau: 'nageur trapu serpent', plante: 'trapu quadrupede esprit',
  electrique: 'insecte serpent oiseau'      /* jamais de petit bipède jaune : trop proche de personnages existants */, glace: 'quadrupede colosse behemoth', combat: 'behemoth colosse', poison: 'serpent esprit insecte',
  sol: 'quadrupede behemoth serpent', vol: 'oiseau', psy: 'esprit trapu', insecte: 'insecte', roche: 'colosse quadrupede',
  spectre: 'esprit', dragon: 'serpent behemoth quadrupede', tenebres: 'behemoth esprit oiseau', acier: 'colosse insecte', fee: 'trapu esprit oiseau',
};

export function creatureSvg(sp, shiny = false) {
  const rng = seeded(sp.look);
  const [t1, t2 = t1] = sp.types;
  const m = hsl(TYPES[t1].color), a = hsl(TYPES[t2].color);
  // Fantasy sombre : couleurs assourdies et un peu plus profondes. Les chromatiques gardent leur éclat.
  if (!shiny) { m[1] *= 0.68; m[2] = m[2] * 0.8 + 3; a[1] *= 0.8; a[2] *= 0.92; }
  const dh = (rng() - 0.5) * 26 + (shiny ? 150 : 0), ah = (t1 === t2 ? (rng() < 0.5 ? 38 : -38) : 0) + (shiny ? 60 : 0);
  const ds = shiny ? 14 : 0;
  const c = {
    main: col(m, 2, dh, ds), dark: col(m, -10, dh, ds), deep: col(m, -24, dh, ds), lite: col(m, 28, dh + 10, ds),
    acc: col(a, t1 === t2 ? 12 : 0, dh + ah, ds), hot: shiny ? col(a, 5, dh + ah) : '#e8703c', ink: '#15151f', bone: '#d9cfb8', steel: shiny ? '#f0d58a' : '#8d99a6', wood: '#5a4238', glow: col(hsl(TYPES[t2].color), 16, shiny ? 40 : 0, 10), beak: '#cfa04a', iris: col(a, 4, ah + 180),
  };
  const k = sp.stage, human = classOf(sp);
  const kind = pick(AFFINITY[t1].split(' '), rng);
  const b = human ? humanoid(sp, c, ORN[t2](c), rng, k) : BODIES[kind](c, ORN[t2](c), rng, k);
  const mood = k === 0 ? pick([0, 2, 2, 3], rng) : pick([1, 1, 2, 2], rng);
  const [fx, fy, gap] = b.face || [0, 0, 0];
  const er = (k === 0 ? 6.2 : k === 1 ? 5.1 : 4.5) * (gap < 10 ? 0.85 : 1);
  const mouth = b.noMouth ? '' : null;
  const eyes = human ? '' : mouth === '' ? eye(fx - gap, fy, er, c, mood, 1) + eye(fx + gap, fy, er, c, mood, -1) : face(fx, fy, gap, er, c, mood, Math.floor(rng() * 3));
  const sc = [0.84, 0.93, 1][k];
  const spark = shiny ? [[14, 20, 1], [106, 26, 0.8], [100, 104, 0.9], [18, 96, 0.6]].map(([x, y, s]) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z" fill="#fff6c8"/>`).join('') : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -14 132 132"><defs><clipPath id="b"><path d="${b.body}"/></clipPath><linearGradient id="g" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0b0d1c" stop-opacity=".5"/></linearGradient></defs><ellipse cx="60" cy="110" rx="${38 * sc}" ry="5" fill="#000" fill-opacity=".22"/><g transform="translate(${60 - 60 * sc} ${110 - 110 * sc}) scale(${sc})">${b.back}<path d="${b.body}" fill="${c.main}"/><g clip-path="url(#b)">${human ? '' : pattern(Math.floor(rng() * 4), c, rng)}<path d="${b.body}" fill="url(#g)"/></g>${b.front}${eyes}</g>${spark}</svg>`;
}

/** Image fournie dans art/creatures/ (numéro de l'espèce), ou art/heros/ pour une classe. */
export const artOf = (sp, shiny = false) => (sp.art && ART[sp.art]) || (shiny && ART[`creatures/${sp.id}-chroma`]) || ART[`creatures/${sp.id}`] || null;
const cache = new Map();
/** URL utilisable dans <img src>. */
export function spriteUrl(sp, shiny = false) {
  const own = artOf(sp, shiny); if (own) return own;
  if (sp.sprite) return (shiny && sp.spriteShiny) || sp.sprite;
  const key = sp.id * 2 + (shiny ? 1 : 0);
  if (!cache.has(key)) cache.set(key, 'data:image/svg+xml,' + encodeURIComponent(creatureSvg(sp, shiny)));
  return cache.get(key);
}

/* ---------- Décors de l'arène, un par région ---------- */
const SCENES = [
  { sky: '#5b3a48', haze: '#a8685a', hills: ['#5e3b47', '#432d3e', '#2c2132', '#1b1726'], sun: '#f0c79a', kind: 'mesa' },
  { sky: '#1f4146', haze: '#4d7568', hills: ['#254b4b', '#1a3a3e', '#122b31', '#0c1f26'], sun: '#d5e3bd', kind: 'arbres' },
  { sky: '#33476b', haze: '#7c94b0', hills: ['#566f92', '#3c5376', '#273a57', '#18263c'], sun: '#eef3f8', kind: 'pics' },
  { sky: '#352c55', haze: '#75597f', hills: ['#443965', '#31294f', '#221d3b', '#161329'], sun: '#efd38a', kind: 'mats' },
];
export function sceneSvg(region) {
  const s = SCENES[(region - 1) % 4], rng = seeded(region * 97 + 4);
  let out = `<rect width="800" height="500" fill="${s.sky}"/><path d="M0 190C200 150 560 230 800 170V500H0Z" fill="${s.haze}" fill-opacity=".55"/><circle cx="600" cy="120" r="46" fill="${s.sun}" fill-opacity=".9"/><circle cx="600" cy="120" r="78" fill="${s.sun}" fill-opacity=".16"/>`;
  s.hills.forEach((color, i) => {
    const y = 210 + i * 58, sharp = s.kind === 'pics' && i < 3;
    let d = `M0 500V${y}`, x = 0, extra = '';
    while (x < 800) {
      const w = 60 + rng() * 90, h = (sharp ? 90 - i * 22 : 34 - i * 5) * (0.5 + rng());
      if (sharp) { d += `L${x + w / 2} ${y - h}L${x + w} ${y}`; if (i < 2) extra += `<path d="M${x + w / 2} ${y - h}l${w * 0.13} ${h * 0.27}-${w * 0.1}-${h * 0.05}-${w * 0.05} ${h * 0.09}-${w * 0.11}-${h * 0.04}Z" fill="#fff" fill-opacity=".75"/>`; }
      else if (s.kind === 'mesa' && i < 2) d += `L${x + w * 0.2} ${y - h * 1.6}L${x + w * 0.75} ${y - h * 1.6}L${x + w} ${y}`;
      else d += `Q${x + w / 2} ${y - h} ${x + w} ${y}`;
      if (s.kind === 'arbres' && i > 0 && i < 3) extra += `<path d="M${x + w / 2} ${y - h * 0.4 - 66}l19 32h-9l14 34h-48l14-34h-9Z" fill="${color}"/>`;
      if (s.kind === 'mats' && i === 1 && rng() < 0.6) extra += `<path d="M${x + w / 2} ${y}V${y - 92}M${x + w / 2 - 14} ${y - 72}h28M${x + w / 2 - 9} ${y - 84}h18" stroke="${color}" stroke-width="5"/><circle cx="${x + w / 2}" cy="${y - 96}" r="5" fill="${s.sun}"/>`;
      x += w;
    }
    out += extra + `<path d="${d}V500Z" fill="${color}"/>`;
  });
  // Nappes de brume, pour adoucir l'ambiance
  for (const [y, o] of [[250, 0.16], [330, 0.12], [410, 0.1]]) out += `<path d="M0 ${y}C180 ${y - 26} 330 ${y + 24} 500 ${y}S720 ${y - 18} 800 ${y + 6}V${y + 46}C620 ${y + 22} 420 ${y + 64} 240 ${y + 40}S60 ${y + 30} 0 ${y + 50}Z" fill="${s.haze}" fill-opacity="${o}"/>`;
  // Courbes de niveau : le relevé de terrain du « Field Research Terminal »
  for (let i = 0; i < 5; i++) out += `<ellipse cx="400" cy="440" rx="${120 + i * 62}" ry="${22 + i * 13}" fill="none" stroke="#fff" stroke-opacity="${0.2 - i * 0.03}" stroke-width="1.5"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMax slice">${out}</svg>`;
}
export const sceneUrl = (region) => (ART[`combats/${(region - 1) % 4 + 1}`] ? `url("${ART[`combats/${(region - 1) % 4 + 1}`]}")` : `url("data:image/svg+xml,${encodeURIComponent(sceneSvg(region))}")`);
