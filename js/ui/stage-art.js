// Décors d'écran et objets illustrés, dessinés par le code. Une image déposée dans art/ les remplace automatiquement (voir docs/ART.md).
import { ART } from '../data/art-list.js';
import { tplOf, GEAR } from '../data/gear-config.js';

export const artUrl = (key) => (Object.hasOwn(ART, key) ? ART[key] : null);
const uri = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const memo = new Map();
const once = (key, fn) => { if (!memo.has(key)) memo.set(key, fn()); return memo.get(key); };

/* ---------- Décors plein écran, 390 × 780, sol vers y = 520 ---------- */
const SCENE = {
  cercle:   { sky: ['#0d1033', '#3a2c6e', '#8a5ea8'], floor: ['#2b2458', '#0c0a22'], glow: '#c9a6ff', extra: () => `${pillars('#1c1840', '#2d265c')}<g fill="none" stroke="#e7d6ff"><ellipse cx="195" cy="548" rx="168" ry="44" stroke-width="3" stroke-opacity=".8"/><ellipse cx="195" cy="548" rx="138" ry="35" stroke-opacity=".5"/><ellipse cx="195" cy="548" rx="92" ry="22" stroke-width="2" stroke-opacity=".7"/><path d="M195 504 330 566 62 552 312 524 86 578Z" stroke-opacity=".35"/></g>` },
  tente:    { sky: ['#101c2c', '#2c4048', '#7a6a4c'], floor: ['#4a4a30', '#17140f'], glow: '#ffb35c', extra: () => `${trees('#14241f')}<path d="M-30 430 70 236 170 430Z" fill="#7d4a3a"/><path d="M70 236 170 430H92Z" fill="#54302a"/><path d="M52 430 70 300 92 430Z" fill="#2a1814"/><path d="M420 430 330 256 240 430Z" fill="#8a6a45"/><path d="M330 256 240 430H308Z" fill="#5f472f"/><path d="M0 214Q100 262 195 226T390 204" fill="none" stroke="#c9a673" stroke-width="3"/>${[40, 96, 150, 212, 268, 330].map((x, i) => `<path d="M${x} ${[232, 243, 241, 224, 214, 208][i]}v9" stroke="#c9a673" stroke-width="2"/><ellipse cx="${x}" cy="${[250, 261, 259, 242, 232, 226][i]}" rx="8" ry="10" fill="#ffd98a"/>`).join('')}` },
  forge:    { sky: ['#120c12', '#40201c', '#a34a22'], floor: ['#3d2620', '#120a0c'], glow: '#ff9a3c', extra: () => `<path d="M0 0H390V470H318V250Q318 150 195 150T72 250V470H0Z" fill="#241a20"/><path d="M96 470V258Q96 176 195 176T294 258V470Z" fill="#150c0e"/><path d="M112 470V270Q112 196 195 196T278 270V470Z" fill="#ff7a1f" fill-opacity=".55"/><path d="M140 470Q132 380 166 340 160 400 190 300 214 380 226 350 256 400 248 470Z" fill="#ffb347"/><path d="M166 470Q164 420 184 396 186 430 200 376 214 430 222 470Z" fill="#fff0b5"/>${bricks()}` },
  rune:     { sky: ['#0a1626', '#1d3c5c', '#4d86a0'], floor: ['#1f3a50', '#081019'], glow: '#7fe0ff', extra: () => `${pillars('#122537', '#1d3b54')}<g fill="none" stroke="#9feaff" stroke-width="4" stroke-linecap="round" stroke-opacity=".8"><path d="M52 210V280M52 210 72 230 52 250M338 200V270M338 235 318 215M338 235 318 255M195 96V150M175 112 195 132 215 112"/></g>` },
  arche:    { sky: ['#16263a', '#3f5a66', '#a8987a'], floor: ['#4f4a34', '#1a1510'], glow: '#ffdca0', extra: () => `<path d="M-10 150Q40 96 104 118T220 70 330 104 400 82V600H-10Z" fill="#4d4a48"/><path d="M-10 150Q40 96 104 118L88 240 120 330 70 420 96 560H-10Z" fill="#63605a"/><path d="M220 70 330 104 400 82V300L330 250 296 330 250 220Z" fill="#5a5753"/><path d="M-10 560Q60 500 120 520T250 470 310 420 200 380 90 330 130 270 260 250 300 190" fill="none" stroke="#8d7d60" stroke-width="22" stroke-linecap="round"/><path d="M-10 560Q60 500 120 520T250 470 310 420 200 380 90 330 130 270 260 250 300 190" fill="none" stroke="#b7a47e" stroke-width="13" stroke-linecap="round" stroke-dasharray="16 7"/><g fill="#5f7f45">${[[30, 128, 34], [150, 100, 28], [286, 86, 32], [374, 92, 26], [10, 330, 24], [372, 352, 30], [196, 452, 22]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.42}"/>`).join('')}</g><g stroke="#4f6b3c" stroke-width="4" stroke-linecap="round">${[[40, 134, 46], [160, 104, 60], [300, 92, 40], [364, 100, 66], [24, 336, 40], [366, 360, 34]].map(([x, y, h]) => `<path d="M${x} ${y}q-6 ${h / 2} 2 ${h}"/>`).join('')}</g>` },
  lanterne: { sky: ['#0b1420', '#1f3a40', '#64704f'], floor: ['#2b3c34', '#0a1210'], glow: '#ffd98a', extra: () => `${trees('#0d1f22')}<path d="M192 500V210Q192 160 232 158" fill="none" stroke="#3a2a22" stroke-width="13" stroke-linecap="round"/><path d="M212 176h40l-7 60h-26Z" fill="#fff0b5"/><path d="M206 176 232 154 258 176Z" fill="#33272a"/>` },
  mur:      { sky: ['#141826', '#3b3a4c', '#8b7256'], floor: ['#4a3d34', '#14100f'], glow: '#ffdca0', extra: () => `${trees('#171c26')}<path d="M34 120H356V520H34Z" fill="#4d382c"/><path d="M20 128 195 62 370 128 356 146H34Z" fill="#33251f"/><path d="M34 210H356M34 300H356M34 390H356" stroke="#3b2a21" stroke-width="4"/>` },
};
Object.assign(SCENE, {
  ravine: { sky: ['#05070d', '#13261f', '#5c7a3a'], floor: ['#26361f', '#070b08'], glow: '#c9e27a', extra: () => `${[['#0b130f', 0], ['#132019', 34], ['#1c2e22', 72]].map(([c, d]) => `<path d="M0 0H${150 - d}Q${92 - d} 150 ${128 - d} 290T${84 - d * 0.6} 560L0 640ZM390 0H${240 + d}Q${302 + d} 170 ${262 + d} 310T${308 + d * 0.6} 560L390 640Z" fill="${c}"/>`).reverse().join('')}<g fill="none" stroke="#3a2a20" stroke-linecap="round"><path d="M0 120Q90 140 104 250T72 430" stroke-width="13"/><path d="M390 70Q296 120 292 230T330 420" stroke-width="15"/><path d="M40 0Q70 90 128 120M350 0Q330 60 262 96M104 250Q130 280 122 330M292 230Q266 262 274 318" stroke-width="7"/></g><g fill="#7da34e" fill-opacity=".7"><circle cx="122" cy="334" r="5"/><circle cx="274" cy="322" r="5"/><circle cx="130" cy="122" r="4"/><circle cx="260" cy="98" r="4"/></g>` },
  foret: { sky: ['#0b1626', '#1f3f40', '#5f7f5a'], floor: ['#2b4434', '#0a1210'], glow: '#e8f0a8', extra: () => `${trees('#0d1f22')}<g transform="translate(0 60)">${trees('#14302c')}</g><path d="M0 560Q90 520 170 556T390 540V780H0Z" fill="#1b2f26"/>` },
});
const pillars = (a, b) => [[-10, 1], [44, 0.82], [346, 0.82], [400, 1]].map(([x, s]) => `<path d="M${x - 26 * s} 520V90H${x + 26 * s}V520Z" fill="${a}"/><path d="M${x - 26 * s} 520V90H${x - 6 * s}V520Z" fill="${b}"/><path d="M${x - 34 * s} 90H${x + 34 * s}V70H${x - 34 * s}ZM${x - 34 * s} 524H${x + 34 * s}V500H${x - 34 * s}Z" fill="${b}"/>`).join('');
const trees = (c) => [[4, 300, 58], [70, 356, 44], [122, 398, 34], [272, 392, 36], [326, 346, 46], [388, 292, 60]].map(([x, y, r]) => `<g fill="${c}"><path d="M${x - 6} ${y}h12l5 ${560 - y}h-22Z"/><circle cx="${x}" cy="${y - r * 0.5}" r="${r}"/><circle cx="${x - r * 0.7}" cy="${y}" r="${r * 0.72}"/><circle cx="${x + r * 0.7}" cy="${y}" r="${r * 0.72}"/></g>`).join('');
const rug = (a, b) => `<ellipse cx="195" cy="566" rx="206" ry="66" fill="${a}"/><ellipse cx="195" cy="566" rx="186" ry="57" fill="none" stroke="${b}" stroke-width="4"/><ellipse cx="195" cy="566" rx="168" ry="50" fill="none" stroke="${b}" stroke-opacity=".5" stroke-width="2"/>`;
const bricks = () => Array.from({ length: 26 }, (_, i) => { const y = 24 + Math.floor(i / 4) * 66, x = [6, 330, 34, 356][i % 4]; return `<rect x="${x}" y="${y + (i % 3) * 9}" width="30" height="15" rx="3" fill="#fff" fill-opacity=".045"/>`; }).join('');

/** Nappes de nuages au pied de chaque décor : la même brume partout. */
const clouds = (tint) => [[610, 0.16, '#cfd4ff', 62, 0], [672, 0.2, tint, 70, 31], [736, 0.3, '#2b3264', 84, 12]].map(([y, o, c, r, d]) => `<g fill="${c}" opacity="${o}">${Array.from({ length: 8 }, (_, i) => `<circle cx="${i * 60 - 18 + d}" cy="${y + ((i * 37 + d) % 26)}" r="${r * (0.62 + ((i * 53 + d) % 40) / 100)}"/>`).join('')}<rect y="${y + 14}" width="390" height="300"/></g>`).join('');
/** Décor peint de chaque lieu (images de Romain, dossier art/). */
const PAINTED = { lanterne: 'lieux/chargement', cercle: 'lieux/sanctuaire', tente: 'fonds/lumiere', forge: 'fonds/feu', rune: 'fonds/ombre', arche: 'fonds/terre', mur: 'fonds/air', foret: 'intro/scene-5', ravine: 'fonds/terre' };
export function backdrop(kind) {
  return artUrl(PAINTED[kind] || `fonds/${kind}`) || once(`f${kind}`, () => {
    const s = SCENE[kind];
    return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 780" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${s.sky[0]}"/><stop offset=".55" stop-color="${s.sky[1]}"/><stop offset="1" stop-color="${s.sky[2]}"/></linearGradient><linearGradient id="f" x2="0" y2="1"><stop stop-color="${s.floor[0]}"/><stop offset="1" stop-color="${s.floor[1]}"/></linearGradient><radialGradient id="g"><stop stop-color="${s.glow}" stop-opacity=".75"/><stop offset=".45" stop-color="${s.glow}" stop-opacity=".22"/><stop offset="1" stop-color="${s.glow}" stop-opacity="0"/></radialGradient><linearGradient id="r" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
      <rect width="390" height="780" fill="url(#s)"/><path d="M0 500Q195 470 390 500V780H0Z" fill="url(#f)"/>${s.extra()}<ellipse cx="195" cy="330" rx="260" ry="280" fill="url(#g)"/><ellipse cx="195" cy="556" rx="210" ry="62" fill="url(#g)"/><path d="M150 0h34l70 560H60ZM240 0h18l110 520h-90Z" fill="url(#r)" fill-opacity=".32"/>${clouds(s.glow)}
      ${Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 97) % 390}" cy="${120 + (i * 61) % 430}" r="${1 + (i % 3) * 0.8}" fill="#fff" fill-opacity="${0.18 + (i % 4) * 0.1}"/>`).join('')}</svg>`);
  });
}
/** Petits dessins d'écran : morceaux de lanterne, feu de camp, coffre, cadenas. */
const DRAW = {
  meche: '<path d="M32 58V34" stroke="#d9c9a2" stroke-width="8" stroke-linecap="round" stroke-dasharray="4 5"/><path d="M32 58V34" stroke="#a88f62" stroke-width="3"/><path d="M32 34C18 28 22 16 30 6 32 16 44 18 42 28 41 32 37 35 32 34Z" fill="#ff9a3c"/><path d="M32 32C26 29 28 22 32 17 36 22 38 28 32 32Z" fill="#fff0b5"/>',
  huile: '<path d="M26 8H38V18L50 34V54A6 6 0 0 1 44 60H20A6 6 0 0 1 14 54V34L26 18Z" fill="#b9d3da" fill-opacity=".55"/><path d="M17 38H47V53A4 4 0 0 1 43 57H21A4 4 0 0 1 17 53Z" fill="#e2a33a"/><path d="M17 38Q25 33 32 38T47 38V44H17Z" fill="#ffd477"/><path d="M24 4H40V12H24Z" fill="#8a5a36"/><path d="M22 28V50" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>',
  verre: '<path d="M20 8H44L52 52Q32 62 12 52Z" fill="#a9dbe8" fill-opacity=".6"/><path d="M20 8H32V58Q20 57 12 52Z" fill="#e4f7fb" fill-opacity=".55"/><path d="M18 5H46V12H18ZM10 50Q32 62 54 50V56Q32 66 10 56Z" fill="#c8964a"/><path d="M24 18 20 44" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-opacity=".8"/>',
  feu: '<path d="M12 58 52 48M12 48 52 58" stroke="#6b4a35" stroke-width="8" stroke-linecap="round"/><path d="M32 50C14 48 14 32 24 22 25 30 30 30 30 20 30 12 34 8 36 4 38 16 52 24 50 38 49 46 42 51 32 50Z" fill="#ff8a3c"/><path d="M32 48C23 46 24 36 31 28 33 34 40 36 39 42 38 46 36 48 32 48Z" fill="#ffe08a"/>',
  coffre: '<path d="M8 30H56V54H8Z" fill="#6a4a3c"/><path d="M8 30Q8 12 32 12T56 30Z" fill="#8a6049"/><path d="M14 15H21V54H14ZM43 15H50V54H43Z" fill="#e0b465"/><path d="M26 26H38V36L32 42 26 36Z" fill="#fff0c0"/>',
  ouvert: '<path d="M20 30Q18 2 60 2T100 30L94 44H26Z" fill="#5a3d31"/><path d="M28 32Q28 12 60 12T92 32L88 44H32Z" fill="#2b1c1a"/><ellipse cx="60" cy="48" rx="42" ry="13" fill="#ffe08a"/><ellipse cx="60" cy="46" rx="28" ry="8" fill="#fff8d8"/><path d="M14 48H106V88H14Z" fill="#7d5846"/><path d="M14 48H106V58H14Z" fill="#5a3d31"/><path d="M27 48H38V88H27ZM82 48H93V88H82Z" fill="#e0b465"/><path d="M50 50H70V66L60 74 50 66Z" fill="#fff0c0"/>',
  verrou: '<path d="M20 28V20A12 12 0 0 1 44 20V28" fill="none" stroke="#c8d0e0" stroke-width="6"/><path d="M14 28H50V56H14Z" fill="#c8964a"/><circle cx="32" cy="40" r="5" fill="#3a1f06"/><path d="M30 42H34V50H30Z" fill="#3a1f06"/>',
};
export const drawing = (k) => `<svg viewBox="${k === 'ouvert' ? '0 0 120 92' : '0 0 64 64'}" aria-hidden="true">${DRAW[k]}</svg>`;
export const backdropCss = (kind) => `background-image:url(&quot;${backdrop(kind)}&quot;)`;

/* ---------- Objets illustrés, 64 × 64 ---------- */
const TINT = { commun: ['#d9e0e6', '#8b98a5', '#4d5965'], rare: ['#bfe0ff', '#4f97dd', '#24548f'], epique: ['#e2c9ff', '#9a63e0', '#54308c'], legendaire: ['#fff0b8', '#eaaf3c', '#8d5a14'], mythique: ['#ffd9ec', '#f0649f', '#8c2456'] };
const W = '#6b4a35', G = '#e0b465', D = '#2a2230';
const ITEM = {
  epee: (a, b, c) => `<path d="M52 6 56 10 28 42 20 34Z" fill="${b}"/><path d="M52 6 24 38 20 34Z" fill="${a}"/><path d="M13 31 31 49 27 53 9 35Z" fill="${G}"/><path d="M18 40 22 44 12 54 8 50Z" fill="${W}"/><circle cx="8" cy="54" r="5" fill="${c}"/>`,
  dague: (a, b, c) => `<path d="M46 12Q50 30 32 42L24 34Q30 14 46 12Z" fill="${b}"/><path d="M46 12Q30 18 28 38L24 34Q30 14 46 12Z" fill="${a}"/><path d="M18 34 30 46 26 50 14 38Z" fill="${G}"/><path d="M20 44 24 48 13 58 8 53Z" fill="${W}"/><circle cx="22" cy="42" r="3" fill="${c}"/>`,
  baton: (a, b, c) => `<path d="M38 24 42 28 14 60 9 55Z" fill="${W}"/><path d="M36 28Q26 16 40 8 34 18 44 20T58 18Q58 34 42 32Z" fill="${G}"/><circle cx="45" cy="19" r="9" fill="${b}"/><circle cx="42" cy="16" r="4.500" fill="${a}"/><path d="M45 28A9 9 0 0 0 54 19Q52 26 45 28Z" fill="${c}"/>`,
  livre: (a, b, c) => `<path d="M10 14 34 8 56 18 34 26Z" fill="#f3e7c6"/><path d="M10 14 34 24V58L10 46Z" fill="${b}"/><path d="M34 24 56 16V48L34 58Z" fill="${c}"/><path d="M15 24 29 30V46L15 39Z" fill="none" stroke="${G}" stroke-width="2.500"/><circle cx="22" cy="35" r="4" fill="${a}"/>`,
  pavois: (a, b, c) => `<path d="M32 4 56 12V32Q54 50 32 60 10 50 8 32V12Z" fill="${G}"/><path d="M32 10 51 16V32Q49 46 32 54Z" fill="${c}"/><path d="M32 10 13 16V32Q15 46 32 54Z" fill="${b}"/><path d="M32 20 41 31 32 43 23 31Z" fill="${a}"/>`,
  lampe: (a, b, c) => `<path d="M32 4a8 8 0 0 1 8 8" fill="none" stroke="${G}" stroke-width="4"/><path d="M18 20 32 10 46 20Z" fill="${G}"/><path d="M20 20H44L48 48H16Z" fill="${b}"/><path d="M26 22H32V46H22Z" fill="${a}"/><path d="M32 26Q42 36 32 46 22 36 32 26Z" fill="#fff6d0"/><path d="M14 48H50L46 58H18Z" fill="${c}"/>`,
  1: (a, b, c) => `<path d="M10 38Q8 8 32 8T54 38V52H42V38H22V52H10Z" fill="${b}"/><path d="M10 38Q8 8 32 8V38H22V52H10Z" fill="${a}"/><path d="M29 6H35V40H29Z" fill="${G}"/><path d="M10 36H54V41H10Z" fill="${c}"/>`,
  2: (a, b, c) => `<path d="M20 8H44L58 56Q50 50 44 58 38 50 32 58 26 50 20 58 14 50 6 56Z" fill="${b}"/><path d="M20 8H32V58Q26 50 20 58 14 50 6 56Z" fill="${a}" fill-opacity=".75"/><path d="M18 6H46L42 16H22Z" fill="${G}"/><circle cx="32" cy="12" r="4" fill="${c}"/>`,
  3: (a, b, c) => `<path d="M8 14 22 7Q32 16 42 7L56 14 50 30 48 56H16L14 30Z" fill="${b}"/><path d="M8 14 22 7Q26 12 32 12V56H16L14 30Z" fill="${a}"/><path d="M16 46H48V52H16Z" fill="${G}"/><path d="M32 20 39 29 32 38 25 29Z" fill="${c}"/>`,
  4: (a, b, c) => `<path d="M4 24Q32 34 60 24V42Q32 52 4 42Z" fill="${b}"/><path d="M4 24Q32 34 60 24V29Q32 39 4 29Z" fill="${a}"/><path d="M22 22H42V48H22Z" fill="${G}"/><path d="M27 27H37V43H27Z" fill="${c}"/>`,
  5: (a, b, c) => `<path d="M20 6H42V34Q46 40 58 42V56H18Z" fill="${b}"/><path d="M20 6H30V40L28 56H18Z" fill="${a}"/><path d="M18 6H44V14H18Z" fill="${G}"/><path d="M18 50H58V56H18Z" fill="${c}"/>`,
  6: (a, b, c) => `<path d="M10 6Q12 32 32 36 52 32 54 6" fill="none" stroke="${G}" stroke-width="4"/><path d="M32 32 46 44 32 62 18 44Z" fill="${b}"/><path d="M32 32 18 44 32 46Z" fill="${a}"/><path d="M46 44 32 62V46Z" fill="${c}"/>`,
  7: (a, b, c) => `<circle cx="32" cy="42" r="16" fill="none" stroke="${G}" stroke-width="7"/><path d="M32 4 44 14 38 27H26L20 14Z" fill="${b}"/><path d="M32 4 20 14 32 16Z" fill="${a}"/><path d="M44 14 38 27H32V16Z" fill="${c}"/>`,
};
/** Famille de dessin d'une arme, d'après ses statistiques dominantes. */
function look(t, id) {
  if (t.slot) return t.slot;
  const k = Object.fromEntries(t.stats);
  if (/Lampe|Bougie|Réverbère/.test(t.name)) return 'lampe';
  if ((k.def || 0) >= 7) return 'pavois';
  if (/Registre|Cœur|Marée/.test(t.name)) return 'livre';
  if ((k.mag || 0) >= (k.atk || 0)) return 'baton';
  return (k.crit || 0) >= 4 ? 'dague' : 'epee';
}
export function itemUrl(tpl) {
  return artUrl(`objets/${tpl}`) || once(`o${tpl}`, () => { const t = GEAR[tpl]; return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${ITEM[look(t, tpl)](...TINT[t.rarity])}</svg>`); });
}
export const itemImg = (it) => `<img src="${itemUrl(typeof it === 'string' ? it : it.tpl)}" alt="" draggable="false">`;
export const rarityOf = (it) => tplOf(it).rarity;
/** Silhouette d'un emplacement vide. */
export const ghost = (slot) => once(`g${slot}`, () => `<img class="ghost" src="${uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${ITEM[slot || 'epee']('#8fa3b5', '#7b8fa2', '#64788b').replaceAll(G, '#8fa3b5').replaceAll(W, '#7b8fa2')}</svg>`)}" alt="" draggable="false">`);
const RUNE = { rempart: 'M20 46V22L32 14 44 22V46M20 34H44', etincelle: 'M36 12 22 36H34L28 52', moisson: 'M20 18Q46 18 44 34T26 48M32 14V52', epines: 'M32 12V52M32 24 20 16M32 24 44 16M32 40 20 32M32 40 44 32', sangsue: 'M32 12Q48 32 40 42T24 42 32 12', acharne: 'M18 18 46 46M46 18 18 46', premier: 'M32 52V14M20 26 32 14 44 26', souffle: 'M16 26Q32 14 34 26T48 24M16 40Q32 28 34 40T48 38', veille: 'M14 32Q32 14 50 32 32 50 14 32M32 26V38', traque: 'M20 14V40Q20 50 32 50T44 40M36 32 44 40 52 32', ecorce: 'M20 14Q32 32 20 50M32 14Q44 32 32 50M44 14Q56 32 44 50', lanterne: 'M22 24H42V48H22ZM32 12V24M32 32V40' };
export const runeImg = (kind, rarity) => `<img src="${artUrl(`runes/${kind}`) || once(`r${kind}${rarity}`, () => { const [a, b, c] = TINT[rarity]; return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 2 58 17V47L32 62 6 47V17Z" fill="${c}"/><path d="M32 6 54 19V45L32 58 10 45V19Z" fill="${b}"/><path d="M32 6 54 19 32 32 10 19Z" fill="${a}" fill-opacity=".55"/><path d="${RUNE[kind]}" fill="none" stroke="${D}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="${RUNE[kind]}" fill="none" stroke="#fff8e0" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/></svg>`); })}" alt="" draggable="false">`;
