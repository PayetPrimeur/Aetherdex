// Portraits procéduraux des Aethermons : silhouettes SVG originales dérivées de (types, look, stade).
// Si le catalogue fournit une URL dans `sprite`, elle est utilisée à la place.
import { TYPES } from '../data/types.js';
import { seeded, pick } from '../core/rng.js';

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
  normal: 'trapu quadrupede', feu: 'quadrupede trapu oiseau', eau: 'nageur trapu serpent', plante: 'trapu quadrupede esprit',
  electrique: 'trapu quadrupede oiseau', glace: 'quadrupede colosse nageur', combat: 'trapu colosse', poison: 'serpent esprit insecte',
  sol: 'quadrupede colosse serpent', vol: 'oiseau', psy: 'esprit trapu', insecte: 'insecte', roche: 'colosse quadrupede',
  spectre: 'esprit', dragon: 'serpent quadrupede', tenebres: 'quadrupede esprit oiseau', acier: 'colosse insecte', fee: 'trapu esprit oiseau',
};

export function creatureSvg(sp, shiny = false) {
  const rng = seeded(sp.look);
  const [t1, t2 = t1] = sp.types;
  const m = hsl(TYPES[t1].color), a = hsl(TYPES[t2].color);
  const dh = (rng() - 0.5) * 26 + (shiny ? 150 : 0), ah = (t1 === t2 ? (rng() < 0.5 ? 38 : -38) : 0) + (shiny ? 60 : 0);
  const ds = shiny ? 14 : 0;
  const c = {
    main: col(m, 2, dh, ds), dark: col(m, -10, dh, ds), deep: col(m, -24, dh, ds), lite: col(m, 28, dh + 10, ds),
    acc: col(a, t1 === t2 ? 12 : 0, dh + ah, ds), hot: shiny ? col(a, 5, dh + ah) : '#ff7a3a', ink: '#1a1f2b', beak: '#f2b134', iris: col(a, 4, ah + 180),
  };
  const kind = pick(AFFINITY[t1].split(' '), rng);
  const k = sp.stage;
  const b = BODIES[kind](c, ORN[t2](c), rng, k);
  const mood = k === 0 ? pick([0, 0, 2, 3], rng) : pick([0, 1, 1, 2], rng);
  const [fx, fy, gap] = b.face;
  const er = (k === 0 ? 7.2 : k === 1 ? 6.2 : 5.6) * (gap < 10 ? 0.85 : 1);
  const mouth = b.noMouth ? '' : null;
  const eyes = mouth === '' ? eye(fx - gap, fy, er, c, mood, 1) + eye(fx + gap, fy, er, c, mood, -1) : face(fx, fy, gap, er, c, mood, Math.floor(rng() * 3));
  const sc = [0.84, 0.93, 1][k];
  const spark = shiny ? [[14, 20, 1], [106, 26, 0.8], [100, 104, 0.9], [18, 96, 0.6]].map(([x, y, s]) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z" fill="#fff6c8"/>`).join('') : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -14 132 132"><defs><clipPath id="b"><path d="${b.body}"/></clipPath></defs><ellipse cx="60" cy="110" rx="${38 * sc}" ry="5" fill="#000" fill-opacity=".22"/><g transform="translate(${60 - 60 * sc} ${110 - 110 * sc}) scale(${sc})">${b.back}<path d="${b.body}" fill="${c.main}"/><g clip-path="url(#b)">${pattern(Math.floor(rng() * 4), c, rng)}<path d="${b.body}" fill="none" stroke="${c.deep}" stroke-width="9" stroke-opacity=".28" transform="translate(-4 -5)"/></g>${b.front}${eyes}</g>${spark}</svg>`;
}

const cache = new Map();
/** URL utilisable dans <img src>. */
export function spriteUrl(sp, shiny = false) {
  if (sp.sprite) return (shiny && sp.spriteShiny) || sp.sprite;
  const key = sp.id * 2 + (shiny ? 1 : 0);
  if (!cache.has(key)) cache.set(key, 'data:image/svg+xml,' + encodeURIComponent(creatureSvg(sp, shiny)));
  return cache.get(key);
}

/* ---------- Décors de l'arène, un par région ---------- */
const SCENES = [
  { sky: '#c9774a', haze: '#e9a86a', hills: ['#9a5548', '#6d3f49', '#432f42', '#2a2236'], sun: '#ffd9a0', kind: 'mesa' },
  { sky: '#3f7f74', haze: '#7fb58d', hills: ['#2f6a62', '#23534f', '#183d40', '#102a30'], sun: '#dff0b8', kind: 'arbres' },
  { sky: '#5b7fb0', haze: '#a9c6dd', hills: ['#7f9fc2', '#55779f', '#365274', '#22344f'], sun: '#ffffff', kind: 'pics' },
  { sky: '#5a4a86', haze: '#a07ab0', hills: ['#63508c', '#483b70', '#322b55', '#201d3c'], sun: '#f7dc7a', kind: 'mats' },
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
  // Courbes de niveau : le relevé de terrain du « Field Research Terminal »
  for (let i = 0; i < 5; i++) out += `<ellipse cx="400" cy="440" rx="${120 + i * 62}" ry="${22 + i * 13}" fill="none" stroke="#fff" stroke-opacity="${0.2 - i * 0.03}" stroke-width="1.5"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMax slice">${out}</svg>`;
}
export const sceneUrl = (region) => `url("data:image/svg+xml,${encodeURIComponent(sceneSvg(region))}")`;
