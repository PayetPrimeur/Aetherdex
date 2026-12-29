// Seul fichier qui connaît la plateforme : site web, web app installée ou future app iOS (Capacitor).
// Le jeu appelle ces fonctions ; sur le web elles font le nécessaire ou rien du tout.
const cap = () => globalThis.Capacitor;
export const isNative = () => !!cap()?.isNativePlatform?.();
const plugin = (name) => (isNative() ? cap().Plugins?.[name] : null);

export const isFramed = () => { try { return globalThis.self !== globalThis.top; } catch { return true; } };
export const isInstalled = () => isNative() || globalThis.matchMedia?.('(display-mode: standalone)').matches || globalThis.navigator?.standalone === true;
export const isIos = () => /iPhone|iPad|iPod/.test(globalThis.navigator?.userAgent || '');

/* ---------- Vibrations ---------- */
export function haptic(kind = 'light') {
  const h = plugin('Haptics');
  if (h) { h.impact({ style: { light: 'LIGHT', medium: 'MEDIUM', heavy: 'HEAVY' }[kind] }).catch(() => {}); return; }
  try { globalThis.navigator?.vibrate?.({ light: 8, medium: 18, heavy: 35 }[kind]); } catch { /* non pris en charge */ }
}

/* ---------- Copie native de la sauvegarde ----------
   iOS peut purger le stockage web d'une app : on garde un double dans les préférences natives. */
const KEY = 'aetherdex.save';
export function mirror(json) { plugin('Preferences')?.set({ key: KEY, value: json }).catch(() => {}); }
export async function restore() {
  try { return (await plugin('Preferences')?.get({ key: KEY }))?.value || ''; } catch { return ''; }
}

/* ---------- Installation de la web app ---------- */
let promptEvent = null;
export function initPwa(onReady, onFresh) {
  globalThis.addEventListener?.('beforeinstallprompt', (e) => { e.preventDefault(); promptEvent = e; onReady?.(); });
  // Pas de service worker dans l'app native (fichiers déjà embarqués) ni dans un cadre d'aperçu.
  if (!isNative() && !isFramed() && 'serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller; let told = false;
    // Une nouvelle version vient de prendre la place de l'ancienne : la page doit repartir avec elle, sinon les deux se mélangent
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !told) { told = true; onFresh?.(); } });
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((r) => { document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch((err) => console.warn('[pwa]', err));
  }
}
export const canPrompt = () => !!promptEvent;
export async function install() {
  if (!promptEvent) return false;
  promptEvent.prompt();
  const { outcome } = await promptEvent.userChoice;
  promptEvent = null;
  return outcome === 'accepted';
}
