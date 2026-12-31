# Découpe l'interface peinte de Romain (tools/sources/interface-romain.png) en pièces pour le jeu : art/ui/hud-*.webp.
# Les masques (tools/sources/masques) viennent d'un détourage automatique ; on les complète ici (parchemin, plume, livre) et on efface les textes, que le jeu écrit lui-même.
import cv2, numpy as np
from PIL import Image
S = cv2.imread('tools/sources/interface-romain.png'); H, L = S.shape[:2]; K = 1.4
BOX = dict(portrait=(0, 0, 400, 185), quete=(0, 175, 365, 265), boussole=(715, 0, 941, 250), equipe=(0, 1295, 245, 1520), epee=(235, 1315, 415, 1515), lanterne=(415, 1265, 530, 1550), sphere=(530, 1350, 712, 1515), carnet=(722, 1325, 941, 1525), grande=(55, 375, 240, 475), petite=(225, 330, 320, 380))
hsv = cv2.cvtColor(S, cv2.COLOR_BGR2HSV); sat, val = hsv[..., 1].astype(int), hsv[..., 2].astype(int); light = ((sat < 75) & (val > 165)).astype('u1')
def full(k):
    x0, y0, x1, y1 = BOX[k]; m = np.zeros((H, L), 'f4'); m[y0:y1, x0:x1] = cv2.imread(f'tools/sources/masques/{k}.png', 0) / 255; return m
def poly(p, soft=0.8):
    m = np.zeros((H, L), 'u1'); cv2.fillPoly(m, [np.array(p, 'i4')], 255, cv2.LINE_AA); return cv2.GaussianBlur(m, (0, 0), soft).astype('f4') / 255
def firm(m, a, b): return np.clip((m - a) / (b - a), 0, 1)
def biggest(m, n=1):
    c, lab, st, _ = cv2.connectedComponentsWithStats((m > .35).astype('u1')); o = np.argsort(-st[1:, 4])[:n] + 1; return m * cv2.dilate(np.isin(lab, o).astype('u1'), np.ones((3, 3)))
soft = lambda m, s=.7: cv2.GaussianBlur(m.astype('f4'), (0, 0), s)
def fill_close(m, r): return cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r, r)))
def save(name, m, box, img=S):
    x0, y0, x1, y1 = box; a = np.clip(m[y0:y1, x0:x1], 0, 1); c = img[y0:y1, x0:x1].astype('f4')
    # la couleur du bord vient de l'intérieur : pas de liseré vert de la forêt
    core = (a > .92).astype('f4'); w = core.copy(); col = c * core[..., None]
    for s in (1.2, 3, 7): b = cv2.GaussianBlur(core, (0, 0), s); cc = cv2.GaussianBlur(c * core[..., None], (0, 0), s); need = (w < .5) & (b > .004); col[need] = cc[need] / b[need][:, None]; w[need] = 1
    n = (round((x1 - x0) * K), round((y1 - y0) * K)); col = cv2.resize(col, n, interpolation=cv2.INTER_LANCZOS4); a = cv2.resize(a, n, interpolation=cv2.INTER_CUBIC); col = col * 1.45 - cv2.GaussianBlur(col, (0, 0), 1.5) * .45
    out = np.dstack([np.clip(col[..., ::-1], 0, 255), np.clip(a, 0, 1) * 255]).astype('u1'); Image.fromarray(out).save(f'art/ui/hud-{name}.webp', quality=90, method=6); print(name, n)
def erase(img, boxes, r=5):
    m = np.zeros((H, L), 'u1')
    for x0, y0, x1, y1, dark in boxes:
        v = val[y0:y1, x0:x1]; m[y0:y1, x0:x1] = cv2.dilate(((v < 165) if dark else (v > 112) & (sat[y0:y1, x0:x1] < 150)).astype('u1'), np.ones((7, 7)))
    return cv2.inpaint(img, m, r, cv2.INPAINT_TELEA)

