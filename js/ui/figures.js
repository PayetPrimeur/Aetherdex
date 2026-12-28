// Dessin provisoire des personnages, en attendant leurs images : silhouette élancée, visage, coiffure, tenue et arme de classe.
// part : 'corps' (sans le bras armé) ou 'bras' (lui seul), pour l'animer ; pivot(sp) donne son épaule.
// Espace de travail : 200 × 220, axe du corps à x = 100, pieds à y = 206.
import { TYPES } from '../data/types.js';
import { seeded, pick } from '../core/rng.js';
import { col, hsl } from './tint.js';

const SKIN = ['#f3d6bf', '#e9c1a0', '#cf9d78', '#a87350', '#7c4f38', '#a9c9c4', '#cfc6dd', '#3a3a4a'];
const HAIR = { noir: '#2a2532', brun: '#5f3d2c', roux: '#b5512b', blond: '#dfb865', blanc: '#eeeae2', argent: '#b9c3d6', gris: '#8d8f9a', bleu: '#3f6fb4', vert: '#5f8d6a', violet: '#7a5599' };
const p = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d, color, w, more = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const dot = (x, y, r, fill, o = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" fill-opacity="${o}"/>`;
const both = (f) => f(-1) + f(1);

/* ---------- Motifs d'élément, pointe vers le haut depuis (0,0) ---------- */
export const SIGIL = {
  feu: (c) => p('M0 5C-12-2-9-14-3-20-3-13 1-13 2-27 12-17 13-5 0 5Z', c.glow) + p('M0 4C-5-1-4-7 0-12 4-8 6-2 0 4Z', '#fff0b8'),
  eau: (c) => p('M0 5C-12 0-10-13 1-26 10-13 12 0 0 5Z', c.glow) + line('M-4-1C-6-6-4-10-1-14', '#fff', 2, 'stroke-opacity=".7"'),
  terre: (c) => p('M0 5-9-7-3-24 6-20 9-5Z', c.glow) + p('M0 5-3-24 6-20 9-5Z', '#000', 'fill-opacity=".22"'),
  air: (c) => p('M0 5C-10-4-8-18 5-28 9-16 10-4 0 5Z', c.glow) + line('M0 4C-1-8 1-17 4-25', '#fff', 1.6, 'stroke-opacity=".8"'),
  ombre: (c) => p('M5-26C-12-22-12 1 5 5-3-4-3-17 5-26Z', c.glow),
  lumiere: (c) => p('M0-28 3-13 13-10 3-7 0 6-3-7-13-10-3-13Z', c.glow) + dot(0, -10, 2.6, '#fff'),
};
export const at = (body, x, y, rot = 0, sc = 1, flip = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${sc * flip} ${sc})">${body}</g>`;

/* ---------- Armes : [derrière, main droite, main gauche]. Main droite en (143,124), main gauche en (58,132) ---------- */
const ARMS = {
  pavois: (c) => ['', line('M139 150V96', c.wood, 4) + p('M139 98 133 88 139 58 145 88Z', c.metal) + p('M139 58 145 88 139 98Z', '#fff', 'fill-opacity=".4"'), p('M22 92 52 84 80 94 77 146 52 180 26 148Z', c.metal) + p('M52 84 80 94 77 146 52 180Z', '#000', 'fill-opacity=".18"') + p('M31 99 52 93 71 100 69 142 52 166 34 143Z', c.cloth) + p('M52 93 71 100 69 142 52 166Z', '#000', 'fill-opacity=".16"') + at(c.sigil, 52, 141, 0, 1.15)],
  masse: (c) => ['', line('M140 176 148 74', c.wood, 5.500) + p('M130 78 133 50 147 41 165 48 168 76 150 86Z', c.metal) + p('M147 41 165 48 168 76 150 86Z', '#000', 'fill-opacity=".2"') + p('M126 70 122 62 132 58ZM172 68 177 59 167 56ZM141 42 149 30 154 43Z', c.trim) + at(c.sigil, 149, 73, 0, 0.7)],
  croissant: (c) => ['', line('M136 184 151 66', c.wood, 4.500) + p('M152 74C184 66 190 26 158 8 172 30 166 50 146 58Z', c.metal) + p('M152 74C180 66 186 30 158 8 178 32 174 58 149 66Z', '#fff', 'fill-opacity=".55"') + dot(150, 67, 5, c.trim)],
  espadon: (c) => ['', p('M137 108 153 14 160 4 165 15 151 110Z', c.metal) + p('M145 109 160 4 165 15 151 110Z', '#fff', 'fill-opacity=".45"') + line('M146 100 157 24', c.glow, 1.6) + line('M127 106 162 112', c.trim, 6) + line('M143 112 139 134', c.wood, 5.500) + dot(138, 138, 4.500, c.trim)],
  orbe: (c) => ['', dot(152, 96, 25, c.glow, 0.16) + dot(152, 96, 17, c.glow, 0.28) + dot(152, 96, 10.500, c.glow) + dot(148.500, 92, 3.500, '#fff', 0.9) + line('M134 103A20 8 -20 0 0 171 90', '#fff', 1.6, 'stroke-opacity=".7"') + at(c.sigil, 40, 112, -14, 0.62) + at(c.sigil, 172, 60, 12, 0.5)],
  livre: (c) => ['', dot(150, 108, 26, c.glow, 0.15) + p('M126 104 150 112 174 101 173 124 150 134 128 125Z', c.wood) + p('M129 100 150 108 150 129 131 121ZM150 108 171 98 170 119 150 129Z', '#f5ead2') + line('M134 106 146 110M135 111 146 115M154 109 166 104M154 114 166 109', c.dark, 1.2) + at(c.sigil, 143, 92, -10, 0.55) + at(c.sigil, 158, 82, 12, 0.45)],
  dagues: (c) => ['', p('M150 128 176 160 171 163 140 136Z', c.metal) + p('M176 160 140 136 145 132Z', '#fff', 'fill-opacity=".45"') + line('M154 124 138 138', c.trim, 4.500), p('M50 134 30 170 34 172 60 142Z', c.metal) + p('M34 172 60 142 55 138Z', '#fff', 'fill-opacity=".45"') + line('M46 131 62 143', c.trim, 4.500)],
  arc: (c) => [line('M118 60 128 128', c.wood, 9) + p('M112 58 117 40 121 58ZM119 57 126 38 127 56Z', c.trim), line('M140 48C174 76 176 140 146 178', c.wood, 5.500) + line('M140 48C132 46 130 40 134 35M146 178C140 184 134 183 132 178', c.trim, 4) + line('M140 48 136 116 146 178', '#f5ead2', 1.2) + line('M112 116 176 112', '#e9dcc0', 2.2) + p('M188 111 174 105 176 118Z', c.metal)],
  baton: (c) => ['', line('M140 204C148 160 138 110 148 62', c.wood, 5.500) + line('M148 64C130 54 132 32 150 26M148 64C168 58 172 38 160 24', c.wood, 4.500) + dot(152, 42, 17, c.glow, 0.22) + dot(152, 42, 8, c.glow) + dot(149.500, 39.500, 2.600, '#fff', 0.9) + p('M134 48C126 46 124 40 126 36 132 38 135 42 134 48ZM168 46C176 44 178 38 175 34 170 37 168 41 168 46Z', c.leaf)],
  lanterne: (c) => ['', line('M142 124C142 96 150 84 164 90', c.wood, 4.500) + dot(165, 116, 30, c.glow, 0.16) + dot(165, 116, 20, c.glow, 0.2) + line('M164 90V98', c.trim, 2.500) + p('M155 98H175L178 132H152Z', c.metal) + p('M158 102H172L174 128H156Z', '#fff6d2') + at(c.sigil, 165, 126, 0, 0.72) + p('M152 98 165 91 178 98Z', c.trim)],
};

/* ---------- Titans : couronne d'élément, cœur ardent, ramure ou soleil mordu ---------- */
const CREST = (c) => [-64, -38, -13, 13, 38, 64].map((a) => { const r = a / 57.3; return at(c.sigil, 100 + 27 * Math.sin(r), 42 - 27 * Math.cos(r), a, 1.25 - Math.abs(a) / 160); }).join('');
const ANTLERS = (c) => both((s) => line(`M${100 + s * 14} 26C${100 + s * 30} 16 ${100 + s * 34} 0 ${100 + s * 28} -14M${100 + s * 29} 8C${100 + s * 42} 4 ${100 + s * 48}-6 ${100 + s * 48}-14M${100 + s * 24} 17C${100 + s * 38} 18 ${100 + s * 50} 14 ${100 + s * 56} 6`, c.horn, 5.500));
const SUN = (c) => `<mask id="s"><rect x="0" y="-40" width="200" height="160" fill="#fff"/><circle cx="142" cy="6" r="26"/><circle cx="116" cy="-10" r="15"/><circle cx="154" cy="36" r="13"/></mask><g mask="url(#s)">${dot(100, 34, 56, '#f7a24c', 0.22)}${dot(100, 34, 46, '#ffbd62')}${dot(100, 34, 37, '#ffdf96')}</g>`;
const CORE = (c, w) => dot(100, 100, 20, c.glow, 0.2) + dot(100, 100, 8.500, c.glow) + dot(100, 100, 4, '#fff', 0.85) + line(`M100 108 97 118 103 126M91 97 82 92 78 84M109 97 118 92 122 84M${100 - w} 94 ${92 - w} 106M${100 + w} 94 ${108 + w} 106`, c.glow, 2.200);

/* ---------- Tenues ---------- */
const TORSO = (w, h) => `M${100 - w} 82C${100 - w * 0.6} 73 ${100 + w * 0.6} 73 ${100 + w} 82L${100 + w - 5} 100 ${100 + h} 116 ${100 + h + 4} 130H${96 - h}L${100 - h} 116 ${105 - w} 100Z`;
const boots = (c, tall) => both((s) => p(`M${100 + s * 5} ${tall ? 158 : 176}L${100 + s * 22} ${tall ? 157 : 175} ${100 + s * 21} 198 ${100 + s * 26} 206H${100 + s * 6}Z`, c.boot) + line(`M${100 + s * 6} ${tall ? 160 : 178}L${100 + s * 21} ${tall ? 159 : 177}`, c.trim, 2.500));
const legs = (c) => p('M82 124H101L97 200H79Z', c.pants) + p('M99 124H118L121 200H103Z', c.pants) + p('M108 126H118L121 200H112Z', '#000', 'fill-opacity=".18"');
const belt = (c, h, y = 118) => p(`M${98 - h} ${y - 3}Q100 ${y + 5} ${102 + h} ${y - 3}L${103 + h} ${y + 5}Q100 ${y + 13} ${97 - h} ${y + 5}Z`, c.boot) + p(`M95 ${y + 1}H105V${y + 11}H95Z`, c.trim);
const collar = (c) => p('M86 76 100 92 114 76 108 72H92Z', c.under) + line('M86 76 100 92 114 76', c.trim, 2);

const DRESS = {
  portecime: (c, w, h, k) => [legs(c) + boots({ ...c, boot: c.metal }, true), p(`M${96 - h} 116H${104 + h}L${112 + h} 158 100 170 ${88 - h} 158Z`, c.cloth) + p(`M100 118H${104 + h}L${112 + h} 158 100 170Z`, '#000', 'fill-opacity=".18"') + p(`M${105 - w} 82Q100 98 ${95 + w} 82L${101 + h} 116Q100 126 ${99 - h} 116Z`, c.metal) + p(`M100 91Q${90 + w} 90 ${95 + w} 82L${101 + h} 116Q106 121 100 121Z`, '#000', 'fill-opacity=".18"') + line(`M${101 - h} 104Q100 114 ${99 + h} 104`, c.trim, 2.500) + belt(c, h), 2],
  ossuaire: (c, w, h, k) => [legs(c) + boots(c, true), p(`M${98 - h} 82H${102 + h}L108 172 100 182 92 172Z`, c.cloth) + p(`M100 82H${102 + h}L108 172 100 182Z`, '#000', 'fill-opacity=".18"') + line('M92 128V168M108 128V168', c.trim, 2) + collar(c) + belt(c, h) + dot(100, 104, 7, c.trim) + at(c.sigil, 100, 110, 0, 0.36), 2],
  ferrelune: (c, w, h, k) => [legs(c) + boots(c, true), p(`M${100 - w + 3} 82 ${100 + h} 118 ${103 + h} 130H${97 - h}Z`, c.under) + collar(c) + belt(c, h) + p(`M${96 - h} 122 ${90 - h} 172 ${102 - h} 160 104 126Z`, c.cloth) + line(`M${100 - w + 4} 84 ${100 + h} 116`, c.trim, 3), 1],
  rougeserment: (c, w, h, k) => [legs(c) + boots({ ...c, boot: c.metal }, true), p(`M${104 - w} 82Q100 92 ${96 + w} 82L${98 + h} 108Q100 118 ${102 - h} 108Z`, c.metal) + p(`M100 88Q${90 + w} 88 ${96 + w} 82L${98 + h} 108Q104 113 100 113Z`, '#000', 'fill-opacity=".2"') + at(c.sigil, 100, 106, 0, 0.55) + belt(c, h) + p(`M${96 - h} 124 ${88 - h} 160 97 152V126ZM${104 + h} 124 ${112 + h} 160 103 152V126Z`, c.cloth), 2],
  tissebraise: (c, w, h, k) => [p('M84 124H98L94 200H82Z', c.skin) + p('M80 176H96L95 206H76Z', c.boot) + p('M102 124H116L120 206H104Z', c.boot), p(`M${97 - h} 118H${103 + h}C122 146 134 182 138 202L112 206 101 142 92 172 66 200C74 172 80 142 ${97 - h} 118Z`, c.cloth) + p(`M${103 + h} 118C122 146 134 182 138 202L124 204C120 176 112 142 104 120Z`, '#000', 'fill-opacity=".2"') + line('M66 200 92 172 101 142 112 206', c.trim, 2.200) + collar(c) + belt(c, h), 0],
  scribevoile: (c, w, h, k) => [p('M86 190H98V206H82ZM102 190H114L118 206H102Z', c.boot), p(`M${96 - h} 100 ${104 + h} 100C120 134 126 172 130 200H70C74 172 80 134 ${96 - h} 100Z`, c.cloth) + p('M94 80H106L110 200H90Z', c.under) + p(`M106 82H${104 + h}C120 134 126 172 130 200H110Z`, '#000', 'fill-opacity=".18"') + line('M93 82 89 200M107 82 111 200', c.trim, 2.200) + line('M72 192H128', c.trim, 2.500) + belt(c, h), 0],
  passebrume: (c, w, h, k) => [legs(c) + boots(c, true), p(`M${104 - w} 84 ${96 + w} 84 ${100 + h} 118H${100 - h}Z`, c.under) + line(`M${104 - w} 88 ${99 + h} 116M${96 + w} 88 ${101 - h} 116`, c.boot, 3.500) + belt(c, h) + p('M82 78Q100 96 118 78L116 68H84Z', c.cloth) + p('M112 82 126 118 116 122 104 88Z', c.cloth) + p('M112 82 126 118 121 120 108 85Z', '#000', 'fill-opacity=".2"'), 0],
  corvarcher: (c, w, h, k) => [legs(c) + boots(c, true), p(`M${97 - h} 116H${103 + h}L${112 + h} 150 100 144 ${88 - h} 150Z`, c.cloth) + p(`M100 117H${103 + h}L${112 + h} 150 100 144Z`, '#000', 'fill-opacity=".18"') + collar(c) + line(`M${104 - w} 86 ${100 + h} 114`, c.boot, 4.500) + belt(c, h), 1],
  chanteracine: (c, w, h, k) => [p('M88 196H98L97 206H84ZM102 196H112L116 206H103Z', c.boot), p(`M${97 - h} 112H${103 + h}C120 140 138 172 142 196 128 208 114 198 100 206 86 198 72 208 58 196 62 172 80 140 ${97 - h} 112Z`, c.cloth) + p(`M100 116C104 146 106 176 100 206 114 198 128 208 142 196 138 172 120 140 ${103 + h} 112Z`, '#000', 'fill-opacity=".14"') + p('M94 116 78 196 100 204 96 150Z', c.under, 'fill-opacity=".9"') + line('M60 192C72 202 86 192 100 200 114 192 128 202 140 192', c.trim, 2.200) + collar(c) + line(`M${98 - h} 116Q100 122 ${102 + h} 116`, c.trim, 4), 0],
  lanternier: (c, w, h, k) => [legs(c) + boots(c, false), p(`M${97 - h} 114 100 122 ${103 + h} 114C118 140 124 160 126 180L106 172 100 130 94 172 74 180C76 160 82 140 ${97 - h} 114Z`, c.cloth) + p(`M${103 + h} 114C118 140 124 160 126 180L106 172 102 128Z`, '#000', 'fill-opacity=".18"') + p('M88 78 100 116 112 78 106 73H94Z', c.under) + line('M88 78 100 116 112 78', c.trim, 2.200) + belt(c, h) + dot(92, 100, 1.800, c.trim) + dot(108, 100, 1.800, c.trim), 0],
};

/* ---------- Coiffures : [derrière, devant] ---------- */
const CAP = 'M80 50C74 22 90 16 101 16 114 15 127 23 120 50 119 42 115 36 109 33 102 39 90 37 86 39 83 42 81 46 80 50Z';
const shine = (c) => line('M88 27Q99 20 111 25', '#fff', 2.600, 'stroke-opacity=".28"');
const MANE = {
  crane: (c) => ['', ''],
  court: (c) => [p('M80 44C78 60 84 62 86 60L114 60C117 62 122 58 120 42Z', c.hairD), p(CAP, c.hair) + shine(c)],
  meches: (c) => [p('M78 40C74 60 80 68 86 66L114 66C122 66 125 56 122 40Z', c.hairD), p('M79 54C72 24 88 14 101 15 116 14 128 26 121 54 119 46 116 40 112 36L114 48C107 44 103 38 101 33 97 41 90 45 84 46 81 48 80 50 79 54Z', c.hair) + shine(c)],
  pics: (c) => [p('M76 34 68 46 78 48 74 60 86 58H114L126 60 122 48 132 44 123 34Z', c.hairD), p('M80 52C78 44 78 38 80 34L70 30 82 25 78 12 92 18 99 5 106 17 120 9 117 23 131 25 121 33C122 40 121 46 120 52 118 44 114 39 110 36L105 43 100 35 93 43 90 36C85 40 82 45 80 52Z', c.hair)],
  carre: (c) => [p('M77 38C70 60 72 74 78 78L90 72H110L122 78C128 74 130 60 123 38Z', c.hairD), p('M77 74C72 50 72 17 101 15 129 17 128 50 123 74 118 66 118 52 116 40L84 40C82 52 82 66 77 74Z', c.hair) + shine(c)],
  long: (c) => [p('M78 34C66 62 64 104 72 130 82 122 86 126 92 120H108C114 126 118 122 128 130 136 104 134 62 122 34Z', c.hairD), p('M79 62C70 34 78 15 101 15 122 15 130 34 121 62 121 50 116 40 103 31 96 40 84 44 79 62Z', c.hair) + p('M79 54C70 72 72 92 78 104 82 90 80 72 84 58ZM121 54C130 72 128 92 122 104 118 90 120 72 116 58Z', c.hair) + shine(c)],
  vagues: (c) => [p('M78 32C58 52 74 66 62 86 54 104 68 112 62 130 78 134 84 122 92 122H108C116 122 122 134 138 130 132 112 146 104 138 86 126 66 142 52 122 32Z', c.hairD), p('M78 60C66 34 78 14 100 14 124 14 134 36 122 60 122 46 114 36 98 30 98 40 82 44 78 60Z', c.hair) + p('M79 52C66 66 80 78 70 96 82 92 88 76 84 58ZM121 52C134 66 120 78 130 96 118 92 112 76 116 58Z', c.hair) + shine(c)],
  queue: (c) => [p('M112 22C142 20 146 48 138 72 134 88 142 98 136 112 124 100 124 84 126 68 128 50 124 40 110 34Z', c.hair) + p('M124 40C132 52 130 70 130 92 124 84 126 68 124 40Z', c.hairD), p(CAP, c.hair) + dot(116, 25, 4.500, c.trim) + p('M81 44C77 56 79 64 82 68 85 60 84 50 86 42Z', c.hair) + shine(c)],
  tresses: (c) => [p('M79 38C74 56 78 66 84 66H116C122 66 126 56 121 38Z', c.hairD), p('M79 54C73 24 88 15 101 15 114 15 127 24 121 54 119 44 112 36 100 28 88 36 81 44 79 54Z', c.hair) + both((s) => [62, 73, 84, 95, 105].map((y, i) => `<ellipse cx="${100 + s * (21 - i * 0.6)}" cy="${y}" rx="${6 - i * 0.5}" ry="7" fill="${i % 2 ? c.hairD : c.hair}"/>`).join('') + p(`M${100 + s * 15} 109H${100 + s * 22}L${100 + s * 18} 120Z`, c.trim)) + shine(c)],
  couettes: (c) => [both((s) => p(`M${100 + s * 18} 30C${100 + s * 46} 22 ${100 + s * 48} 60 ${100 + s * 36} 92 ${100 + s * 34} 74 ${100 + s * 26} 60 ${100 + s * 18} 44Z`, c.hair) + dot(100 + s * 20, 35, 4.500, c.trim)) + p('M80 40C78 58 84 60 88 60H112C118 60 122 56 120 40Z', c.hairD), p(CAP, c.hair) + shine(c)],
  chignon: (c) => [dot(100, 12, 11, c.hairD) + dot(98, 10, 9.500, c.hair) + p('M80 40C78 58 84 60 88 60H112C118 60 122 56 120 40Z', c.hairD), p('M80 52C74 22 90 16 100 16 112 16 126 22 120 52 118 42 112 34 104 28 98 34 84 40 80 52Z', c.hair) + line('M92 19H108', c.trim, 3.500) + shine(c)],
  boucles: (c) => [[[78, 36, 10], [122, 36, 10], [75, 50, 9], [125, 50, 9], [80, 62, 7], [120, 62, 7]].map(([x, y, r]) => dot(x, y, r, c.hairD)).join(''), [[84, 32, 9], [90, 22, 10], [102, 18, 11], [113, 24, 10], [119, 34, 8], [95, 31, 7], [107, 31, 7], [80, 42, 6], [121, 43, 5.500]].map(([x, y, r]) => dot(x, y, r, c.hair)).join('') + shine(c)],
};

/* ---------- Signes particuliers : [derrière la tête, devant le visage, par-dessus tout] ---------- */
const MARKS = {
  barbe: (c) => ['', p('M83 50C84 74 94 82 100 84 106 82 116 74 117 50 113 56 108 56 100 54.500 92 56 87 56 83 50Z', c.hair) + p('M95.500 60Q100 57.500 104.500 60 100 63 95.500 60Z', '#6d3b36'), ''],
  lunettes: (c) => ['', `<g fill="#fff" fill-opacity=".22" stroke="${c.trim}" stroke-width="1.800"><circle cx="91.500" cy="49" r="7"/><circle cx="108.500" cy="49" r="7"/></g>` + line('M98.500 49H101.500', c.trim, 1.800), ''],
  balafre: (c) => ['', line('M105 39 113 58', '#fff', 1.700, 'stroke-opacity=".7"'), ''],
  bandeau: (c) => ['', '', p('M80 34Q100 27 120 34L120.500 40Q100 33 79.500 40Z', c.cloth) + dot(100, 33.500, 3, c.trim)],
  'bandeau-yeux': (c) => ['', p('M82 44Q100 39 118 44V55Q100 51 82 55Z', c.under) + line('M118 48 130 58M118 50 126 66', c.under, 3), ''],
  masque: (c) => ['', p('M83 53Q100 48 117 53C116 64 107 69 100 69.500 93 69 84 64 83 53Z', c.under) + line('M84 54Q100 49 116 54', c.trim, 1.500), ''],
  capuche: (c) => [p('M70 78C66 40 78 6 100 4 122 6 134 40 130 78 118 88 82 88 70 78Z', c.dark), '', p('M100 3C76 5 66 38 70 80 76 74 80 70 82 62 78 40 86 22 100 21 114 22 122 40 118 62 120 70 124 74 130 80 134 38 124 5 100 3Z', c.cloth) + line('M82 62C78 40 86 22 100 21 114 22 122 40 118 62', c.trim, 1.800)],
  couronne: (c) => ['', '', p('M82 30 79 13 90 21 100 7 110 21 121 13 118 30Q100 23 82 30Z', c.trim) + p('M100 7 110 21 121 13 118 30Q109 26 100 26Z', '#000', 'fill-opacity=".14"') + dot(100, 21, 2.800, c.glow)],
  cornes: (c) => [both((s) => p(`M${100 + s * 13} 24C${100 + s * 30} 22 ${100 + s * 34} 8 ${100 + s * 27} -5 ${100 + s * 46} 6 ${100 + s * 40} 34 ${100 + s * 19} 36Z`, c.horn)), '', ''],
  oreilles: (c) => [both((s) => p(`M${100 + s * 15} 44 ${100 + s * 37} 33 ${100 + s * 18} 56Z`, c.skin)), '', ''],
  branchies: (c) => [both((s) => p(`M${100 + s * 15} 42 ${100 + s * 36} 28 ${100 + s * 32} 42 ${100 + s * 38} 48 ${100 + s * 30} 53 ${100 + s * 32} 62 ${100 + s * 16} 58Z`, c.lite)), '', ''],
  fleurs: (c) => ['', '', [[84, 26], [93, 20], [116, 28]].map(([x, y], i) => [0, 72, 144, 216, 288].map((a) => dot(x + 3.600 * Math.cos(a / 57.3), y + 3.600 * Math.sin(a / 57.3), 2.800, i % 2 ? '#fff' : c.lite)).join('') + dot(x, y, 2, c.trim)).join('')],
  plumes: (c) => [p('M116 26C134 14 140-2 137-12 126-4 114 10 110 24ZM118 32C140 26 150 12 152 2 138 6 122 18 114 30Z', c.lite), '', ''],
  halo: (c) => [`<circle cx="100" cy="32" r="33" fill="none" stroke="${c.glow}" stroke-width="3.500"/><circle cx="100" cy="32" r="38" fill="${c.glow}" fill-opacity=".14"/>` + [-60, -30, 0, 30, 60].map((a) => `<path transform="rotate(${a} 100 32)" d="M98 -4 100 -14 102 -4Z" fill="${c.glow}"/>`).join(''), '', ''],
  chapeau: (c) => ['', '', p('M66 33C80 24 120 24 134 33 120 41 80 41 66 33Z', c.boot) + p('M81 31C80 8 90 6 100 9 110 6 120 8 119 31 108 35 92 35 81 31Z', c.boot) + p('M81 25Q100 31 119 25V31Q100 37 81 31Z', c.trim)],
  paille: (c) => ['', '', p('M58 35C78 22 122 22 142 35 122 45 78 45 58 35Z', '#d9b364') + p('M80 32C80 10 92 9 100 9 108 9 120 10 120 32 108 37 92 37 80 32Z', '#e8c67c') + p('M80 26Q100 33 120 26V32Q100 39 80 32Z', c.cloth)],
};

function face(sp, c, rng) {
  const f = sp.look.sex === 'f', lash = f ? 2.400 : 1.700, tilt = f ? 1.200 : 0;
  const eye = (s) => { const x = 100 + s * 8.300, y = 49; return p(`M${x - 5} ${y + 1}Q${x} ${y - 5.200} ${x + 5} ${y + 1} ${x} ${y + 5} ${x - 5} ${y + 1}Z`, '#fff') + `<ellipse cx="${x}" cy="${y}" rx="2.700" ry="3.400" fill="${c.iris}"/>` + dot(x, y + 0.4, 1.400, '#1a1522') + dot(x - 1, y - 1.500, 0.900, '#fff') + line(`M${x - 5} ${y + 1 - (s < 0 ? tilt : 0)}Q${x} ${y - 5.600} ${x + 5} ${y + 1 - (s > 0 ? tilt : 0)}`, '#2a1f2b', lash) + line(`M${x - 4.500} ${y - 8 - (s < 0 ? 0.6 : -0.8)}L${x + 4.500} ${y - 8 - (s > 0 ? 0.6 : -0.8)}`, c.brow, f ? 1.500 : 2.200); };
  const mouth = pick(['M96.500 60.500Q100 62.500 103.500 60.500', 'M97 60.500Q101 62.800 104.500 59.600', 'M97 61H103'], rng);
  return both(eye) + line('M100 53 99 55.500 100.500 56', c.skinD, 1.300) + line(mouth, f ? '#a4484c' : '#7e4640', f ? 1.900 : 1.600) + (f ? dot(88, 56, 3.200, '#e8707a', 0.22) + dot(112, 56, 3.200, '#e8707a', 0.22) : '');
}
const SKULL = 'M83 44C83 24 117 24 117 44 118 57 108 67 100 68 92 67 82 57 83 44Z';

const HEAVY = ['portecime', 'ossuaire', 'rougeserment'], wide = (sp) => (sp.look.sex === 'f' ? 23 : 28) + (HEAVY.includes(sp.cls) ? 4 : 0) + (sp.boss ? 6 : 0);
/** Épaule du bras armé, en fraction de l'image. */
export const pivot = (sp) => (sp.boss ? [(12 + 0.54 * (96 + wide(sp))) / 132, (15.2 + 0.53 * 86) / 132] : [(9 + 0.57 * (96 + wide(sp))) / 132, (6.7 + 0.57 * 86) / 132]);
export function figureSvg(sp, shiny = false, part = '') {
  const rng = seeded(sp.id * 97 + 13), el = sp.types[0], k = ['commun', 'rare', 'epique', 'legendaire', 'mythique'].indexOf(sp.rarity), boss = !!sp.boss, lost = boss || !!sp.lost, look = sp.look, f = look.sex === 'f';
  const m = hsl(TYPES[el].color); if (lost) { m[1] *= 0.32; m[2] *= boss ? 0.5 : 0.62; if (boss) m[1] *= 1.7; } else { m[1] *= 0.86; m[2] = m[2] * 0.82 + rng() * 9 - 2; }
  const dh = lost ? 0 : (rng() - 0.5) * 24, swap = !lost && !shiny && rng() < 0.4;
  const neutral = shiny ? '#f4e6c4' : lost ? '#2b2c3a' : pick(['#e9dfca', '#2f2a3a', '#5a4237', '#46506a', '#d8cbb4', '#33404a'], rng);
  const main = shiny ? '#f6ecd4' : col(m, 0, dh);
  const c = {
    cloth: swap && k < 3 ? neutral : main, under: swap && k < 3 ? main : neutral, dark: shiny ? '#a8812f' : col(m, -20, dh), lite: shiny ? '#fff3c4' : col(m, 24, dh), glow: lost ? col(hsl(TYPES[el].color), 6) : shiny ? '#ffe27a' : col(hsl(TYPES[el].color), 14),
    metal: shiny ? '#e9c25c' : lost ? '#6d7480' : k >= 3 ? '#e3e2ea' : '#aeb8c4', trim: lost ? '#565b68' : shiny || k >= 2 ? '#e2b65a' : k === 1 ? '#c4ccd6' : '#a9835a', boot: lost ? '#25222e' : pick(['#4a3327', '#2e2833', '#5d4632'], rng), pants: lost ? '#2f3140' : pick(['#3a3444', '#4b4038', '#2e3a48', '#6a5a4c'], rng), wood: lost ? '#3f3942' : '#6b4a35', horn: '#d9cdb4', leaf: '#7fae62',
    skin: lost ? '#22232f' : SKIN[look.skin], hair: HAIR[look.tint] || HAIR.brun,
  };
  c.skinD = col(hsl(c.skin), -16); c.hairD = col(hsl(c.hair), -13); c.brow = look.tint === 'blanc' || look.tint === 'argent' ? '#8b8794' : c.hairD; c.iris = col(hsl(TYPES[el].color), -8, 0, 10); c.sigil = SIGIL[el](c);
  const heavy = HEAVY.includes(sp.cls), w = wide(sp), h = f ? 13 : 17;
  const [low, front, plate] = DRESS[sp.cls](c, w, h, k), [armB, armF, armL = ''] = ARMS[GEAR_OF[sp.cls]](c), [hairB, hairF] = lost ? ['', ''] : MANE[look.hair](c);
  const marks = look.marks.map((x) => MARKS[x](c)), layer = (i) => marks.map((x) => x[i]).join('');
  const hidden = look.marks.includes('capuche');
  const caped = heavy || k >= 3 || (sp.cls === 'lanternier' && k), long = k >= 3 ? 14 : 0;
  const cape = caped ? p(`M${104 - w} 80C${74 - w - long} 120 ${76 - w - long} 170 ${72 - w - long * 1.4} 200 ${84 - w} 192 ${92 - w} 206 100 198 ${108 + w} 206 ${116 + w} 192 ${128 + w + long * 1.4} 200 ${124 + w + long} 170 ${126 + w + long} 120 ${96 + w} 80Z`, c.dark) + p(`M${104 - w} 80C${84 - w} 120 ${88 - w} 160 ${84 - w} 192L100 198V80Z`, '#fff', 'fill-opacity=".07"') : '';
  const sleeve = heavy ? c.under : sp.cls === 'ferrelune' || sp.cls === 'passebrume' ? c.skin : c.cloth, bracer = heavy ? c.metal : c.boot;
  const L = `M${104 - w} 86C${92 - w} 100 ${82 - w} 114 60 128`, R = `M${96 + w} 86C${112 + w} 100 ${116 + w} 114 142 122`;
  const hand = heavy ? bracer : c.skin, armR = line(R, sleeve, 13) + line(R, '#000', 13, 'stroke-opacity=".12"') + line(`M${(113 + w)} 114 141 121`, bracer, 12) + dot(143, 124, 6.500, hand) + armF;
  const arms = line(L, sleeve, 13) + line('M70 116 61 127', bracer, 12) + (plate ? '' : p('M62 114 74 123 70 128 58 119Z', c.trim)) + dot(58, 132, 6.500, hand) + armL;
  const pad = (s) => p(`M${100 + s * (w - 14)} 76C${100 + s * (w + 2)} 66 ${100 + s * (w + 15)} 76 ${100 + s * (w + 13)} 95L${100 + s * (w - 6)} 91Z`, c.metal) + line(`M${100 + s * (w + 12)} 93L${100 + s * (w - 5)} 89`, c.trim, 2.500) + (k >= 3 ? at(c.sigil, 100 + s * (w + 5), 74, s * 28, 0.75) : '');
  const pads = boss || plate === 2 || k >= 3 ? pad(-1) + pad(1) : plate === 1 ? pad(-1) : '';
  const eyes = lost ? both((s) => `<ellipse cx="${100 + s * 7.500}" cy="49" rx="4" ry="2" fill="${c.glow}" transform="rotate(${s * -14} ${100 + s * 7.500} 49)"/>`) + dot(100, 49, 15, c.glow, 0.12) + (boss ? p('M91 57 95 60 97.500 57 100 61 102.500 57 105 60 109 57 105 65H95Z', c.glow) : '') : face(sp, c, rng);
  const aura = k < 3 ? '' : `<radialGradient id="a"><stop stop-color="${c.glow}" stop-opacity=".55"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient><ellipse cx="100" cy="112" rx="98" ry="108" fill="url(#a)"/>` + (k > 3 ? [[14, 70, -20, 0.9], [186, 150, 24, 0.8], [22, 150, -12, 0.6], [180, 26, 16, 0.6]].map(([x, y, r, s]) => at(c.sigil, x, y, r, s)).join('') : '');
  const gleam = shiny ? [[24, 30, 1.6], [178, 44, 1.200], [170, 186, 1.400], [28, 176, 1]].map(([x, y, s]) => p('M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z', '#fff6c8', `transform="translate(${x} ${y}) scale(${s})"`)).join('') : '';
  const torso = p(TORSO(w, h), heavy ? c.under : c.cloth) + p(`M100 76C${100 + w * 0.6} 75 ${100 + w} 78 ${100 + w} 82L${95 + w} 100 ${100 + h} 116 ${104 + h} 130H104Z`, '#000', 'fill-opacity=".13"');
  const head = p('M92 60H108V78Q100 86 92 78Z', c.skinD) + p(SKULL, c.skin) + (lost ? '' : p('M104 27C113 28 117 34 117 44 118 57 108 67 100 68 110 60 112 44 104 27Z', c.skinD, 'fill-opacity=".28"'));
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -14 132 132">`, frame = `<g transform="${boss ? 'translate(6 1.200) scale(.54 .53)' : 'translate(3 -7.300) scale(.57)'}">`;
  if (part === 'bras') return `${open}${frame}${armR}</g></svg>`;
  return `${open}<ellipse cx="60" cy="110" rx="${boss ? 42 : 34}" ry="5" fill="#000" fill-opacity=".25"/>${frame}${aura}${cape}${armB}${boss ? (sp.sun ? SUN(c) : sp.antlers ? ANTLERS(c) : CREST(c)) : ''}${layer(0)}${hairB}${low}${torso}${front}${boss ? CORE(c, w) : ''}${pads}${head}${eyes}${layer(1)}${hidden ? '' : hairF}${hidden && look.hair !== 'crane' && !lost ? p('M83 46C82 32 90 24 100 24 110 24 118 32 117 46 112 38 104 36 99 31 94 38 86 38 83 46Z', c.hair) : ''}${layer(2)}${arms}${part ? '' : armR}${gleam}</g></svg>`;
}
const GEAR_OF = { portecime: 'pavois', ossuaire: 'masse', ferrelune: 'croissant', rougeserment: 'espadon', tissebraise: 'orbe', scribevoile: 'livre', passebrume: 'dagues', corvarcher: 'arc', chanteracine: 'baton', lanternier: 'lanterne' };
