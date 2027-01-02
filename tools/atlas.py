# Peint la carte du monde (art/lieux/monde.webp) et écrit js/data/atlas.js (côte, montagnes, arbres, vagues) depuis la vraie carte.
# À relancer si MAP_VERSION change : python3 tools/atlas.py.  Demande numpy, scipy, OpenCV, scikit-image, Pillow et node.
# La côte suit les chemins : tout ce qui est loin d'un endroit où l'on marche devient mer, lac ou montagne. Le jeu, lui, ne change pas.
import json, math, os, time, subprocess, tempfile
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd
from skimage import measure
tmp = tempfile.mkdtemp(); subprocess.run(['node', 'tools/atlas.mjs', tmp], check=True); C = json.load(open(tmp + '/carte.json')); NX, NY, G = C['NX'], C['NY'], C['GRID']
rd = lambda f, t: np.fromfile(f'{tmp}/{f}.bin', t).reshape(NY, NX)
SY, S, X0, Y0, X1, Y1 = 1.45, 17, -4600, -9800, 31800, 37200                    # étirée en hauteur pour un téléphone ; S = pas par point
w, h = int((X1 - X0) / S), int((Y1 - Y0) * SY / S); rng = np.random.default_rng(7)
xx, yy = np.meshgrid(X0 + (np.arange(w) + .5) * S, Y0 + (np.arange(h) + .5) * S / SY); gx, gy = (xx / G).astype('f4'), (yy / G).astype('f4')
samp = lambda a, mode, v=0: cv2.remap(a.astype('f4'), gx, gy, cv2.INTER_LINEAR, borderMode=mode, borderValue=v)
field = samp(np.clip(rd('field', 'f4'), -900, 400), cv2.BORDER_CONSTANT, -900); wet = samp(np.clip(rd('wet', 'f4'), -400, 400), cv2.BORDER_REPLICATE); zone = cv2.remap(rd('zone', 'i1').astype('f4'), gx, gy, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE).astype(int)
def noise(size, oct=4, seed=0):
    r = np.random.default_rng(seed); o = np.zeros((h, w), 'f4'); a = 1; t = 0
    for k in range(oct):
        n = max(3, size / 2 ** k / S); m = cv2.resize(r.random((int(h / n) + 4, int(w / n) + 4)).astype('f4'), (int((int(w / n) + 4) * n), int((int(h / n) + 4) * n)), interpolation=cv2.INTER_CUBIC)[:h, :w]; o += m * a; t += a; a *= .5
    return o / t
ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
hexa = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], 'f4'); mix = lambda a, b, t: a + (b - a) * t[..., None]
# Les terres
far = nd.distance_transform_edt(field <= 0) * S; big, fin = noise(7500, 3, 3), noise(1500, 4, 5)
camp = np.hypot(xx - C['camp']['x'], (yy - C['camp']['y']) * SY)
score = np.maximum(1150 + (big - .5) * 4300 + (fin - .5) * 1700, 620 + (fin - .5) * 700) - far
mouth = (np.maximum(np.maximum(-xx, xx - C['W']), yy - C['H']) + (fin - .5) * 500 > 60) & (wet > -385); score[mouth] = -1                # les fleuves se jettent dans la mer
land = score > 0; lab, n = nd.label(land); sz = nd.sum(land, lab, range(1, n + 1)); land = np.isin(lab, [i + 1 for i, s in enumerate(sz) if s * S * S > 9e5]); hol, n = nd.label(~land); sz = nd.sum(~land, hol, range(1, n + 1)); land |= np.isin(hol, [i + 1 for i, s in enumerate(sz) if s * S * S < 1.3e6])
main = land.copy()
# Îles au large, et le bord d'autres terres, loin dans la brume
off = nd.distance_transform_edt(~main) * S; isl = (noise(2600, 4, 21) > .665) & (off > 620) & (off < 4200); lab, n = nd.label(isl); sz = nd.sum(isl, lab, range(1, n + 1)); isl = np.isin(lab, [i + 1 for i, s in enumerate(sz) if s * S * S > 2.2e5])
other = np.zeros_like(land)
for cx, cy, r in ((-7800, -10800, 9800), (33800, -12600, 9800), (34600, 40200, 9000), (-6600, 41200, 9600)): other |= np.hypot(xx - cx, (yy - cy) * SY) < r + (fin - .5) * 4200 + (big - .5) * 5200
other &= off > 2300; isl &= ~nd.binary_dilation(other, iterations=40); land = main | isl | other
sm = cv2.GaussianBlur(land.astype('f4'), (0, 0), 3.2); land = sm > .5; sea = ~land; inl, out = nd.distance_transform_edt(land) * S, nd.distance_transform_edt(sea) * S
# Relief : des chaînes là où personne ne marche
rid = 1 - np.abs(noise(5200, 4, 31) * 2 - 1); deep = ss(420, 1250, far) * ss(150, 900, inl) * main; H = deep * (rid ** 2) * 2100 + noise(1700, 4, 8) * 420 + noise(420, 2, 9) * 60
dy, dx = np.gradient(cv2.GaussianBlur(H, (0, 0), 2.2), S); hill = np.clip((-dx * -.62 + -dy * -.62) * 1.5, -1, 1)
# Couleurs : prairie, sous-bois, une teinte par zone
TINT = ['#a9c46c', '#c3b657', '#7fbb8c', '#b3b584', '#c99a63', '#a9c5ae']; DEEP = ['#4f8a5c', '#7d8a45', '#3f8378', '#6f8a6a', '#8d6a4c', '#5f9189']; MEAD = ['#dde09c', '#eedb92', '#cfe2b4', '#e0dcb4', '#efd0a0', '#e6ecd0']
def blend(cols):
    o = np.zeros((h, w, 3), 'f4'); t = np.zeros((h, w), 'f4'); wob = (noise(1800, 3, 44) - .5)
    for i, c in enumerate(cols): m = cv2.GaussianBlur((zone == i).astype('f4'), (0, 0), 34) + 1e-5; o += hexa(c) * m[..., None]; t += m
    return o / t[..., None]
