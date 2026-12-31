"""Les cinq cadres d'un Écho, un par rang (Braise, Flamme, Brasier, Fanal, Aube). Idée de Romain, 31 décembre : la carte s'embellit avec le rang.
   Même silhouette que le cadre de ses maquettes (art/livre/forme-echo.webp), peinte ici en relief, puis de plus en plus ornée.
   python3 tools/cadres.py  → art/livre/cadre-1..5.webp, aura.webp   (image : 270 x 391 au double, avec MX et MY de marge pour les ornements)"""
import os, math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
ICI = os.path.dirname(os.path.abspath(__file__)); L = os.path.join(ICI, '..', 'art', 'livre')
W, H, MX, MY = 540, 782, 54, 96; cw, ch = W + 2 * MX, H + 2 * MY; rng = np.random.default_rng(3)
m = Image.open(f'{L}/forme-echo.webp').convert('RGBA').getchannel('A').resize((W, H), Image.LANCZOS); m = np.asarray(m).astype(np.float32) / 255; m = nd.gaussian_filter((m + m[:, ::-1]) / 2, 2.2) > .5; m = nd.binary_dilation(m, iterations=5)
forme = np.zeros((ch, cw), bool); forme[MY:MY + H, MX:MX + W] = m; din = nd.gaussian_filter(nd.distance_transform_edt(forme).astype(np.float32), .8)
yy, xx = np.mgrid[0:ch, 0:cw].astype(np.float32); X0 = cw / 2; arc = MY + 566 + 46 * ((xx - X0) / (W / 2)) ** 2
grain = nd.gaussian_filter(rng.standard_normal((ch, cw)), 1.1); grain /= grain.std(); brosse = nd.gaussian_filter(rng.standard_normal((ch, cw)), (2, 9)); brosse /= brosse.std()
hexa = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
def rampe(t, tons):
    t = np.clip(t, 0, 1) * (len(tons) - 1); i = np.clip(t.astype(int), 0, len(tons) - 2); f = (t - i)[..., None]; c = np.stack([hexa(s) for s in tons]); return c[i] * (1 - f) + c[i + 1] * f
def pose(im, a, coul, k):
    """Peint « coul » à l'opacité k sur l'image (couleurs, opacité)."""
    na = k + a * (1 - k); im[:] = np.where(na[..., None] > 1e-4, (coul * k[..., None] + im * (a * (1 - k))[..., None]) / np.maximum(na, 1e-4)[..., None], im); a[:] = na
def lisere(im, a, d, e, tons, ombre=True):
    """Un filet en relief : d = distance au bord du filet, e = épaisseur. Lumière en haut à gauche."""
    k = np.clip(d, 0, 1) * np.clip(e - d + .5, 0, 1); u = np.clip(d / e, 0, 1); h = np.maximum(np.sin(np.pi * u), 0) ** .7 * e * .42; gy, gx = np.gradient(nd.gaussian_filter(h, .7)); lum = .5 + (-gx * .55 - gy * .8) * .62 + grain * .035 + brosse * .035
    if ombre: o = nd.gaussian_filter(k, 3); pose(im, a, np.full((ch, cw, 3), 18, np.float32) + np.array([0, 8, 22]), np.clip(o * 1.1, 0, .5) * (1 - k))
    pose(im, a, rampe(lum, tons), k); t = np.clip(1.5 - np.abs(d - .4), 0, 1) + np.clip(1.5 - np.abs(d - e + .4), 0, 1); pose(im, a, np.broadcast_to(hexa(tons[0]) * .55, im.shape), np.clip(t, 0, 1) * k * .75)
S = 3
def dessin(fn):
    q = Image.new('L', (cw * S, ch * S)); fn(ImageDraw.Draw(q)); return np.asarray(q.resize((cw, ch), Image.LANCZOS)).astype(np.float32) / 255
