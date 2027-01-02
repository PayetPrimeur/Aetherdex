// Donne à tools/atlas.py ce qu'il lui faut de la vraie carte : sol, eau, zones et arbres. Sortie : le dossier passé en argument.
import { inCity, CITY } from '../js/data/city.js';
import fs from 'node:fs'; import { land, GRID, NX, NY } from '../js/systems/terrain.js'; import { zoneAt } from '../js/systems/world.js'; import * as W from '../js/data/world-config.js';
const out = process.argv[2], l = land(), zone = new Int8Array(NX * NY); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) zone[j * NX + i] = zoneAt(i * GRID, j * GRID);
fs.writeFileSync(`${out}/field.bin`, Buffer.from(Float32Array.from(l.field).buffer)); fs.writeFileSync(`${out}/wet.bin`, Buffer.from(Float32Array.from(l.wet).buffer)); fs.writeFileSync(`${out}/zone.bin`, Buffer.from(zone.buffer));
fs.writeFileSync(`${out}/carte.json`, JSON.stringify({ GRID, NX, NY, W: W.WIDTH, H: W.HEIGHT, camp: W.CAMP, zones: W.ZONES.map((z) => z.at), trails: l.trails.filter((t) => !t.spur).map((t) => ({ main: !!t.main, pts: t.pts.map((p) => [Math.round(p.x), Math.round(p.y)]) })), props: l.props.filter((p) => !inCity(p.x, p.y, 1.1)).map((p) => [p.kind, Math.round(p.x), Math.round(p.y)]) }));