PARCH = [(37, 42), (62, 35), (80, 22), (105, 10), (130, 5), (150, 11), (170, 12), (181, 25), (195, 28), (202, 39), (216, 42), (206, 58), (201, 87), (196, 125), (190, 145), (178, 154), (156, 168), (122, 176), (92, 168), (64, 167), (42, 174), (26, 184), (24, 167), (17, 133), (15, 95), (26, 78), (38, 56)]
near = cv2.dilate(poly(PARCH), np.ones((7, 7))) > .5; inside = cv2.erode(poly(PARCH, .5), np.ones((9, 9))) > .5
p = np.maximum(np.where(near, fill_close((light.astype(bool) | inside).astype('u1'), 5), 0), 0).astype('f4'); band = full('portrait'); band[:, :176] = 0; band[:88] = 0
save('portrait', np.maximum(soft(biggest(p)), firm(band, .25, .75)), (8, 0, 392, 190))

RIB = [(12, 214), (20, 200), (36, 190), (62, 187), (130, 189), (210, 187), (270, 187), (305, 191), (328, 199), (341, 208), (336, 224), (331, 244), (322, 253), (305, 257), (296, 255), (300, 246), (306, 236), (280, 235), (240, 238), (150, 246), (80, 245), (40, 248), (28, 241), (18, 230)]
clean = erase(S, [(92, 198, 256, 238, False)], 9); clean[200:236, 90:258] = cv2.GaussianBlur(clean, (0, 0), 3)[200:236, 90:258]
save('quete', poly(RIB), (8, 183, 346, 261), clean)

b = firm(full('boussole'), .4, .85); yy, xx = np.mgrid[0:H, 0:L]; m = biggest(b) > .5; row = np.where(m[160, 715:941])[0] + 715; cols = np.where(m[45:205, :].any(1))[0]; cx, r = 833.5, 89.5; cy = 124.5
save('boussole', b * np.clip(np.hypot(xx - cx, yy - cy) - r + .5, 0, 1), (715, 4, 941, 244)); print('anneau', row.min(), row.max())

obj = {'equipe': firm(full('equipe'), .12, .4) * (1 - poly([(0, 1480), (22, 1462), (44, 1474), (46, 1484), (70, 1503), (130, 1493), (150, 1493), (170, 1507), (192, 1506), (212, 1492), (236, 1486), (245, 1486), (245, 1520), (0, 1520)], .6)), 'epee': firm(full('epee'), .35, .75), 'lanterne': full('lanterne'), 'sphere': firm(full('sphere'), .4, .8), 'carnet': full('carnet')}
gold = ((sat > 60) & (val > 125) & (hsv[..., 0] < 32)).astype('f4'); up = np.zeros((H, L), 'f4'); up[1274:1346, 428:516] = gold[1274:1346, 428:516]; obj['lanterne'] = np.maximum(firm(obj['lanterne'], .4, .8), soft(biggest(up, 6)))
fe = np.zeros((H, L), 'f4'); fe[1328:1452, 826:934] = light[1328:1452, 826:934]; hull = poly([(832, 1452), (828, 1400), (850, 1360), (890, 1335), (932, 1334), (916, 1362), (895, 1392), (872, 1410), (858, 1445)], .5) > .5
book = poly([(768, 1348), (862, 1352), (878, 1420), (872, 1432), (862, 1502), (772, 1510), (742, 1490), (737, 1462), (756, 1400)], .6); obj['carnet'][1509:] = 0; obj['lanterne'][:, 514:] = 0; obj['carnet'] = np.maximum.reduce([firm(obj['carnet'], .4, .8), soft(biggest(fe * hull)), book * (firm(obj['carnet'], .08, .3))])
PAGE = [(0, 1480), (22, 1466), (45, 1474), (110, 1452), (235, 1441), (290, 1438), (350, 1437), (400, 1449), (432, 1462), (450, 1476), (500, 1476), (515, 1463), (545, 1450), (620, 1446), (690, 1451), (715, 1443), (740, 1440), (880, 1441), (915, 1441), (922, 1454), (941, 1466), (941, 1651), (800, 1636), (700, 1623), (600, 1614), (549, 1615), (558, 1650), (530, 1640), (511, 1658), (505, 1632), (480, 1634), (432, 1634), (380, 1618), (300, 1613), (200, 1620), (100, 1633), (0, 1650)]
page = poly(PAGE); blank = erase(S, [(82, 1503, 198, 1553, True), (258, 1508, 400, 1546, True), (554, 1508, 700, 1553, True), (764, 1507, 866, 1550, True)])
save('livre', np.maximum.reduce([page, *obj.values()]), (0, 1270, 941, 1660), blank)
for k, m in obj.items(): save(k, m, BOX[k] if k != 'lanterne' else (415, 1265, 530, 1550), blank)
for k in ('grande', 'petite'): save(k, firm(full(k), .35, .75), BOX[k])

