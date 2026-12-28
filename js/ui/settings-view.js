// Réglages, export/import et synchronisation cloud (dans une fenêtre).
import { S, markDirty, exportSave, importSave, resetSave } from '../core/state.js';
import { all } from '../data/characters.js';
import * as Cloud from '../firebase/cloud-save.js';
import { on } from '../core/events.js';
import { $, action, ask, closeDialog, openDialog, refreshDialog, esc, more } from './dom.js';
import { health } from './world-view.js';
import { faults } from '../core/loop.js';
import { HEROES } from '../data/hero-config.js';
import { openIntro } from './intro-view.js';
import * as Pf from '../platform/platform.js';
import { toast } from './toasts.js';

const framed = Pf.isFramed();       // un cadre (aperçu) bloque les téléchargements
const opt = (k, label) => `<label class="check"><input type="checkbox" data-change="setting" data-k="${k}" ${S.settings[k] ? 'checked' : ''}> ${label}</label>`;
let open = false;

function cloudBlock() {
  const c = Cloud.status();
  if (!c.configured) return '<p class="small">Non configurée. Renseigne <b>js/firebase/firebase-config.js</b> pour activer la sauvegarde en ligne. La partie est enregistrée sur cet appareil.</p>';
  if (!c.user) return `<p class="small">Connecte-toi pour retrouver ta partie sur un autre appareil.</p><button class="btn main" data-act="cloudLogin">Se connecter avec Google</button>${c.error ? `<p class="small">${esc(c.error)}</p>` : ''}`;
  return `<p class="small">Connecté : ${esc(c.user)}. ${c.last ? `Dernière synchro à ${new Date(c.last).toLocaleTimeString('fr-FR')}.` : 'Pas encore synchronisé.'} ${esc(c.error || '')}</p>
    ${c.conflict ? '<div class="note">Une partie différente existe en ligne. Choisis laquelle garder.<div class="row" style="margin-top:8px"><button class="btn grow" data-act="cloudKeep" data-v="local">Celle de cet appareil</button><button class="btn grow" data-act="cloudKeep" data-v="cloud">Celle en ligne</button></div></div>' : ''}
    <div class="row"><button class="btn main grow" data-act="cloudSync" ${c.conflict ? 'disabled' : ''}>Synchroniser</button><button class="btn line grow" data-act="cloudLogout">Se déconnecter</button></div>`;
}
function installBlock() {
  if (Pf.isInstalled() || framed) return '';
  const how = Pf.canPrompt() ? '<button class="btn main" data-act="install">Installer AetherDex</button>'
    : Pf.isIos() ? '<p class="small">Dans Safari : touche Partager, puis « Sur l\'écran d\'accueil ».</p>'
      : '<p class="small">Ouvre le menu du navigateur, puis « Installer l\'application ».</p>';
  return `<section class="stack" style="gap:10px"><h2>Installer sur l'appareil</h2>${how}</section>`;
}
action('install', async () => { if (await Pf.install()) toast('AetherDex est installé.'); refreshDialog(); });
const sheet = () => `<h1>Réglages</h1>
  <div class="row between"><div><b>${esc(S.hero.name)}</b><br><small>${HEROES[S.hero.cls]?.job || ''}</small></div><button class="btn" data-act="heroEdit">Changer de nom</button></div>
  <div>${opt('sound', 'Sons')}${opt('shake', 'Secousses d\'écran')}${opt('floats', 'Nombres de dégâts')}${opt('tips', 'Conseils du guide')}</div>
  <div class="row"><button class="btn grow" data-act="prologueAgain">Revoir le prologue</button><button class="btn grow" data-act="tipsAgain">Revoir le tutoriel</button></div>
  ${installBlock()}
  ${(() => { const h = health(); return more('gpu', `${h ? `<p>${esc(h.gpu)}</p><p>${h.fps} images par seconde, finesse ${5 - h.level} sur 5.</p>` : '<p>3D éteinte</p>'}${faults.length ? `<p>${faults.map(esc).join('<br>')}</p>` : ''}`, 'Affichage'); })()}
  <section class="stack" style="gap:10px"><h2>Sauvegarde en ligne</h2>${cloudBlock()}</section>
  <section class="stack" style="gap:10px"><h2>Transférer la partie</h2>
    <div class="row wrap"><button class="btn grow" data-act="exportCopy">Copier la sauvegarde</button>${framed ? '' : '<button class="btn grow" data-act="exportFile">Télécharger en JSON</button>'}</div>
    <label class="field">Coller une sauvegarde<textarea id="import-text" spellcheck="false"></textarea></label>
    <div class="row wrap"><button class="btn grow" data-act="importText">Importer le texte</button><button class="btn grow" data-act="importPick">Choisir un fichier</button><input type="file" id="import-file" accept=".json,application/json" data-change="importFile" hidden></div>
    <p class="small">Importer remplace la partie de cet appareil.</p></section>
  <button class="btn danger" data-act="reset">Effacer la partie</button>
  <p class="small">AetherDex, prototype. Bêta : ${all().length} personnages.</p>`;

export function openSettings() { open = true; openDialog(sheet); }

action('settings', openSettings);
action('heroEdit', () => { closeDialog(); openIntro({ first: false }); });
action('setting', ({ k, value }) => { S.settings[k] = value; markDirty(); });
action('exportCopy', async () => {
  const text = exportSave();
  try { await navigator.clipboard.writeText(text); toast('Sauvegarde copiée.'); }
  catch { const t = $('#import-text'); t.value = text; t.select(); toast('Copie bloquée : sélectionne le texte et copie-le.'); }
});
action('exportFile', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([exportSave()], { type: 'application/json' }));
  a.download = 'aetherdex-sauvegarde.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
function doImport(text) {
  try { importSave(text); Cloud.forget(); location.reload(); } catch (err) { toast(err.message); }
}
action('importText', () => { const t = $('#import-text').value.trim(); if (!t) return toast('Colle d\'abord une sauvegarde.'); doImport(t); });
action('importPick', () => $('#import-file').click());
action('importFile', async (_, el) => { const file = el.files[0]; if (file) doImport(await file.text()); });
action('reset', () => ask('Effacer définitivement la partie de cet appareil ?', 'Effacer', () => { resetSave(); Cloud.forget(); location.reload(); }));
action('cloudLogin', () => Cloud.login());
action('cloudLogout', () => Cloud.logout());
action('cloudSync', () => Cloud.sync(true));
action('cloudKeep', ({ v }) => Cloud.resolve(v));
on('cloud', () => { if (open && $('#import-text')) refreshDialog(); });