def poly(p): return dessin(lambda g: g.polygon([(x * S, y * S) for x, y in p], fill=255))
def feuille(im, a, x, y, ang, lon, lar, tons):
    """Une feuille d'or : deux pans, une nervure, un trait d'encre fin."""
    c, s = math.cos(ang), math.sin(ang); pt = lambda u, v: (x + u * lon * c - v * lar * s, y + u * lon * s + v * lar * c); f = lambda u: math.sin(math.pi * u ** .8) ** .9
    U = np.linspace(0, 1, 18); hau = [pt(u, -f(u) / 2) for u in U]; bas = [pt(u, f(u) / 2) for u in U]; tout = poly(hau + bas[::-1]); trait = np.clip(nd.gaussian_filter(nd.maximum_filter(tout, 3), .5), 0, 1); pose(im, a, np.broadcast_to(hexa(tons[0]) * .5, im.shape), trait * .9)
    clair = -c * -.0 + s * .0; pose(im, a, rampe(.80 + brosse * .05 - np.hypot(xx - x, yy - y) / lon * .16, tons), tout); pan = poly(bas + [pt(1, 0), pt(0, 0)]) if c > 0 else poly(hau + [pt(1, 0), pt(0, 0)]); pose(im, a, rampe(.42 + brosse * .05 + np.hypot(xx - x, yy - y) / lon * .1, tons), pan * .95)
def rameau(im, a, pts, tons, n, lon, lar, ecart=.62, cote=(1, -1)):
    P = np.array(pts, float); t = np.linspace(0, 1, 60); C = ((1 - t) ** 3)[:, None] * P[0] + (3 * (1 - t) ** 2 * t)[:, None] * P[1] + (3 * (1 - t) * t ** 2)[:, None] * P[2] + (t ** 3)[:, None] * P[3]
    tige = dessin(lambda g: g.line([(x * S, y * S) for x, y in C], fill=255, width=int(3.4 * S), joint='curve')); pose(im, a, rampe(.45 + brosse * .05, tons), tige)
    for i in range(n):
        u = .1 + .86 * i / max(1, n - 1); k = int(u * 59); d = C[min(59, k + 1)] - C[max(0, k - 1)]; g = math.atan2(d[1], d[0]); r = 1 - .38 * abs(u - .45)
        for s in ((cote[i % len(cote)],) if i < n - 1 else (0,)): feuille(im, a, C[k][0], C[k][1], g + s * ecart, lon * r, lar * r, tons)
def gemme(im, a, x, y, r, tons, or_, k=1.32):
    """Pierre taillée en losange, sertie."""
    los = lambda q, h=0: [(x, y - q * k - h), (x + q, y), (x, y + q * k + h), (x - q, y)]
    se = poly(los(r + 9, 3)); pose(im, a, np.broadcast_to(np.array([10, 22, 38.]), im.shape), np.clip(nd.gaussian_filter(se, 4) * .8, 0, .6) * (1 - se)); pose(im, a, rampe(.62 - (yy - y + xx - x) / r * .24 + grain * .03, or_), se); pose(im, a, np.broadcast_to(hexa(or_[0]) * .5, im.shape), poly(los(r + 2.5)))
    t = r * .5; hx, hy = r, r * k; N, Es, Su, O = (x, y - hy), (x + hx, y), (x, y + hy), (x - hx, y); n, e, s, o = (x, y - t * k), (x + t, y), (x, y + t * k), (x - t, y)
    for q, v in (([N, Es, e, n], .62), ([Es, Su, s, e], .2), ([Su, O, o, s], .4), ([O, N, n, o], .92), ([n, e, s, o], .74)): pose(im, a, rampe(np.full((ch, cw), v, np.float32) + grain * .02, tons), poly(q))
    pose(im, a, np.full((ch, cw, 3), 255, np.float32), poly([(x - t * .55, y - t * .5), (x - t * .05, y - t * k * .8), (x + t * .05, y - t * .35), (x - t * .3, y - t * .1)]) * .8)
miroir = lambda p: [(cw - x, y) for x, y in p]
def deux(im, a, pts, tons, *q, **k):
    rameau(im, a, pts, tons, *q, **k); c = k.pop('cote', (1, -1)); rameau(im, a, miroir(pts), tons, *q, cote=tuple(-v for v in c), **k)
