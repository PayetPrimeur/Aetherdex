"""Pièces du livre pour les menus : découpées dans les maquettes de ChatGPT (tools/sources/chatgpt-*.webp), débarrassées de tout texte.
   python3 tools/pages.py   → art/livre/*.webp"""
import os
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage as nd
ICI = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(ICI, '..', 'art', 'livre'); os.makedirs(OUT, exist_ok=True)
src = {n: np.asarray(Image.open(f'{ICI}/sources/chatgpt-{n}.webp').convert('RGB')).astype(np.float32) for n in ('echos', 'camp', 'recompenses', 'equipe')}
E, C, R, Q = (src[n] for n in ('echos', 'camp', 'recompenses', 'equipe'))
rng = np.random.default_rng(7)
PAPIER = np.median(C[1240:1270, 640:740].reshape(-1, 3), 0); NUIT = np.median(E[1560:1660, 335:440].reshape(-1, 3), 0)
print('papier', PAPIER, 'nuit', NUIT)

def grain(h, w, forces):
    """Grain sans raccord, à plusieurs échelles : le papier et la nuit des maquettes ne sont jamais lisses."""
    o = np.zeros((h, w), np.float32)
    for s, f in forces:
        n = nd.gaussian_filter(rng.standard_normal((h, w)), s, mode='wrap'); o += f * n / n.std()
    return o[..., None]
def matiere(coul, h, w, forces): return np.clip(coul + grain(h, w, forces), 0, 255)
papier = lambda h, w: matiere(PAPIER, h, w, [(.8, 1.4), (5, 1.6), (26, 1.5)])
nuit = lambda h, w: matiere(NUIT, h, w, [(.8, 1.2), ((2, 7), 1.7), (24, 1.6)])

