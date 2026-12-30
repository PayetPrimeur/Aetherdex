# Le Hameau (image de Romain du 30 déc., tools/sources/hameau-romain.png) découpé en couches : le fond sans aucun texte, et les sept lieux détourés.
# Les textes, les boutons et les effets sont de vrais éléments, posés par js/ui/hameau-view.js. Demande Pillow, numpy et opencv.
import json, os
import cv2, numpy as np
im = cv2.imread('tools/sources/hameau-romain.png')[..., :3]; H, W = im.shape[:2]; HAUT, BAS = 150, 130; os.makedirs('art/hameau', exist_ok=True)
# Textes et boutons dessinés : effacés, la peinture sombre se referme dessus
m = np.zeros((H, W), 'uint8'); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
for x0, y0, x1, y1 in [(280, 26, 672, 96), (22, 22, 90, 80), (862, 22, 922, 82), (122, 418, 258, 470), (628, 519, 872, 570), (370, 917, 512, 966), (122, 1064, 252, 1114), (614, 1066, 882, 1112), (108, 1488, 300, 1538), (626, 1490, 862, 1538)]:
    b = hsv[y0:y1, x0:x1]; m[y0:y1, x0:x1] = np.where((b[..., 2] > 88) & ((b[..., 1] < 105) | (y0 < 30) & (b[..., 0] < 24)), 255, 0)
m = cv2.dilate(m, np.ones((7, 7), 'uint8')); im = cv2.inpaint(im, m, 7, cv2.INPAINT_TELEA)
im[1106:1121, 150:238] = im[466:481, 150:238]                                      # l'ornement du Camp, repris de celui des Échos
# Prolongé en haut (feuillage en miroir) et en bas (la couverture du livre), pour les téléphones plus hauts que l'image
nuit = np.array([58, 38, 16], 'f4'); haut = im[4:4 + HAUT][::-1].astype('f4'); haut = cv2.GaussianBlur(haut, (7, 7), 0); k = np.linspace(1, 0, HAUT)[:, None, None] ** .45; haut = haut * (1 - k) + nuit * k
bas = np.repeat(im[-3:-2].astype('f4'), BAS, 0); bas = cv2.GaussianBlur(bas, (61, 1), 0); k = np.linspace(0, 1, BAS)[:, None, None] ** .3; bas = bas * (1 - k) + nuit * k
tout = np.vstack([haut, im.astype('f4'), bas]).clip(0, 255).astype('uint8')
cv2.imwrite('art/hameau/fond.webp', tout, [cv2.IMWRITE_WEBP_QUALITY, 88])
LIEUX = {'echos': [(0, 88), (300, 70), (520, 92), (505, 250), (430, 300), (330, 420), (300, 500), (0, 500)], 'equipement': [(590, 150), (941, 110), (941, 590), (610, 590), (540, 510), (505, 400)],
         'runes': [(441, 468), (560, 500), (640, 610), (640, 760), (580, 900), (520, 985), (360, 985), (290, 880), (242, 760), (250, 610), (330, 500)], 'camp': [(0, 640), (110, 650), (262, 770), (290, 900), (356, 1000), (356, 1130), (0, 1130)],
         'recompenses': [(655, 690), (941, 650), (941, 1135), (590, 1135), (560, 1010), (600, 850)], 'boutique': [(0, 1140), (110, 1118), (420, 1200), (440, 1420), (425, 1555), (0, 1555)], 'evenements': [(560, 1150), (941, 1145), (941, 1560), (600, 1560), (500, 1490), (470, 1330)]}
out = {}
for k, p in LIEUX.items():
    a = np.zeros(tout.shape[:2], 'uint8'); cv2.fillPoly(a, [np.array(p) + (0, HAUT)], 255); a = cv2.GaussianBlur(cv2.erode(a, np.ones((9, 9), 'uint8')), (25, 25), 0)
    xs, ys = [q[0] for q in p], [q[1] + HAUT for q in p]; x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); cv2.imwrite(f'art/hameau/{k}.webp', np.dstack([tout, a])[y0:y1, x0:x1], [cv2.IMWRITE_WEBP_QUALITY, 86])
    out[k] = {'x': x0, 'y': y0, 'l': x1 - x0, 'h': y1 - y0, 'forme': [[round((a_ - x0) / (x1 - x0) * 100), round((b_ + HAUT - y0) / (y1 - y0) * 100)] for a_, b_ in p]}
open('js/data/hameau.js', 'w').write('// Écrit par tools/hameau.py : le Hameau peint, en points de l\'image. haut : ce qui a été ajouté au-dessus. forme : contour touchable de chaque lieu, en % de sa case.\nexport const SCENE = ' + json.dumps({'l': W, 'h': H, 'haut': HAUT, 'bas': BAS}) + ';\nexport const LIEUX = ' + json.dumps(out) + ';\n')
