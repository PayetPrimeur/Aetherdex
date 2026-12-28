# Peint le nuage des bulles (art/ui/nuage.webp) : volutes inégales, bords qui s'effilochent, dessous ombré. Il est étiré en neuf morceaux par le CSS (--cloud).
import os
import numpy as np
from PIL import Image, ImageFilter
K = 3; W, H = 440 * K, 260 * K; rng = np.random.default_rng(12)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32) / K
def bruit(p, s):
    g = np.random.default_rng(s).random((int(260 / p) + 3, int(440 / p) + 3)).astype(np.float32); im = Image.fromarray((g * 255).astype('uint8')).resize((int(g.shape[1] * p * K), int(g.shape[0] * p * K)), Image.BICUBIC)
    return np.asarray(im)[:H, :W].astype(np.float32) / 255 - .5
n = bruit(26, 1) * 1.0 + bruit(11, 2) * .55 + bruit(5, 3) * .28
wx, wy = xx + (bruit(30, 4) + bruit(12, 5) * .5) * 16, yy + (bruit(30, 6) + bruit(12, 7) * .5) * 14
L, R, T, B = 58, 382, 62, 200
P = []                                                      # (x, y, rx, ry), de l'arrière vers l'avant
for x, y, r in [(122, 70, 40), (180, 52, 48), (250, 62, 42), (305, 66, 36), (350, 84, 36), (78, 100, 38), (388, 122, 36), (52, 142, 32), (396, 162, 28), (70, 178, 34), (366, 186, 36), (120, 194, 36), (170, 200, 34), (222, 203, 38), (276, 201, 34), (324, 198, 36)]: P.append((x, y, r * 1.12, r))
col = np.ones((H, W, 3), np.float32) * np.array([226, 228, 250.], np.float32); al = np.zeros((H, W), np.float32)
haut, bas = np.array([255, 255, 255.]), np.array([164, 170, 226.])
def couche(d, t, douceur):                                  # d : distance au bord (positif dedans) ; t : lumière 0 à 1
    global col, al
    a = np.clip((d + n * 7) / douceur + .35, 0, 1); a = a * a * (3 - 2 * a); c = bas + (haut - bas) * np.clip(t, 0, 1)[..., None]
    col = col * (1 - a[..., None]) + c * a[..., None]; al = al + a * (1 - al)
for x, y, rx, ry in P:
    u, v = (wx - x) / rx, (wy - y) / ry; q = np.sqrt(u * u + v * v)
    couche((1 - q) * min(rx, ry), 0.80 - v * .5 - u * .2 + n * .22 + (.12 if y < 130 else -.12), 7)
dx, dy = np.maximum(np.maximum(L + 30 - wx, wx - R + 30), 0), np.maximum(np.maximum(T + 34 - wy, wy - B + 34), 0)
couche(38 - np.sqrt(dx * dx + dy * dy), .98 - np.clip((yy - 150) / 90, 0, 1) * .2 + n * .05, 26)                     # cœur clair et calme : le texte s'y lit
for x, y, r in [(30, 98, 6), (416, 88, 6)]: couche((1 - np.hypot((wx - x) / 2.2, wy - y) / r) * r, .8 + n * .3, 6)
al *= np.clip(np.minimum(np.minimum(xx, 440 - xx), np.minimum(yy, 260 - yy)) / 6, 0, 1)
im = Image.fromarray(np.dstack([col.clip(0, 255), al * 255]).astype('uint8')).resize((880, 520), Image.LANCZOS); os.makedirs('art/ui', exist_ok=True); im.save('art/ui/nuage.webp', quality=88); print(os.path.getsize('art/ui/nuage.webp'))
