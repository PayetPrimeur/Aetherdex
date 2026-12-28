// Synchronisation Firestore : un seul document par joueur, jamais d'écriture par clic.
//   users/{uid}/saves/main = { json, savedAt, device, updatedAt }
import { firebaseConfig, SDK, SYNC } from './firebase-config.js';
import { S, exportSave, importSave } from '../core/state.js';
import { on, emit } from '../core/events.js';
import { dayKey } from '../data/events-config.js';

const st = { configured: !!firebaseConfig.apiKey, user: null, last: 0, error: '', conflict: false };
let fb = null, uid = null, timer = 0, remote = null, busy = false;
export const status = () => st;
const tell = (error = '') => { st.error = error; emit('cloud'); };

/* Petites données locales : appareil, dernière version en ligne connue, compteur d'écritures */
const local = {
  get: (k) => { try { return localStorage.getItem('aetherdex.cloud.' + k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem('aetherdex.cloud.' + k, v); } catch { /* sans gravité */ } },
};
const device = () => { let d = local.get('device'); if (!d) { d = Math.random().toString(36).slice(2, 12); local.set('device', d); } return d; };
function budget(spend = false) {
  const day = dayKey(), [d, n] = (local.get('writes') || '').split(':');
  const used = d === day ? Number(n) || 0 : 0;
  if (spend) local.set('writes', `${day}:${used + 1}`);
  return SYNC.dailyWrites - used;
}

/** Charge le SDK à la demande, puis reprend la session si elle existe. */
export async function initCloud() {
  if (!st.configured) return;
  try {
    const [app, auth, store] = await Promise.all(['app', 'auth', 'firestore'].map((m) => import(`${SDK}/firebase-${m}.js`)));
    const a = app.initializeApp(firebaseConfig);
    fb = { auth, store, a: auth.getAuth(a), db: store.getFirestore(a) };
    auth.onAuthStateChanged(fb.a, async (user) => {
      uid = user?.uid || null;
      st.user = user ? user.displayName || user.email || 'compte Google' : null;
      st.conflict = false;
      tell();
      if (uid) await firstSync();
    });
    on('key', schedule);
    document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); });
  } catch (err) { console.warn('[cloud]', err); tell('Service en ligne injoignable. La partie reste enregistrée ici.'); }
}

export async function login() {
  if (!fb) return tell('Connexion au service en cours, réessaie dans un instant.');
  try { await fb.auth.signInWithPopup(fb.a, new fb.auth.GoogleAuthProvider()); }
  catch (err) { tell(err.code === 'auth/popup-blocked' ? 'Fenêtre bloquée : autorise les pop-ups pour ce site.' : 'Connexion annulée ou refusée.'); }
}
export async function logout() { if (fb) await fb.auth.signOut(fb.a); }

const ref = () => fb.store.doc(fb.db, 'users', uid, 'saves', 'main');

/** À la connexion : on ne remplace jamais une partie sans demander. */
async function firstSync() {
  try {
    const snap = await fb.store.getDoc(ref());
    if (!snap.exists()) return sync(true);
    remote = snap.data();
    const known = Number(local.get('synced')) || 0;
    if (remote.savedAt === known) return;                       // rien de neuf en ligne
    st.conflict = true;
    tell();
    emit('toast', { text: 'Une autre partie existe en ligne : ouvre les réglages pour choisir.', rarity: 'legendaire' });
  } catch (err) { console.warn('[cloud]', err); tell('Lecture en ligne impossible.'); }
}
export async function resolve(which) {
  if (which === 'cloud' && remote) {
    try { importSave(remote.json); local.set('synced', remote.savedAt); location.reload(); }
    catch (err) { tell(err.message); }
    return;
  }
  st.conflict = false;
  await sync(true, true);
}

function schedule() {
  if (!uid || st.conflict) return;
  clearTimeout(timer);
  timer = setTimeout(() => sync(), Math.max(SYNC.debounceMs, st.last + SYNC.minIntervalMs - Date.now()));
}

/** À appeler après un effacement ou un import : la partie en ligne ne sera pas écrasée sans question. */
export const forget = () => local.set('synced', 0);

/** force = demandé par le joueur : ignore le délai minimal, pas le plafond quotidien.
 *  overwrite = le joueur a choisi de remplacer la partie en ligne. */
export async function sync(force = false, overwrite = false) {
  if (!fb || !uid || st.conflict || busy) return;
  if (!force && Date.now() - st.last < SYNC.minIntervalMs) return;
  if (budget() <= 0) return tell('Plafond de synchros du jour atteint. La partie reste enregistrée ici.');
  busy = true;
  clearTimeout(timer);
  try {
    const json = exportSave();
    // Transaction : si un autre appareil a écrit entre-temps, on s'arrête et on demande.
    const clash = await fb.store.runTransaction(fb.db, async (tx) => {
      const snap = await tx.get(ref());
      const known = Number(local.get('synced')) || 0;
      if (snap.exists() && !overwrite && snap.data().savedAt !== known) return snap.data();
      tx.set(ref(), { json, savedAt: S.savedAt, device: device(), updatedAt: fb.store.serverTimestamp() });
      return null;
    });
    if (clash) { remote = clash; st.conflict = true; tell(); return; }
    budget(true);
    local.set('synced', JSON.parse(json).savedAt);
    st.last = Date.now();
    tell();
  } catch (err) { console.warn('[cloud]', err); tell('Synchro impossible pour l\'instant. La partie reste enregistrée ici.'); }
  finally { busy = false; }
}