g1, g2, g3 = noise(900, 4, 12), noise(260, 3, 13), noise(110, 2, 14)
wood = ss(10, -75, field); can = mix(blend(TINT), blend(DEEP), np.clip(.25 + ss(-60, -700, field) * .45 + (g1 - .5) * 1.5, 0, 1))
pts = np.ones((h, w), 'u1'); pts[rng.integers(0, h, w * h // 130), rng.integers(0, w, w * h // 130)] = 0; bulb = np.sqrt(np.clip(1 - (cv2.distanceTransform(pts, cv2.DIST_L2, 5) / 9) ** 2, 0, 1)); ly, lx = np.gradient(cv2.GaussianBlur(bulb, (0, 0), .9)); can *= (1 + np.clip((lx + ly) * .9, -.13, .15) + (bulb - .6) * .1)[..., None]   # le moutonnement des cimes
col = mix(blend(MEAD) * (1 + (g1 - .5)[..., None] * .16), can, wood); col = mix(col, blend(DEEP) * .8, .5 * np.exp(-((field + 26) / 20) ** 2))
col = mix(col, hexa('#a79d98') * (1 + (g2 - .5)[..., None] * .3), ss(.3, .85, deep * rid) * .75); col *= (1 + hill * .34)[..., None]
wn = wet + (g2 - .5) * 14; col = mix(col, hexa('#4f8d9a'), .8 * ss(-30, -8, wn) * (wn < 200)); col = mix(col, hexa('#8fcad2') * (1 + (g2 - .5)[..., None] * .2), ss(-8, 12, wn))
col = mix(col, hexa('#f3dfae'), ss(230, 60, inl + (g2 - .5) * 260)); col = mix(col, hexa('#8a6a45'), ss(60, 10, inl) * .55)
pale = mix(hexa('#ead7b2') * np.ones((h, w, 1), 'f4'), hexa('#b99f7a'), np.clip((g1 - .35) * 1.1, 0, 1) * .6) * (1 + hill * .2)[..., None]; col = np.where((other & land)[..., None], mix(pale, hexa('#8a6a45'), ss(70, 10, inl) * .6), col)
# Mer : des lavis du clair au profond, et trois traits qui suivent la côte
d = out + (g1 - .5) * 620; s = hexa('#cfe8da') * np.ones((h, w, 1), 'f4')
for lim, c in ((190, '#a9d6d0'), (560, '#86c1c6'), (1250, '#68a9b6'), (2500, '#5294a8'), (4600, '#427f99')): s = mix(s, hexa(c), ss(lim - 70, lim + 70, d))
s *= (1 + (noise(2600, 4, 17) - .5)[..., None] * .2 + (g2 - .5)[..., None] * .07)
for lim, a in ((130, .55), (330, .34), (600, .2)): s = mix(s, hexa('#f4fbf0'), a * np.exp(-((out + (fin - .5) * 120 - lim) / 17) ** 2))
im = np.where(land[..., None], col, s)
# Grain du papier, puis bords fondus dans la brume
pa = np.asarray(Image.open('art/livre/papier.webp').convert('L')).astype('f4'); pa = np.tile(pa / pa.mean(), (h // pa.shape[0] + 1, w // pa.shape[1] + 1))[:h, :w]; im *= (1 + (pa - 1) * 1.3)[..., None]
im = np.clip(im, 0, 255).astype('u1'); Image.fromarray(im).save('art/lieux/monde.webp', quality=82, method=6); print('monde.webp', im.shape, os.path.getsize('art/lieux/monde.webp') // 1024, 'Ko')
# Côte en lignes nettes
ux, uy = lambda x: round(X0 + x * S), lambda y: round(Y0 + y * S / SY); coast = []
for c in measure.find_contours(cv2.GaussianBlur(np.pad(land, 2).astype('f4'), (0, 0), 1.6), .5):
    c = measure.approximate_polygon(c, .75) - 2
    if len(c) > 5: coast.append((0, [v for p in c for v in (ux(p[1]), uy(p[0]))]))
# Montagnes : du plus grand au plus petit, jamais sur un chemin
at = lambda a, x, y: a.item(min(h - 1, max(0, int((y - Y0) * SY / S))), min(w - 1, max(0, int((x - X0) / S))))
print('peint'); peaks = []; cand = rng.uniform((X0, Y0), (X1, Y1), (30000, 2)); rg = deep * (.35 + rid); val = np.array([at(rg, x, y) for x, y in cand.tolist()])
for size, thr, gap in ((3000, .86, .5), (2200, .66, .47), (1500, .42, .5), (950, .2, .72)):
    for (x, y), v in zip(cand.tolist(), val.tolist()):
        if v < thr or at(inl, x, y) < size * .42 or any(at(far, x + a * size, y - b * size / SY) < 300 or not at(land, x + a * size, y - b * size / SY) for a, b in ((0, 0), (-.42, .03), (.42, .03), (0, .55), (-.2, .3), (.2, .3))): continue
        if any(math.hypot(x - p[0], (y - p[1]) * SY * 1.5) < (size + p[2]) * gap for p in peaks): continue
        peaks.append((round(x), round(y), size, int(rng.integers(4)), int(zone[int((y - Y0) * SY / S), int((x - X0) / S)])))
print(len(peaks), 'monts', round(time.process_time()))
# Arbres : en bosquets, du plus visible au plus discret
TREE = dict(chene=0, hetre=0, geant=0, sapin=1, pin=1, cerisier=2, pommier=3, erable=3, bouleau=4, saule=4, peuplier=4); clump = noise(2100, 3, 52); mont = np.zeros((h, w), 'u1')
for p in peaks: a, b, r = (p[0] - X0) / S, (p[1] - Y0) * SY / S, p[2] / S; cv2.rectangle(mont, (int(a - r * .46), int(b - r * .62)), (int(a + r * .46), int(b + r * .05)), 1, -1)
pr = [(TREE[k], x, y) for k, x, y in C['props'] if k in TREE]; rng.shuffle(pr); grid = {}; trees = []
for lv, r in enumerate((760, 480, 310, 215)):
    for k, x, y in pr:
        k, x, y = int(k), int(x), int(y)
        if at(field, x, y) > (-70, -46, -22, 4)[lv] or not at(land, x, y) or at(inl, x, y) < 230 or at(wet, x, y) > -60 or at(clump, x, y) < (.47, .44, .4, .3)[lv]: continue
        if at(mont, x, y): continue
        cx, cy = int(x // 800), int(y // 800)
        if any(math.hypot(x - a, (y - b) * SY) < r for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b in grid.get((cx + i, cy + j), ())): continue
        grid.setdefault((cx, cy), []).append((x, y)); trees.append((x, y, k, lv))
trees.sort(key=lambda t: t[1]); peaks.sort(key=lambda p: p[1])
waves = [(round(x), round(y)) for x, y in rng.uniform((X0, Y0), (X1, Y1), (420, 2)) if at(out, x, y) > 900]
j = lambda o: json.dumps(o, separators=(',', ':')); main_id = max(range(len(coast)), key=lambda i: len(coast[i][1]))
open('js/data/atlas.js', 'w').write('// Écrit par tools/atlas.py : ne pas modifier à la main. Côte, montagnes [x, y, taille, dessin, zone], arbres [x, y, famille, niveau], vagues.\n' + f'export const AREA = {j([X0, Y0, X1, Y1])}, SY = {SY};\nexport const COAST = {j([c[1] for c in coast])};\nexport const PEAKS = {j([v for p in peaks for v in p])};\nexport const TREES = {j([v for t in trees for v in t])};\nexport const WAVES = {j([v for p in waves for v in p])};\n')
print(len(coast), 'côtes', sum(len(c[1]) for c in coast) // 2, 'points', len(peaks), 'monts', [sum(t[3] == l for t in trees) for l in range(4)], 'arbres', os.path.getsize('js/data/atlas.js') // 1024, 'Ko')