def garde(nom, rgb, a=None, q=90):
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    im = Image.fromarray(rgb) if a is None else Image.fromarray(np.dstack([rgb, (np.clip(a, 0, 1) * 255).astype(np.uint8)]))
    im.save(f'{OUT}/{nom}.webp', quality=q, method=6, alpha_quality=95); print(nom, im.size, os.path.getsize(f'{OUT}/{nom}.webp') // 1024, 'ko')
def doux(m, s=1.): return nd.gaussian_filter(m.astype(np.float32), s)
def pose(dst, coul, m): return dst * (1 - m[..., None]) + coul * m[..., None]
def rect(h, w, x0, y0, x1, y1, r=0):
    im = Image.new('L', (w * 4, h * 4)); ImageDraw.Draw(im).rounded_rectangle([x0 * 4, y0 * 4, x1 * 4 - 1, y1 * 4 - 1], r * 4, fill=255)
    return np.asarray(im.resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
ecart = lambda im, c: np.sqrt(((im - c) ** 2).sum(-1))
def detache(im, fond, bas=16, haut=44, trous=True):
    """Objet peint posé sur un fond uni : son opacité, et ses couleurs débarrassées du fond."""
    d = nd.gaussian_filter(ecart(im, fond), .6); plein = d > haut
    if trous: plein = nd.binary_fill_holes(nd.binary_closing(plein, iterations=2))
    lab, n = nd.label(nd.binary_dilation(d > bas, iterations=2)); t = nd.sum(np.ones_like(d), lab, range(1, n + 1)); ok = np.isin(lab, [i + 1 for i, v in enumerate(t) if v > 150])
    a = np.where(plein, 1, np.clip((d - bas) / (haut - bas), 0, 1)) * ok
    a = nd.gaussian_filter(a, .5); f = np.clip(a, .08, 1)[..., None]
    return np.clip((im - fond * (1 - f)) / f, 0, 255), a
def cadre(im, a, marge=2):
    ys, xs = np.where(a > .05); y0, y1, x0, x1 = max(ys.min() - marge, 0), ys.max() + marge, max(xs.min() - marge, 0), xs.max() + marge
    return im[y0:y1, x0:x1], a[y0:y1, x0:x1]

# ---------- Matières ----------
garde('papier', papier(256, 256), q=97); garde('nuit', nuit(320, 320), q=97)

# ---------- Feuillages de l'en-tête et du bas ----------
def feuilles(nom, im, trous=()):
    im = im.copy(); h, w = im.shape[:2]
    for x0, y0, x1, y1 in trous: im = pose(im, NUIT, doux(rect(h, w, x0, y0, x1, y1, 6), 1.5))
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    vert = nd.gaussian_filter(g - b * .72 - 2, .7); a = np.clip(vert / 16, 0, 1); plein = nd.binary_fill_holes(a > .5); a = np.where(nd.binary_erosion(plein, iterations=1), 1, a)
    lab, n = nd.label(a > .3); t = nd.sum(np.ones_like(a), lab, range(1, n + 1)); a = a * nd.binary_dilation(np.isin(lab, [i + 1 for i, v in enumerate(t) if v > 260]), iterations=2)
    garde(nom, im, a)
feuilles('feuilles-haut', E[0:92, 0:215], [(30, 24, 112, 94), (0, 70, 215, 92), (188, -9, 224, 60)])
feuilles('feuilles-bas', E[1535:1660, 0:118])

def poly(h, w, pts, flou=.6):
    im = Image.new('L', (w * 4, h * 4)); ImageDraw.Draw(im).polygon([(x * 4, y * 4) for x, y in pts], fill=255)
    return doux(np.asarray(im.resize((w, h), Image.LANCZOS)).astype(np.float32) / 255, flou)
def lisse(pts, n=12):
    """Courbe douce qui passe par les points (Catmull-Rom)."""
    p = [np.array(q, float) for q in [pts[0], *pts, pts[-1]]]; o = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for t in np.linspace(0, 1, n, endpoint=False): o.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return o + [tuple(pts[-1])]
def vide(im, plein, fond, marge):
    """Garde le bord peint d'une pièce, repeint tout l'intérieur."""
    return pose(im, fond, doux(nd.binary_erosion(plein > .5, iterations=marge), 1.2))

# ---------- La page : le haut du livre ouvert, ses côtés, sa tranche et son signet ----------
H0, H1, H2, H3 = 540, 782, 1466, 1664
haut = C[H0:H1].copy(); h, w = haut.shape[:2]; pap = papier(h, w)
m = np.clip(rect(h, w, 228, 50, 712, h, 4) + rect(h, w, 80, 157, 715, h, 6) + rect(h, w, 705, 172, 897, h, 6), 0, 1)
haut = pose(haut, pap, np.clip(doux(m, 2.5), 0, 1))
G = [(0, 100), (3, 82), (9, 74), (15, 73), (17, 62), (26, 49), (36, 43), (46, 41), (52, 37), (67, 28), (90, 19), (108, 17), (132, 24), (150, 20), (180, 15.5), (213, 12), (240, 10.6), (262, 10.4), (300, 12), (340, 16.2), (380, 22.4), (420, 31.3), (450, 39.5), (467, 44.6)]
D = [(467, 44.6), (480, 40.4), (500, 33.6), (530, 25.4), (560, 19.4), (600, 14.2), (640, 11.6), (680, 11.4), (710, 12.2), (757, 17), (790, 25.4), (817, 33.4), (833, 40), (850, 48), (867, 51), (893, 52.5), (906, 58), (916, 68), (922, 76), (928, 75), (935, 79), (938, 86), (940, 98)]
fondu = np.clip((np.mgrid[0:h, 0:w][0] - 175) / 50, 0, 1) * doux(rect(h, w, 78, 0, 880, h + 9), 4); haut = pose(haut, pap, fondu)
garde('page-haut', haut, poly(h, w, [(0, h + 2), *lisse(G), *lisse(D), (w, h + 2)]), q=92)
cote = C[H1:H2].copy(); h = H2 - H1; pap = papier(h, w); yy, xx = np.mgrid[0:h, 0:w]; t = yy / h
gau, dro = 31 - 22 * t, 902 + 27 * t
cote = pose(cote, pap, np.clip((xx - gau) / 3, 0, 1) * np.clip((dro - xx) / 3, 0, 1))
garde('page-milieu', cote, q=90)
bas = C[H2:H3].copy(); h = H3 - H2; bas = pose(bas, papier(h, w), doux(rect(h, w, 34, -8, 345, 21, 3), 1.5))
T = [*lisse([(0, 1623), (100, 1611.5), (200, 1602.5), (280, 1597.5), (340, 1596), (370, 1601)]), *lisse([(381, 1605), (385, 1612), (392, 1619), (405, 1623), (431, 1625.5)]), (431, 1650), (467, 1621), (504, 1651.5), (505, 1626), *lisse([(520, 1624), (535, 1621.500), (547, 1614), (551, 1606), (565, 1600.5), (590, 1597), (640, 1597), (700, 1602), (780, 1608.500), (860, 1616.5), (940, 1626)])]
fondu = np.clip((24 - np.mgrid[0:h, 0:w][0]) / 20, 0, 1) * doux(rect(h, w, 40, -9, 885, h), 4); bas = pose(bas, papier(h, w), fondu)
garde('page-bas', bas, poly(h, w, [(0, -2), *[(x, y - H2) for x, y in T], (w, -2)]), q=92)

# ---------- Onglets ----------
x0, y0 = 140, 104; o = E[y0:200, x0:492].copy(); h, w = o.shape[:2]
f = [(9, 97), (11, 60), (15, 28), (24, 17), (35, 10), (49, 7.5), (305, 7.5), (322, 10.5), (333, 18), (340, 32), (345, 62), (350, 97)]
a = poly(h, w, [(8, h + 2), *lisse(f), (351, h + 2)]); o2 = vide(o, np.pad(a, ((0, 12), (0, 0)), mode='edge')[:h], nuit(h, w) * np.array([1., 1.12, 1.3]), 8)
g, ag = o2[:, :70], a[:, :70]; act = np.concatenate([g, o2[:, 70:110], g[:, ::-1]], 1); aa = np.concatenate([ag, a[:, 70:110], ag[:, ::-1]], 1); garde('onglet-actif', act, aa, q=94)
trait = papier(h, 180) * np.array([.86, .78, .68]); clair = pose(trait, papier(h, 180) * .975, doux(nd.binary_erosion(np.pad(aa, ((0, 8), (0, 0)), mode='edge') > .5, iterations=4)[:h], .8)); garde('onglet', clair, aa, q=94)
fil, af = detache(E[174:200, 192:432], np.median(E[165:172, 200:420].reshape(-1, 3), 0)); garde('filet', *cadre(fil, af * np.clip((22 - np.mgrid[0:26, 0:240][0]) / 2, 0, 1)), q=94)

# ---------- Boutons ----------
def bouton(nom, im, box, fond, marge, coin, seuil=60, cle=None):
    x0, y0, x1, y1 = box; p = im[y0:y1, x0:x1].copy(); h, w = p.shape[:2]
    m = nd.binary_fill_holes(nd.binary_closing(ecart(p, PAPIER if cle is None else cle) > seuil, iterations=2)); m = nd.binary_opening(m, iterations=4); lab, n = nd.label(m); m = lab == 1 + np.argmax(nd.sum(m, lab, range(1, n + 1)))
    p = vide(p, m, fond(h, w), marge); a = doux(m, .8); ys, xs = np.where(m); p, a = p[ys.min() - 1:ys.max() + 2, xs.min() - 1:xs.max() + 2], a[ys.min() - 1:ys.max() + 2, xs.min() - 1:xs.max() + 2]
    c, k = coin, min(60, p.shape[1] - 2 * coin); g, ag = p[:, :c], a[:, :c]; garde(nom, np.concatenate([g, p[:, c:c + k], g[:, ::-1]], 1), np.concatenate([ag, a[:, c:c + k], ag[:, ::-1]], 1), q=95)
bleu = lambda h, w: nuit(h, w) * np.array([.86, 1.08, 1.34]) + np.linspace(6, -6, h)[:, None, None]
bouton('bouton', R, (276, 1396, 914, 1562), bleu, 11, 76)
p = R[1418:1540, 28:282].copy(); h, w = p.shape[:2]; m = rect(h, w, 2.5, 1.5, 250, 117.5, 46); p = pose(p, papier(h, w) + 5, doux(rect(h, w, 12, 11, 241, 108, 38), 1)); garde('bouton-clair', np.concatenate([p[:118, :60], p[:118, 100:160], p[:118, 59::-1]], 1), np.concatenate([m[:118, :60], m[:118, 100:160], m[:118, 59::-1]], 1), q=95)
bouton('octogone', C, (752, 736, 890, 838), bleu, 8, 44)
bouton('quantite', C, (232, 592, 706, 670), lambda h, w: papier(h, w), 7, 78, seuil=40)
p = E[14:100, 764:934].copy(); h, w = p.shape[:2]; m = nd.binary_fill_holes(nd.binary_closing((p[..., 0] > 165) & (p[..., 0] > p[..., 1]), iterations=2)); m = nd.binary_opening(m, iterations=4); lab, n = nd.label(m); m = nd.binary_fill_holes(lab == 1 + np.argmax(nd.sum(m, lab, range(1, n + 1)))); m = nd.binary_dilation(m); p = vide(p, m, papier(h, w), 10); ys, xs = np.where(m); p, a = p[ys.min() - 1:ys.max() + 2, xs.min() - 1:xs.max() + 2], doux(m, .7)[ys.min() - 1:ys.max() + 2, xs.min() - 1:xs.max() + 2]
garde('bourse', np.concatenate([p[:, :40], p[:, 50:90], p[:, 39::-1]], 1), np.concatenate([a[:, :40], a[:, 50:90], a[:, 39::-1]], 1), q=94)
b = Q[1135:1189].copy(); b = np.concatenate([b, b[::-1]]); h, w = b.shape[:2]; m = rect(h, w, 3, 1.5, w - 3, h - 1.5, 52); b = pose(b, nuit(h, w), doux(rect(h, w, 13, 10, w - 13, h - 10, 44), 1.2))
garde('barre', np.concatenate([b[:, :70], b[:, 420:480], b[:, 69::-1]], 1), np.concatenate([m[:, :70], m[:, 420:480], m[:, 69::-1]], 1), q=95)

# ---------- Cadre d'un Écho : la moitié droite, sans médaillon, retournée à gauche ----------
x0, y0 = 763, 1030; p = E[y0:1424, x0:900].copy(); h, w = p.shape[:2]; p[150:262, -26:] = np.concatenate([p[96:150, -26:], p[149:95:-1, -26:], p[96:100, -26:]]); plein = np.concatenate([p[:, ::-1], p], 1); W = w * 2
m = nd.binary_fill_holes(nd.binary_closing(ecart(plein, PAPIER) > 62, iterations=2)); m = nd.binary_opening(m, iterations=5); lab, n = nd.label(m); m = lab == 1 + np.argmax(nd.sum(m, lab, range(1, n + 1))); m = nd.binary_fill_holes(m)
dedans = doux(nd.binary_erosion(m, iterations=7), .9); yy, xx = np.mgrid[0:h, 0:W]; arc = (865 - 6) / 3 + 23 * ((xx - W / 2) / (W / 2)) ** 2; dessous = np.clip(yy - arc, 0, 1); lisere = np.clip(1.6 - np.abs(yy - arc - .5), 0, 1)
im = pose(plein, np.zeros_like(plein) + np.array([214, 160, 82.]), dedans * lisere); a = doux(m, .8) * (1 - dedans * (1 - lisere))
ys, xs = np.where(m); c = slice(ys.min() - 1, ys.max() + 2), slice(xs.min() - 1, xs.max() + 2); garde('cadre-echo', im[c], a[c], q=94); garde('forme-echo', np.zeros_like(im[c]), doux(nd.binary_erosion(m, iterations=3), .8)[c])
s = E[246:312, 540:600]; r = (s[..., 0] > 118) & (s[..., 1] < s[..., 0] * .62) | (s[..., 0] > 200) & (s[..., 2] < 120); r = nd.binary_fill_holes(nd.binary_closing(r, iterations=2)); lab, n = nd.label(nd.binary_opening(r, iterations=2)); r = lab == 1 + np.argmax(nd.sum(r, lab, range(1, n + 1))); garde('signet', *cadre(s, doux(nd.binary_dilation(r), .7)), q=94)

# ---------- Objets peints ----------
def objet(nom, im, box, fond=None, plein=None, sauf=(), petit=300, **k):
    x0, y0, x1, y1 = box; p = im[y0:y1, x0:x1].copy(); h, w = p.shape[:2]; f = PAPIER if fond is None else fond
    for q in sauf: p = pose(p, f, doux(rect(h, w, q[0] - x0, q[1] - y0, q[2] - x0, q[3] - y0), 1))
    c, a = detache(p, f, **{'bas': 26, 'haut': 52, **k})
    if plein: m = poly(h, w, [(x - x0, y - y0) for x, y in plein]); a = np.maximum(a, m); c = pose(c, p, m)
    lab, n = nd.label(a > .12); t = nd.sum(np.ones_like(a), lab, range(1, n + 1)); a = a * doux(nd.binary_dilation(np.isin(lab, [i + 1 for i, v in enumerate(t) if v > petit]), iterations=1), .6)
    garde(nom, *cadre(c, a), q=92)
objet('camp-armes', C, (52, 668, 336, 873), plein=[(216, 733), (237, 744), (166, 861), (152, 871), (150, 862), (163, 835)], sauf=[(52, 660, 112, 774), (110, 660, 200, 700), (52, 871, 336, 880)]); objet('camp-trempe', C, (40, 878, 330, 1073), sauf=[(40, 870, 150, 882)]); objet('camp-prospection', C, (30, 1086, 330, 1276)); objet('camp-lanterne', C, (24, 1284, 330, 1489), sauf=[(24, 1278, 330, 1288)])
objet('or', R, (76, 1112, 236, 1258)); objet('exp', R, (512, 1106, 624, 1254)); objet('sablier', R, (270, 1328, 318, 1386))
objet('historique', R, (836, 18, 920, 94), NUIT)
for n, b in (('trier', (150, 1532, 216, 1596)), ('filtrer', (426, 1532, 490, 1594)), ('doublons', (700, 1526, 786, 1600))): objet(n, E, b, NUIT)
for n, b in (('auto', (92, 1150, 164, 1222)), ('elements', (336, 1148, 414, 1226)), ('equipes', (640, 1152, 746, 1222))): objet(n, Q, b, np.median(Q[1160:1210, 265:295].reshape(-1, 3), 0))
objet('laurier', Q, (22, 1154, 72, 1228), np.median(Q[1160:1210, 265:295].reshape(-1, 3), 0), bas=34, haut=70)
objet('eclat', E, (304, 38, 336, 72), NUIT, petit=60)

# ---------- Décors ----------
def reflet(im, n):
    """Le décor se prolonge un peu sous la courbe de la page, assombri."""
    return np.concatenate([im, im[-1:-n - 1:-1] * np.linspace(.82, .45, n)[:, None, None]])
garde('decor-camp', reflet(C[86:551], 60), q=88)
r = R[236:1052].copy(); r[952 - 236:962 - 236, 694:752] = r[952 - 236:962 - 236, 636:694]; h, w = r.shape[:2]; m = rect(h, w, 180, 960.5 - 236, 770, 1036.5 - 236, 30); garde('decor-recompenses', reflet(pose(r, nuit(h, w), doux(m, 1)), 60), q=88)

# ---------- Bustes des modèles : la tête en haut de l'image, comme sur un portrait ----------
for f in sorted(os.listdir(os.path.join(ICI, '..', 'art', 'rendus'))):
    if not f.endswith('-buste.webp'): continue
    q = os.path.join(ICI, '..', 'art', 'rendus', f); im = Image.open(q).convert('RGBA'); a = np.asarray(im)[..., 3] > 60; y0 = np.where(a.sum(1) > a.shape[1] * .03)[0]
    if not len(y0) or y0[0] < im.height * .1: continue
    y = int(y0[0] - im.height * .05); c = np.where(a[y0[0]:y0[0] + im.height // 5].any(0))[0].mean(); n = im.height - y; x = int(np.clip(c - n / 2, 0, im.width - n)); im.crop((x, y, x + n, y + n)).save(q, quality=90, method=6)

# ---------- Portraits de la maquette, pour les personnages auxquels ils ressemblent vraiment ----------
import cv2
P = os.path.join(ICI, '..', 'art', 'portraits'); os.makedirs(P, exist_ok=True)
for n, x, y, signet in (('mirabelle', 62, 1034, 0),):          # les mythiques gardent les illustrations de Romain
    p = np.clip(E[y:y + 318, x:x + 258], 0, 255).astype(np.uint8); m = np.zeros(p.shape[:2], np.uint8); cv2.circle(m, (36, 48), 42, 255, -1); m[:60, :14] = 255
    if signet: m[4:72, 196:256] = 255
    m[:26, :] = np.where(np.abs(np.arange(258) - 129) > 40, 255, m[:26, :]); m[:14] = 255; m[:, :7] = 255; m[:, -7:] = 255
    q = cv2.inpaint(p, m, 7, cv2.INPAINT_TELEA); flou = cv2.GaussianBlur(q, (0, 0), 5); k = cv2.GaussianBlur(m, (0, 0), 2)[..., None] / 255.; q = (q * (1 - k) + flou * k)[2:282]
    Image.fromarray(q.astype(np.uint8)).save(f'{P}/{n}.webp', quality=90, method=6)

objet('epees', Q, (748, 30, 802, 78), petit=60, bas=40, haut=70)
