// Sons synthétisés (Web Audio) : aucun fichier à charger.
import { S } from './state.js';

let ctx = null, master = null, last = 0;

function ready() {
  if (!S.settings.sound) return null;
  try {
    if (!ctx) {
      ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.16; master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx.state === 'running' ? ctx : null;
  } catch { return null; }
}
function note(freq, len, { type = 'triangle', to = freq, vol = 1, at = 0 } = {}) {
  const c = ready(); if (!c) return;
  const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.02);
}
/** Souffle filtré : feuillages, éclaboussures. */
let hiss = null;
function breath(freq, len, vol, to = freq) {
  const c = ready(); if (!c) return;
  if (!hiss) { hiss = c.createBuffer(1, c.sampleRate * 0.6, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
  s.buffer = hiss; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.25); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.2); s.stop(t + len);
}
let quiet = 0;
export const sfx = {
  rustle(power = 0.5) { const now = performance.now(); if (now - quiet < 130) return; quiet = now; breath(2600 + Math.random() * 1400, 0.16 + power * 0.22, 0.16 + power * 0.3, 1400); },
  chime(i, power = 1) { note([784, 880, 988, 1175, 1319, 1568][i % 6], 0.7, { type: 'sine', vol: 0.12 + power * 0.22 }); },
  plop() { note(520, 0.12, { type: 'sine', to: 190, vol: 0.22 }); },
  hop(i) { note(330 * 1.122 ** (i % 8), 0.13, { type: 'sine', to: 420 * 1.122 ** (i % 8), vol: 0.26 }); breath(1500, 0.14, 0.18, 700); },
  wood() { note(150 + Math.random() * 40, 0.05, { to: 90, vol: 0.2 }); },
  tap() { note(640, 0.05, { type: 'sine', to: 820, vol: 0.2 }); },
  /** Le livre qui s'ouvre : la couverture, puis les pages. */
  page() { note(120, 0.09, { type: 'sine', to: 70, vol: 0.2 }); breath(1800, 0.3, 0.2, 4200); setTimeout(() => breath(2600, 0.22, 0.14, 1500), 210); },
  open() { breath(700, 0.28, 0.2, 2200); note(392, 0.16, { type: 'sine', vol: 0.16 }); note(587, 0.24, { type: 'sine', vol: 0.16, at: 0.06 }); },
  hit(crit) {
    const now = performance.now(); if (now - last < 40) return; last = now;
    note(crit ? 420 : 210 + Math.random() * 40, 0.07, { type: 'square', to: crit ? 180 : 90, vol: crit ? 0.5 : 0.28 });
  },
  /** Coup porté : un choc grave, plus une couleur propre à l'élément. */
  blow(el, power = 0.5) {
    const now = performance.now(); if (now - last < 45) return; last = now;
    note(150 + Math.random() * 30, 0.1 + power * 0.08, { type: 'square', to: 45, vol: 0.3 + power * 0.3 });
    const [f, to, type] = { feu: [500, 120, 'sawtooth'], eau: [900, 300, 'sine'], terre: [90, 40, 'square'], air: [1200, 600, 'sine'], ombre: [240, 70, 'sawtooth'], lumiere: [1100, 1500, 'triangle'] }[el] || [300, 100, 'square'];
    note(f, 0.14 + power * 0.12, { type, to, vol: 0.16 + power * 0.14 });
  },
  boom(power = 0.8) { note(120, 0.35 + power * 0.3, { type: 'square', to: 28, vol: 0.4 + power * 0.3 }); note(70, 0.5, { type: 'sawtooth', to: 24, vol: 0.3 * power }); },
  kill() { note(300, 0.13, { to: 620, vol: 0.35 }); },
  skill() { note(180, 0.3, { type: 'sawtooth', to: 720, vol: 0.4 }); },
  push() { note(95, 0.2, { type: 'sawtooth', to: 60, vol: 0.3 }); },
  tone(i) { note([392, 494, 587, 740][i % 4], 0.45, { vol: 0.55 }); },
  ok() { note(520, 0.09, { vol: 0.5 }); note(780, 0.14, { vol: 0.5, at: 0.07 }); },
  no() { note(200, 0.16, { type: 'square', to: 130, vol: 0.3 }); },
  /** rank : 0 (commun) → 4 (mythique) */
  reveal(rank) { const scale = [392, 494, 587, 784, 988]; for (let i = 0; i <= rank; i++) note(scale[i], 0.35, { vol: 0.55, at: i * 0.075 }); },
  charge() { note(110, 1, { type: 'sawtooth', to: 660, vol: 0.22 }); },
};
