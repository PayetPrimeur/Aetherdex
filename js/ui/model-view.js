// Voir un personnage en 3D : on le tourne du doigt, on choisit son mouvement.
import { action, elIco, esc, openDialog } from './dom.js';
import { byId } from '../data/characters.js';
import { fondOf } from './sprites.js';
import { MODELS } from './folk.js';

export const hasModel = (id) => !!MODELS[id];
let id = 0, stage = null;
const MOVES = [['idle', 'Repos'], ['walk', 'Marche'], ['run', 'Course'], ['Sword_Regular_A', 'Coup'], ['Sword_Heavy_Combo', 'Enchaîné'], ['Spell_Simple_Shoot', 'Sort']];
const page = () => { const sp = byId(id); return `<div class="scene model3d" data-rar="${sp.rarity}"><canvas></canvas><div class="foot"><h1>${esc(sp.name)}</h1><p>${elIco(sp.types[0])}<small>Fais-la tourner du doigt</small></p><div class="moves">${MOVES.map(([k, t]) => `<button class="btn" data-act="modelMove" data-k="${k}">${t}</button>`).join('')}</div></div></div>`; };
action('model3d', async (d) => { id = Number(d.id); openDialog(page); await build(); });
action('modelMove', ({ k }) => { if (!stage) return; if (k === 'idle' || k === 'walk' || k === 'run') stage.want = { idle: 0, walk: 0.42, run: 1 }[k]; else { stage.want = 0; stage.who.act(k); } });
async function build() {
  const box = document.querySelector('#dialog .model3d'), canvas = box.querySelector('canvas'); let T, P, W, M; try { await (await import('../ui3d/load.js')).load(); [T, P, W, M] = await Promise.all([import('../vendor/three.module.min.js'), import('../ui3d/people.js'), import('../ui3d/painter.js'), import('../ui3d/models.js')]); } catch { return; }
  if (!canvas.isConnected) return;
  const r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.outputColorSpace = T.LinearSRGBColorSpace; r.shadowMap.enabled = false;
  const s = new T.Scene(), f = fondOf(byId(id)), cam = new T.PerspectiveCamera(26, 1, 0.3, 160), who = P.alive(MODELS[id]); who.root.traverse((q) => { if (q.name === 'lame') q.visible = true; }); s.add(who.root); s.background = new T.Color('#2b3138');
  if (f) new T.TextureLoader().load(f, (t) => { t.colorSpace = T.SRGBColorSpace; s.background = t; fit(t); });
  const sky = new T.HemisphereLight('#dfe6ef', '#6a6470', 1.8), sun = new T.DirectionalLight('#ffe6c4', 2.6), rim = new T.DirectionalLight('#bcd0ff', 1.3); sun.position.set(-4, 7, 6); rim.position.set(5, 4, -6); for (const l of [sky, sun, rim]) { l.layers.enable(1); s.add(l); }
  const paint = W.makePainter(r, () => [[who.root.position, 2.9]]); let w = 0, h = 0, yaw = 0.35, spin = 0, zoom = 1, drag = null, last = performance.now();
  const fit = (t) => { const a = w / h, b = 2 / 3; if (a < b) { t.repeat.set(a / b, 1); t.offset.set((1 - a / b) / 2, 0); } else { t.repeat.set(1, b / a); t.offset.set(0, (1 - b / a) * 0.35); } t.matrixAutoUpdate = true; };
  stage = { who, want: 0 }; const me = stage;
  canvas.onpointerdown = (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); }; canvas.onpointermove = (e) => { if (drag == null) return; spin = (e.clientX - drag) * 0.011; yaw += spin; drag = e.clientX; }; canvas.onpointerup = canvas.onpointercancel = () => { drag = null; }; canvas.onwheel = (e) => { zoom = Math.min(1.3, Math.max(0.42, zoom * (1 + e.deltaY * 0.001))); e.preventDefault(); };
  (function loop() {
    if (!canvas.isConnected) { who.dispose(); r.dispose(); r.forceContextLoss?.(); if (stage === me) stage = null; return; }
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; const cw = canvas.clientWidth, ch = canvas.clientHeight; if (cw && (cw !== w || ch !== h)) { w = cw; h = ch; const q = Math.min(2, devicePixelRatio || 1); r.setPixelRatio(q); r.setSize(w, h, false); paint.size(w * q, h * q, 1); cam.aspect = w / h; if (s.background.isTexture) fit(s.background); }
    if (w) { if (drag == null) { yaw += spin; spin *= 0.93; } who.root.rotation.y = yaw; who.move(dt, me.want); who.hold(dt); P.uCape.value.set(me.want * 0.5, 0, now / 1000 * 3); M.uTime.value += dt; const d = Math.max(6.6, 4.1 / Math.min(1, w / h) * 1.05) * zoom; cam.position.set(0, 1.35 + 0.25 * zoom, d); cam.lookAt(0, zoom < 0.75 ? 1.45 : 0.82, 0); cam.setViewOffset(w, h, 0, 0, w, h); cam.updateProjectionMatrix(); paint.draw(s, cam); }
    requestAnimationFrame(loop);
  })();
}
