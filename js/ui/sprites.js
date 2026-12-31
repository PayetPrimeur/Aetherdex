// Images fournies, portraits et décors de l'arène. Le dessin des personnages est dans figures.js.
import { ART } from '../data/art-list.js';
import { seeded } from '../core/rng.js';
import { figureSvg } from './figures.js';

/** Image fournie : art/personnages/<nom>, art/ennemis/<métier>, art/boss/<nom>, art/heros/<classe>, art/pnj/<nom>. « -dore » pour la tenue dorée. */
export const artOf = (sp, shiny = false) => (shiny && ART[`${sp.art}-dore`]) || ART[sp.art] || null;
/** Fond peint de l'élément, visage recadré : présents seulement quand les images existent. */
export const fondOf = (sp) => ART[`fonds/${sp.types[0]}`] || null;
/** Portrait peint complet, avec son propre décor. */
export const portraitOf = (sp) => ART[`portraits/${sp.key}`] || null;
export const ultOf = (sp) => ART[`ultimes/${sp.key}`] || ART[sp.art] || null;
export const sceneOf = (n) => ART[`intro/scene-${n}`] || null;
/** Portrait photographié depuis le modèle 3D (tools/rendus.py), pour qui n'a pas encore d'illustration. */
const shotOf = (sp) => (sp.id === 900 ? ART['rendus/pnj-heros'] : sp.boss ? ART[sp.sun ? 'rendus/titan-soleil' : `rendus/titan-${sp.types?.[0]}`] : sp.lost ? ART[`rendus/egare-${sp.types[0]}`] : ART[`rendus/${sp.key}`]) || null;
export const faceOf = (sp) => ART[`${sp.art}-buste`] || (sp.lost ? ART[`rendus/egare-${sp.types[0]}-buste`] : ART[`rendus/${sp.key}-buste`]) || null;
const cache = new Map();
/** URL utilisable dans <img src>. */
export function spriteUrl(sp, shiny = false) {
  const own = artOf(sp, shiny) || shotOf(sp); if (own) return own;
  const key = sp.key + (shiny ? '*' : '');
  if (!cache.has(key)) cache.set(key, 'data:image/svg+xml,' + encodeURIComponent(figureSvg(sp, shiny)));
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
