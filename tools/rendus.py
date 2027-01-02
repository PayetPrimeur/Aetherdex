# Portraits, monstres et objets photographiés depuis leurs modèles 3D, sur fond transparent, dans art/rendus/. À relancer si un modèle change.
# Demande Playwright (Chromium), Pillow, numpy et un serveur local : python3 -m http.server 8125.  Option : une liste de clés à refaire.
import io, os, sys, time
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
W, H = 420, 630; os.makedirs('art/rendus', exist_ok=True); only = set(sys.argv[1:])
SETUP = """async ([W, H]) => { await (await import('/js/ui3d/load.js')).load(); const T = await import('/js/vendor/three.module.min.js'), P = await import('/js/ui3d/people.js'), Pa = await import('/js/ui3d/painter.js'), F = await import('/js/ui/folk.js'), D = await import('/js/ui3d/decor.js'), M = await import('/js/ui3d/models.js'), Ch = await import('/js/data/characters.js'), Fo = await import('/js/data/foes.js');
  document.body.innerHTML = `<canvas id=q style="position:fixed;inset:0;width:${W}px;height:${H}px"></canvas>`; const r = new T.WebGLRenderer({ canvas: document.querySelector('#q'), preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H, false); r.outputColorSpace = T.LinearSRGBColorSpace; const s = new T.Scene();
  const h = new T.HemisphereLight('#dfe9f2', '#6a7a5a', 1.6), d = new T.DirectionalLight('#ffe6bd', 2.5), e = new T.DirectionalLight('#b9c8ff', 1.2); d.position.set(-4, 7, 6); e.position.set(5, 4, -5); for (const l of [h, d, e]) { l.layers.enable(1); s.add(l); } D.open(s); M.uView.value.set(0, 0, -90); M.uOpen.value = 0.001;
  const c = new T.PerspectiveCamera(20, W / H, 0.5, 160); let box = []; const w = Pa.makePainter(r, () => box); w.size(W, H, 1);
  const all = Object.values(Ch).filter(Array.isArray).flat().filter((x) => x && x.key && x.look && x.id); window.jobs = [];
  for (const x of all) if (!F.MODELS[x.id]) jobs.push([x.key, () => F.fighter({ sp: x }), 'p']);
  for (const el of ['terre', 'air', 'feu', 'eau', 'ombre', 'lumiere']) { jobs.push(['egare-' + el, () => ({ look: F.foeLook({ id: 2004 + 'taefol'.length * el.length + el.charCodeAt(0) * 3, types: [el], rarity: 'rare' }, false), arme: [] }), 'p']); jobs.push(['titan-' + el, () => ({ look: F.foeLook({ id: 3005 + el.length * 7 + el.charCodeAt(0) * 3, types: [el], rarity: 'legendaire' }, true), arme: [] }), 't']); }
  jobs.push(['titan-soleil', () => ({ look: F.foeLook({ id: 3007, types: ['ombre'], rarity: 'legendaire', sun: true }, true), arme: [] }), 't']);
  for (const k of ['heros', 'ysee', 'hugon', 'tobin', 'nerine', 'aldo', 'corvane', 'jorn', 'eteint']) jobs.push(['pnj-' + k, () => ({ look: k === 'heros' ? F.HERO : F.FOLK[k], arme: [], idle: 'Idle_Loop' }), 'p']);
  for (const k of ['mlisiere', 'mgue', 'mcendres', 'mcairns', 'msouches', 'mseuil', 'mgardien', 'btente', 'bforge', 'blanterne', 'ncoffre', 'tresor', 'barche', 'ville']) if (D.has(k)) jobs.push([k, k, 'o']); else if (k === 'ville') jobs.push([k, () => { for (const [m, x, z, a] of [['beffroi', 0, -4.5, 0], ['maisonC0', -5, -1, 0.1], ['maisonE1', 5.2, -1.4, -0.1], ['tour', -8.6, 1.4, 0], ['tour', 8.6, 1.4, 0], ['porte', 0, 3.4, 0]]) D.place(m, x, 0, z, 1, a); }, 'o']);
  let who = null; window.shoot = async (i, bg, first) => { const [, f, kind] = jobs[i]; if (first) { if (who) { who.dispose(); who = null; } box = []; if (kind === 'o') { if (typeof f === 'function') f(); else D.place(f, 0, 0, 0, 1, 0.25); D.settle(); const b = new T.Box3(); s.traverseVisible((q) => { if (q.isMesh) { q.geometry.computeBoundingBox(); b.union(q.geometry.boundingBox.clone().applyMatrix4(q.matrixWorld)); } }); s.updateMatrixWorld(true); b.makeEmpty(); s.traverseVisible((q) => { if (q.isMesh && !q.material.transparent) b.expandByObject(q); }); const m = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()), di = Math.max(z.y, z.x * H / W * 0.98) / 2 / Math.tan(10 * Math.PI / 180) * 1.12 + z.z / 2; c.position.set(0, m.y + di * 0.24, di); c.lookAt(m.x, m.y, 0); }
      else { D.settle(); const q = f(); who = P.alive(q.look, q.idle || 'Sword_Idle', q.arme); who.root.rotation.y = 0.3; s.add(who.root); for (let k = 0; k < 24; k++) who.move(0.033, 0); if (kind !== 't') who.root.traverse((o) => { if (o.name === 'arme') o.visible = true; }); const di = (kind === 't' ? 9.6 : 7.3) * (window.loin || 1); c.position.set(0, 1.5, di); c.lookAt(0, kind === 't' ? 1.32 : 1.03, 0); box = [[who.root.position, 3.4]]; } }
    c.setViewOffset(W, H, 0, 0, W, H); s.background = new T.Color(bg); w.draw(s, c); };
  window.blank = (bg) => { box = []; s.background = new T.Color(bg); c.setViewOffset(W, H, 0, 0, W, H); w.draw(s, c); }; return jobs.map((j) => [j[0], j[2]]); }"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = b.new_page(viewport={'width': W, 'height': H}, service_workers='block'); g.set_default_timeout(120000); g.on('pageerror', lambda e: print('!', e)); g.goto('http://localhost:8125/README.md', wait_until='domcontentloaded'); jobs = g.evaluate(SETUP, [W, H])
    grab = lambda: np.asarray(Image.open(io.BytesIO(g.screenshot())).convert('RGB')).astype(float)
    g.evaluate("blank('#fff')"); w0 = grab(); g.evaluate("blank('#000')"); b0 = grab(); t = time.time()
    for i, (key, kind) in enumerate(jobs):
        if only and key not in only: continue
        for loin in (1, 1.16, 1.34):                    # une arme ou une épaule coupée par le bord : on recule
            g.evaluate('v=>{window.loin=v}', loin)
            g.evaluate("i=>shoot(i,'#fff',true)", i); g.wait_for_timeout(250); g.evaluate("i=>shoot(i,'#fff',false)", i); a = grab(); g.evaluate("i=>shoot(i,'#000',false)", i); k = grab()
            al = np.clip(1 - ((a - k) / np.maximum(w0 - b0, 1)).mean(2), 0, 1); al[al < 0.04] = 0; rgb = np.clip((k - b0 * (1 - al[..., None])) / np.maximum(al[..., None], 0.02), 0, 255); im = Image.fromarray(np.dstack([rgb, al * 255]).astype('uint8')); pass
            if kind == 'p' and loin == 1: im.crop((95, 4, 325, 234) if key == 'pnj-heros' else (95, 40, 325, 270)).resize((230, 230)).save(f'art/rendus/{key}-buste.webp', quality=84)
            if kind == 'o' or max((al[:, 0] > .3).sum(), (al[:, -1] > .3).sum(), (al[0] > .3).sum()) < 3: break
        im.save(f'art/rendus/{key}.webp', quality=84)
        print(i, key, round(time.time() - t), flush=True)
# Les monuments et le Hameau, rognés pour la carte du monde
for key, nom in dict(mlisiere='lisiere', msouches='souches', mgue='gue', mcairns='cairns', mcendres='cendres', mseuil='seuil', ville='hameau', blanterne='lanterne').items():
    f = f'art/rendus/{key}.webp'
    if os.path.exists(f): im = Image.open(f).convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 40)).getbbox()); im.thumbnail((220, 220), Image.LANCZOS); im.save(f'art/lieux/repere-{nom}.webp', quality=86)
