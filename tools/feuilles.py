# Peint art3d/feuilles.webp, la planche des arbres dessinés (js/ui3d/bois.js), en gris : la couleur et les trois tons viennent du jeu.
# Moitié gauche : écailles de feuilles vues du dessus d'un bouquet (le centre est la cime). Droite : trois touffes pour les bords, puis l'écorce.
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
N, Z = 512, 3; S = N * Z; R = random.Random(11)
def leaf(d, x, y, l, w, a, g, k=1):
    """Une feuille ronde au bout pointu : une moitié claire, une moitié plus sombre."""
    ca, sa = math.cos(a), math.sin(a); P = lambda u, v: (x + ca * u * l - sa * v * w, y + sa * u * l + ca * v * w); T = [i / 14 for i in range(15)]; f = lambda t: math.sin(math.pi * t ** .8) ** .75 * .5 if 0 < t < 1 else 0
    for s, e in ((-1, 10), (1, -12)): d.polygon([P(t, f(t) * s) for t in T] + [P(1, 0), P(0, 0)], fill=(int(max(0, min(255, g + e))), 255))
def scales():
    im = Image.new('LA', (S, S), (110, 255)); d = ImageDraw.Draw(im); rings = 20
    for k in range(rings, -1, -1):
        r = (k + .2) / rings * .56; n = max(5, int(6.283 * r / .044)); o = R.random() * 6
        for j in range(n):
            a = o + j / n * 6.283 + R.uniform(-.09, .09); q = r + R.uniform(-.012, .012); leaf(d, S * (.5 + math.cos(a) * q), S * (.5 + math.sin(a) * q), S * R.uniform(.058, .072), S * R.uniform(.044, .054), a + R.uniform(-.3, .3), 128 + R.uniform(-46, 46))
    return im
def tuft(n, wide, long, seed):
    q = random.Random(seed); m = S // 2; im = Image.new('LA', (m, m), (128, 0)); d = ImageDraw.Draw(im); L = []
    for row, (cnt, reach) in enumerate(((n, 1.), (n - 1, .72), (n - 2, .42))):
        for j in range(cnt): t = (j + .5) / cnt * 2 - 1; L.append((row, t, reach * (1 - .3 * t * t) * q.uniform(.92, 1.06)))
    for row, t, reach in L:
        a = -math.pi / 2 + t * wide; r = m * long * reach * .62; x, y = m * (.5 + t * .1) + math.cos(a) * r * .72, m * .97 + math.sin(a) * r; leaf(d, x, y, m * .32, m * .24, a + q.uniform(-.16, .16), 128 + q.uniform(-40, 40))
    d.pieslice([m * .2, m * .66, m * .8, m * 1.3], 180, 360, fill=(118, 255)); return im
def bark():
    m = S // 2; im = Image.new('LA', (m, m), (128, 255)); d = ImageDraw.Draw(im)
    for _ in range(46):
        x, y, l, w, g = R.uniform(0, m), R.uniform(-.1, 1) * m, m * R.uniform(.16, .5), m * R.uniform(.012, .034), 128 + R.choice((-1, 1)) * R.uniform(14, 46); b = R.uniform(-.03, .03) * m
        for ox in (-m, 0, m): d.polygon([(x + ox, y), (x + ox + w + b, y + l * .4), (x + ox + w * .5, y + l), (x + ox - w * .5 + b, y + l * .5)], fill=(int(g), 255))
    return im
out = Image.new('LA', (N * 2, N), (128, 0)); parts = [(scales(), 0, 0, N), (tuft(6, 1.15, .78, 3), N, 0, N // 2), (tuft(5, .9, .86, 8), N + N // 2, 0, N // 2), (tuft(7, 1.35, .7, 21), N, N // 2, N // 2), (bark(), N + N // 2, N // 2, N // 2)]
for im, x, y, n in parts:
    L, A = im.split(); a = np.asarray(A).astype(float) / 255; l = np.asarray(L).astype(float); b = lambda v: np.asarray(Image.fromarray(v.clip(0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(14))).astype(float); w = b(a * 255) / 255
    l = l * a + (1 - a) * np.where(w > .02, b(l * a) / np.maximum(w, .02), 128); out.paste(Image.merge('LA', [Image.fromarray(l.clip(0, 255).astype('uint8')), A]).resize((n, n), Image.LANCZOS), (x, y))
out.convert('RGBA').save('art3d/feuilles.webp', quality=90, method=6)
