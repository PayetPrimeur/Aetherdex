// Connexion quotidienne et boutique du jour.
import { S, changed } from '../core/state.js';
import { emit } from '../core/events.js';
import { dayKey } from '../data/events-config.js';
import { LOGIN, OFFERS, costOf } from '../data/daily-config.js';
import { canPay, grant, pay } from './progression.js';

/** Cadeau du jour : { i (0 à 6), ready, reward }. i = le prochain à prendre, ou celui pris aujourd'hui. */
export function login(now = Date.now()) {
  const ready = S.login.day !== dayKey(now), i = (ready ? S.login.n : Math.max(0, S.login.n - 1)) % LOGIN.length;
  return { i, ready, reward: LOGIN[i] };
}
export function claimLogin(now = Date.now()) {
  const l = login(now); if (!l.ready) return null;
  S.login = { day: dayKey(now), n: S.login.n + 1 }; grant(l.reward); changed('daily'); emit('key');
  return l.reward;
}
/** Remet l'étal à neuf quand le jour change. */
export function rollShop(now = Date.now()) { const d = dayKey(now); if (S.shop.day !== d) { S.shop = { day: d, n: {} }; changed('daily'); } }
export const leftOf = (o) => o.max - (S.shop.n[o.id] || 0);
export const priceOf = (o) => costOf(o, S.campaign.best);
export const gift = () => S.shop.day !== dayKey() || leftOf(OFFERS[0]) > 0;
export function buy(id) {
  rollShop(); const o = OFFERS.find((k) => k.id === id); if (!o || leftOf(o) <= 0) return null;
  const c = priceOf(o); if (c && (!canPay(c) || !pay(c))) return null;
  S.shop.n[id] = (S.shop.n[id] || 0) + 1; grant(o.give); changed('daily'); emit('key');
  return o.give;
}