# Matières des menus, tirées des mêmes pièces : ruban (boutons, titres), feuille (panneaux), jeton (boutons ronds)
rng = np.random.default_rng(4)
def noise(h, w, s): n = cv2.GaussianBlur(rng.normal(size=(h, w)).astype('f4'), (0, 0), s); return (n - n.mean()) / n.std()
q = np.asarray(Image.open('art/ui/hud-quete.webp')).copy(); cap = q[:, 0:44]; body = q[:, 170:330]
rows = np.where(body[..., 3].mean(1) > 128)[0]; a, z = rows[0], rows[-1] + 1; h = 96
strip = cv2.resize(q[a:z, 175:325], (200, h - 8), interpolation=cv2.INTER_CUBIC).astype('f4'); mid = strip[:, :, :3].copy(); mid = cv2.GaussianBlur(mid, (0, 0), 1.2)
W2 = 320; ru = np.zeros((h * 2, W2 * 2, 4), 'f4'); tex = cv2.resize(mid[10:-10], (W2 * 2, h * 2)); ru[..., :3] = tex
yy2, xx2 = np.mgrid[0:h * 2, 0:W2 * 2]; X = (xx2 - W2) / W2; Y = (yy2 - h) / h; edge = 0.95 - 0.02 * np.sin(X * 5) ; d = np.maximum(np.abs(Y) - edge + 0.05, 0); hw = W2 - 8; r2 = h - 10
def pill(e): qx = np.maximum(np.abs(xx2 - W2) - (hw - 46 - e), 0); qy = np.maximum(np.abs(yy2 - h) - (r2 - 46 - e), 0); return 46 - np.hypot(qx, qy)
dist = pill(0) + noise(h * 2, W2 * 2, 14) * .9; ru[..., 3] = np.clip(dist, 0, 1) * 255
gold = np.array([226, 176, 104], 'f4') + noise(h * 2, W2 * 2, 9)[..., None] * 14; line = np.clip(1 - np.abs(dist - 5) / 2.6, 0, 1)[..., None]; ru[..., :3] = ru[..., :3] * (1 - .28 * np.clip(Y, 0, 1)[..., None]) + 10 * np.clip(-Y, 0, 1)[..., None]; ru[..., :3] = ru[..., :3] * (1 - line) + gold * line
Image.fromarray(np.clip(ru, 0, 255).astype('u1')).resize((W2, h), Image.LANCZOS).save('art/ui/hud-ruban.webp', quality=92, method=6)
page_tex = cv2.cvtColor(blank, cv2.COLOR_BGR2RGB)[1512:1552, 560:760].astype('f4').mean((0, 1)); n = 720
def paper(n, m, tear): t = np.ones((m, n, 3), 'f4') * page_tex + (noise(m, n, 26) * 3.2 + noise(m, n, 5) * 1.5 + noise(m, n, 1.2) * .8)[..., None] * np.array([1, 1, .9]); return t
sh = paper(n, n, 1); gx = np.minimum(np.mgrid[0:n, 0:n][1], n - 1 - np.mgrid[0:n, 0:n][1]); gy = np.minimum(np.mgrid[0:n, 0:n][0], n - 1 - np.mgrid[0:n, 0:n][0]); e = np.minimum(gx, gy).astype('f4'); cor = np.minimum(np.hypot(np.maximum(60 - gx, 0), np.maximum(60 - gy, 0)), 200); e = np.where((gx < 60) & (gy < 60), 60 - cor, e)
wob = noise(n, n, 22) * 3.2 + noise(n, n, 6) * 1.7; e2 = e - 12 + wob; al = np.clip(e2, 0, 1); rim = np.clip(1 - np.abs(e2 - 3) / 4, 0, 1)[..., None]; sh = sh * (1 - .16 * np.clip(1 - e2 / 26, 0, 1)[..., None] * np.array([.6, .9, 1.3])); sh = sh * (1 - rim * .55) + np.array([250, 240, 220]) * rim * .55
pen = np.clip(1 - np.abs(e - 34 + noise(n, n, 60) * 1.4) / 1.5, 0, 1) * np.clip(.55 + noise(n, n, 18) * .5, 0, 1); sh = sh * (1 - pen[..., None] * .8) + np.array([214, 160, 92]) * pen[..., None] * .8
Image.fromarray(np.dstack([np.clip(sh, 0, 255), al * 255]).astype('u1')).resize((480, 480), Image.LANCZOS).save('art/ui/hud-feuille.webp', quality=88, method=6)
n = 200; t = paper(n, n, 1); yy3, xx3 = np.mgrid[0:n, 0:n]; r3 = 92 - np.hypot(xx3 - 100, yy3 - 100) + noise(n, n, 9) * .8; g1 = np.clip(1 - np.abs(r3 - 6) / 4.2, 0, 1)[..., None]; g2 = np.clip(1 - np.abs(r3 - 15) / 1.4, 0, 1)[..., None] * .7; lum = (np.clip((100 - yy3) / 100, -1, 1) * 26)[..., None]
t = t * (1 - g2) + np.array([214, 160, 92]) * g2; t = t * (1 - g1) + (np.array([196, 142, 82]) + lum * 1.6) * g1; Image.fromarray(np.dstack([np.clip(t, 0, 255), np.clip(r3, 0, 1) * 255]).astype('u1')).resize((132, 132), Image.LANCZOS).save('art/ui/hud-jeton.webp', quality=92, method=6)

# Le portrait du héros prend la tête et les couleurs de l'écran de chargement : cheveux bruns, capuche ardoise (Romain, 31 déc.)
def portrait(f='art/ui/hud-portrait.webp'):
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    v = np.asarray(Image.open(f).convert('RGBA')).astype(float) / 255; L = v[..., :3] @ [.3, .59, .11]; m = v[..., :3].max(-1); sat = (m - v[..., :3].min(-1)) / (m + 1e-6); y = np.mgrid[0:L.shape[0], 0:L.shape[1]][0] / L.shape[0]
    hair = (ss(.42, .2, L) * (y < .68))[..., None]; hood = (ss(0, .06, v[..., 2] - v[..., 0]) * ss(.12, .3, sat))[..., None] * (1 - hair); l = L[..., None]; c = v[..., :3]
    c = c * (1 - hood) + np.clip(l * [1.07, 1.13, 1.22] + .02, 0, 1) * hood; c = c * (1 - hair) + np.clip(l * [1.5, 1.08, .82] + [.05, .028, .016], 0, 1) * hair
    Image.fromarray((np.dstack([np.clip(c, 0, 1), v[..., 3]]) * 255).round().astype('u1')).save(f, quality=92, method=6)
portrait()
