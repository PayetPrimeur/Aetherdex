# Peint art3d/feuillage.webp : quatre touches de feuillage en gris (la couleur vient du jeu). Haut : feuillu, sapin. Bas : saule, fleurs.
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
N, Z = 512, 3; S = N * Z; R = random.Random(7)
def feuille(im, x, y, l, w, a, g, pointe=.62, nerf=True):
    # Une feuille : deux moitiés de valeur différente, une nervure, un bout pointu
    d = ImageDraw.Draw(im); ca, sa = math.cos(a), math.sin(a); P = lambda u, v: (x + ca * u * l - sa * v * w, y + sa * u * l + ca * v * w); T = [i / 12 for i in range(13)]
    f = lambda t: (math.sin(math.pi * t ** pointe)) ** .85 * .5 if 0 < t < 1 else 0
    for s, k in ((-1, 1.0), (1, .84)): d.polygon([P(t, f(t) * s) for t in T] + [P(1, 0), P(0, 0)], fill=(int(min(255, g * k)), 255))
    if nerf: d.line([P(.04, 0), P(.9, 0)], fill=(int(min(255, g * 1.14)), 255), width=max(1, int(w * .05)))
def neuf(): return Image.new('LA', (S, S), (120, 0))
def feuillu():
    im = neuf(); L = []
    for i in range(150):
        r = math.sqrt(R.random()) * .33; a = R.random() * 6.283; L.append((r, a))
    L.sort(key=lambda q: -q[0] + R.random() * .1)
    for i, (r, a) in enumerate(L):
        k = i / len(L); x, y = S * (.5 + math.cos(a) * r), S * (.5 + math.sin(a) * r); g = 78 + 150 * k ** 1.15 + R.uniform(-22, 22) - 26 * (y / S - .5) * 2
        feuille(im, x, y, S * R.uniform(.12, .17), S * R.uniform(.062, .085), a + R.uniform(-.75, .75), g)
    return im
def sapin():
    im = neuf(); d = ImageDraw.Draw(im); tige = lambda t: (S * (.5 + .03 * math.sin(t * 3)), S * (.02 + .95 * t))
    for passe, (g0, ec) in enumerate([(86, 1.0), (140, .86), (196, .66)]):
        for i in range(30):
            t = .03 + .93 * i / 29; bx, by = tige(t); long = S * .44 * ec * (math.sin(math.pi * min(1, .16 + t * .9)) ** .7) * (1.04 - t * .62)
            for s in (-1, 1):
                a = math.pi / 2 - s * (1.12 - t * .45 + R.uniform(-.1, .1)); L = long * R.uniform(.82, 1.08); n = max(5, int(L / (S * .017)))
                for j in range(n):
                    u = j / n; x, y = bx + math.cos(a) * L * u, by + math.sin(a) * L * u + S * .05 * u * u
                    for q in (-1, 1): b = a + q * .62; l = S * .042 * (1 - u * .5); d.line([(x, y), (x + math.cos(b) * l, y + math.sin(b) * l)], fill=(int(max(40, min(255, g0 + 44 * u + R.uniform(-20, 20)))), 255), width=int(Z * 2.7))
    return im
def saule():
    im = neuf(); L = sorted([(R.random(), R.uniform(.1, .9)) for _ in range(13)])
    for k, x0 in L:
        long = R.uniform(.62, .96); n = 26
        for i in range(n):
            t = i / n; x = S * (x0 + .025 * math.sin(t * 4 + x0 * 20)); y = S * (.01 + long * t)
            for s in (-1, 1): feuille(im, x, y, S * .092 * (1 - t * .35), S * .024, math.pi / 2 - s * R.uniform(.3, .62), 96 + 110 * k + R.uniform(-18, 18) + 20 * t, nerf=False)
    return im
def fleurs():
    im = neuf(); d = ImageDraw.Draw(im); L = [(R.uniform(.12, .88), R.uniform(.12, .88)) for _ in range(90)]; L = [p for p in L if math.hypot(p[0] - .5, p[1] - .5) < .4]
    for i, (px, py) in enumerate(L):
        g = 150 + 95 * i / len(L); r = S * R.uniform(.04, .058); a0 = R.random() * 6
        for k in range(5): a = a0 + k * 1.2566; x, y = S * px + math.cos(a) * r * .62, S * py + math.sin(a) * r * .62; e = r * .56; d.ellipse([x - e, y - e, x + e, y + e], fill=(int(g - 12 * (k % 2)), 255))
        d.ellipse([S * px - r * .26, S * py - r * .26, S * px + r * .26, S * py + r * .26], fill=(255, 255))
    return im
out = Image.new('LA', (N * 2, N * 2), (120, 0))
for i, f in enumerate([feuillu, sapin, saule, fleurs]):
    im = f(); L, A = im.split(); a = np.asarray(A).astype(float) / 255; l = np.asarray(L).astype(float)
    # Le gris déborde sous la transparence : aucun liseré clair ni sombre au bord des feuilles
    big = np.asarray(Image.fromarray((l * a).astype('uint8')).filter(ImageFilter.GaussianBlur(18))).astype(float); w = np.asarray(Image.fromarray((a * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(18))).astype(float) / 255
    l = l * a + (1 - a) * np.where(w > .02, big / np.maximum(w, .02), 120); im = Image.merge('LA', [Image.fromarray(l.clip(0, 255).astype('uint8')), A]).resize((N, N), Image.LANCZOS); out.paste(im, ((i % 2) * N, (i // 2) * N))
out.convert('RGBA').save('art3d/feuillage.webp', quality=86, method=6)
