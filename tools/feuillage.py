# Peint art3d/feuillage.webp : quatre touches de feuillage en gris (la couleur vient du jeu). Haut : feuillu, sapin. Bas : saule, fleurs.
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
N, Z = 512, 3; S = N * Z; R = random.Random(7)
def feuille(im, x, y, l, w, a, g, pointe=.62, nerf=True):
    # Une feuille : deux moitiés de valeur différente, une nervure, un bout pointu
    d = ImageDraw.Draw(im); ca, sa = math.cos(a), math.sin(a); P = lambda u, v: (x + ca * u * l - sa * v * w, y + sa * u * l + ca * v * w); T = [i / 12 for i in range(13)]
    f = lambda t: (math.sin(math.pi * t ** pointe)) ** .85 * .5 if 0 < t < 1 else 0
    for s, k in ((-1, 1.0), (1, .93)): d.polygon([P(t, f(t) * s) for t in T] + [P(1, 0), P(0, 0)], fill=(int(min(255, g * k)), 255))
    if nerf: d.line([P(.04, 0), P(.9, 0)], fill=(int(min(255, g * 1.14)), 255), width=max(1, int(w * .05)))
def neuf(): return Image.new('LA', (S, S), (120, 0))
def feuillu():
    # Beaucoup de petites feuilles rondes, presque de la même valeur : on lit une masse, pas des feuilles
    im = neuf(); L = []
    for i in range(620):
        r = math.sqrt(R.random()) * .4; a = R.random() * 6.283; L.append((r * (1 + .13 * math.sin(a * 5 + 1) + .07 * math.sin(a * 9)), a))
    L.sort(key=lambda q: -q[0] + R.random() * .22)
    for i, (r, a) in enumerate(L):
        x, y = S * (.5 + math.cos(a) * r), S * (.5 + math.sin(a) * r); g = 150 + 46 * i / len(L) - 34 * (y / S - .5) - 22 * (x / S - .5) + R.uniform(-9, 9)
        feuille(im, x, y, S * R.uniform(.052, .078), S * R.uniform(.036, .05), a + R.uniform(-1.1, 1.1), g, pointe=.8, nerf=False)
    return im
def sapin():
    im = neuf(); d = ImageDraw.Draw(im); tige = lambda t: (S * (.5 + .03 * math.sin(t * 3)), S * (.02 + .95 * t))
    for passe, (g0, ec) in enumerate([(140, 1.0), (166, .86), (192, .66)]):
        for i in range(30):
            t = .03 + .93 * i / 29; bx, by = tige(t); long = S * .44 * ec * (math.sin(math.pi * min(1, .16 + t * .9)) ** .7) * (1.04 - t * .62)
            for s in (-1, 1):
                a = math.pi / 2 - s * (1.12 - t * .45 + R.uniform(-.1, .1)); L = long * R.uniform(.82, 1.08); n = max(5, int(L / (S * .017)))
                for j in range(n):
                    u = j / n; x, y = bx + math.cos(a) * L * u, by + math.sin(a) * L * u + S * .05 * u * u
                    for q in (-1, 1): b = a + q * .62; l = S * .042 * (1 - u * .5); d.line([(x, y), (x + math.cos(b) * l, y + math.sin(b) * l)], fill=(int(max(40, min(255, g0 + 22 * u + R.uniform(-8, 8)))), 255), width=int(Z * 3.4))
    return im
def saule():
    im = neuf(); L = sorted([(R.random(), R.uniform(.08, .92)) for _ in range(30)])
    for k, x0 in L:
        long = R.uniform(.5, .97) * (1 - abs(x0 - .5) * .35); n = 34; ph = x0 * 20
        for i in range(n):
            t = i / n; x = S * (x0 + .03 * math.sin(t * 3.5 + ph) * t); y = S * (.01 + long * t)
            for s in (-1, 1): feuille(im, x, y, S * .055 * (1 - t * .45), S * .017, math.pi / 2 - s * R.uniform(.35, .7), 146 + 42 * k + R.uniform(-8, 8) + 12 * t, nerf=False)
    return im
def fleurs():
    im = neuf(); d = ImageDraw.Draw(im); L = [(R.uniform(.12, .88), R.uniform(.12, .88)) for _ in range(90)]; L = [p for p in L if math.hypot(p[0] - .5, p[1] - .5) < .4]
    for i, (px, py) in enumerate(L):
        g = 176 + 60 * i / len(L); r = S * R.uniform(.04, .058); a0 = R.random() * 6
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