BRONZE = ['#4a2f1c', '#7d5433', '#b07f51', '#d6ab7c', '#f0d7b2']; OR = ['#6b3f12', '#a86d22', '#dba443', '#f6d27c', '#fff3c9']; FEU = ['#6a2412', '#b25a1c', '#eca03c', '#ffd27a', '#fff6d2']; FANAL = ['#7a4a10', '#c4892a', '#f4c456', '#ffe79a', '#fffdea']; AUBE = ['#a03f63', '#e58a86', '#ffc98f', '#ffeec0', '#ffffff']
RUBIS = ['#4d0a18', '#97162c', '#d8323f', '#ff8a78', '#ffe0d2']; BRAISE = ['#5a1f06', '#a8450e', '#ee7f1f', '#ffc166', '#fff0c4']; SAPHIR = ['#0a2a63', '#1c5cb4', '#3f9ff0', '#9edcff', '#f0fbff']; OPALE = ['#7a4fa8', '#c77fc9', '#ffa9bd', '#ffe0c8', '#ffffff']
haut = MY + 12                                                                    # pointe du cadre
def cadre(n):
    im, a = np.zeros((ch, cw, 3), np.float32), np.zeros((ch, cw), np.float32); T = [BRONZE, OR, FEU, FANAL, AUBE][n - 1]; e = [11, 13, 14, 15, 16][n - 1]
    if n == 5:                                                                    # l'aube se lève derrière la pointe
        for i, g in enumerate(np.linspace(-math.pi * .93, -math.pi * .07, 13)):
            l = 126 if i % 2 == 0 else 92; r0, o = 52, .1; cx, cy = X0, haut + 26; pose(im, a, rampe(.95 - np.hypot(xx - cx, yy - cy) / 150 * .55, ['#d9775f', '#ffb870', '#ffe08f', '#fffbe8']), poly([(cx + math.cos(g - o) * r0, cy + math.sin(g - o) * r0), (cx + math.cos(g) * l, cy + math.sin(g) * l), (cx + math.cos(g + o) * r0, cy + math.sin(g + o) * r0)]))
    if n >= 4:                                                                    # deux rameaux couronnent la pointe
        deux(im, a, [(X0 - (20 if n == 4 else 58), haut + 14), (X0 - (78 if n == 4 else 100), haut - 34), (X0 - 150, haut - 4), (X0 - 214, haut + 44)], T, 9 if n == 5 else 7, 50, 20, cote=(1, -1))
    if n >= 3:                                                                    # et deux autres remontent de la plaque
        b = MY + H; deux(im, a, [(X0 - 70, b + 2), (MX + 60, b + 26), (MX - 8, b - 40), (MX + 2, b - (300 if n >= 4 else 215))], T, 13 if n >= 4 else 9, 46, 19, cote=(1, -1))
    lisere(im, a, din, e, T); inter = np.clip(din - e, 0, 1)
    d2 = yy - arc; fil = np.where(din > e - 1, d2, -99); lisere(im, a, fil, [4, 5, 6, 6, 7][n - 1], T, False)
    if n >= 2: lisere(im, a, din - e - 7, 3.2, T, False)
    if n >= 4:                                                                    # filet de pierre dans l'épaisseur du cadre
        k = np.clip(1.9 - np.abs(din - e / 2), 0, 1); pose(im, a, rampe(.55 + .3 * np.sin(xx / 37 + yy / 53), SAPHIR if n == 4 else OPALE), k * .95)
    if n >= 2: gemme(im, a, X0, haut + 4, [0, 0, 13, 19, 23, 27][n], [None, None, BRAISE, RUBIS, SAPHIR, OPALE][n], T)
    if n >= 3:                                                                    # une petite pierre au milieu de la plaque
        gemme(im, a, X0, MY + H - 9, [0, 0, 0, 9, 12, 14][n], {3: RUBIS, 4: SAPHIR, 5: OPALE}[n], T)
    if n >= 4:
        for s in (-1, 1): gemme(im, a, X0 + s * (W / 2 - 9), MY + 566 + 44, 9 if n == 4 else 11, SAPHIR if n == 4 else OPALE, T)
    Image.fromarray(np.dstack([np.clip(im, 0, 255), np.clip(a, 0, 1) * 255]).astype(np.uint8)).save(f'{L}/cadre-{n}.webp', quality=92, method=6, alpha_quality=95); print(n, (cw, ch), os.path.getsize(f'{L}/cadre-{n}.webp') // 1024, 'ko')
for n in range(1, 6): cadre(n)
