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
export const sfx = {
  hit(crit) {
    const now = performance.now(); if (now - last < 40) return; last = now;
    note(crit ? 420 : 210 + Math.random() * 40, 0.07, { type: 'square', to: crit ? 180 : 90, vol: crit ? 0.5 : 0.28 });
  },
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
