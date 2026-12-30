# Allège les arbres de art3d/nature.bin : troncs simplifiés (même silhouette) et feuillages de fond, noms « f_… » (moins de touffes, plus larges).
# À lancer une seule fois sur le fichier d'origine (il s'arrête s'il est déjà allégé). Demande numpy, scipy et fast_simplification.
import gzip, json, struct, numpy as np, fast_simplification as fs
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
F = 'art3d/nature.bin'; raw = open(F, 'rb').read(); packed = raw[:2] == b'\x1f\x8b'; d = gzip.decompress(raw) if packed else raw
n = struct.unpack('<I', d[:4])[0]; head = json.loads(d[4:4 + n]); at = 4 + n; parts = head if isinstance(head, list) else head['p']
assert not any(p['n'].startswith('f_') for p in parts), 'déjà allégé'
A = lambda p, k, t, m: np.frombuffer(d, t, m, at + p[k])
def read(p):
    v = p['v']; return dict(P=A(p, 'p', '<u2', v * 3).reshape(-1, 3) / 65535 * p['s'] + np.array(p['lo']), N=A(p, 'o', 'i1', v * 3).reshape(-1, 3), U=A(p, 'u', '<f2', v * 2).reshape(-1, 2), K=A(p, 'k', 'u1', v) if 'k' in p else None, X=A(p, 'x', '<u2', p['c']).reshape(-1, 3))
out = bytearray(); new = []
def put(a):
    while len(out) % 4: out.append(0)
    o = len(out); out.extend(a.tobytes()); return o
def write(p, g, name=None):
    lo = g['P'].min(0); s = float((g['P'].max(0) - lo).max()) or 1; q = dict(n=name or p['n'], m=p['m'], v=len(g['P']), c=int(g['X'].size), lo=[round(float(x), 5) for x in lo], s=round(s, 5))
    for k in p: q.setdefault(k, p[k])
    q['p'] = put(np.clip(np.round((g['P'] - lo) / s * 65535), 0, 65535).astype('<u2')); q['o'] = put(g['N'].astype('i1')); q['u'] = put(g['U'].astype('<f2')); q['x'] = put(g['X'].astype('<u2'))
    if g['K'] is not None: q['k'] = put(g['K'].astype('u1'))
    new.append(q)
def trunk(g, faces):
    """Le bois est soudé, simplifié, puis chaque nouveau triangle reprend l'écorce du triangle d'origine le plus proche."""
    P, inv = np.unique(np.round(g['P'], 4), axis=0, return_inverse=True); T = inv.reshape(-1)[g['X']]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    v, f = fs.simplify(P.astype('f4'), T.astype('i4'), target_reduction=max(0, 1 - faces / len(T)), agg=4)
    tri = g['P'][g['X']]; cen = cKDTree(tri.mean(1)); _, k = cen.query(v[f].mean(1)); a, b, c = tri[k, 0], tri[k, 1], tri[k, 2]; uv = g['U'][g['X'][k]].astype('f8'); near = cKDTree(g['P']).query(v)[1]
    e0, e1 = b - a, c - a; d00, d01, d11 = (e0 * e0).sum(1), (e0 * e1).sum(1), (e1 * e1).sum(1); den = d00 * d11 - d01 ** 2; den[abs(den) < 1e-12] = 1e-12; pos, nor, tex, col = [], [], [], []
    for j in range(3):
        w = v[f[:, j]] - a; d20, d21 = (w * e0).sum(1), (w * e1).sum(1); s, t = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den; s, t = np.clip(s, -3, 4), np.clip(t, -3, 4)
        pos.append(v[f[:, j]]); tex.append(uv[:, 0] + (uv[:, 1] - uv[:, 0]) * s[:, None] + (uv[:, 2] - uv[:, 0]) * t[:, None]); nor.append(g['N'][near[f[:, j]]]); col.append(near[f[:, j]])
    r = lambda l: np.stack(l, 1).reshape(-1, np.array(l[0]).shape[-1] if np.array(l[0]).ndim > 1 else 1); K = None if g['K'] is None else g['K'][np.stack(col, 1).reshape(-1)]
    pos, nor, tex = r(pos), r(nor), r(tex); _, first, inv = np.unique(np.round(np.hstack([pos, tex]), 2), axis=0, return_index=True, return_inverse=True); return dict(P=pos[first], N=nor[first], U=tex[first], K=None if K is None else K[first], X=inv.reshape(-1, 3))
def far(g, keep=0.42, grow=1.42):
    """Une touffe sur deux et demie, agrandie autour de son centre."""
    m = len(g['P']); X = g['X']; _, lab = connected_components(coo_matrix((np.ones(X.size), (X.reshape(-1), np.roll(X, 1, 1).reshape(-1))), shape=(m, m)), directed=False); ids = np.unique(lab); hold = np.random.default_rng(5).random(ids.max() + 1) < keep
    P = g['P'].copy(); c = np.zeros((ids.max() + 1, 3)); np.add.at(c, lab, P); c /= np.bincount(lab)[:, None]; P = c[lab] + (P - c[lab]) * grow; use = np.where(hold[lab])[0]; back = -np.ones(m, int); back[use] = np.arange(len(use)); X = back[X[hold[lab[X[:, 0]]]]]
    return dict(P=P[use], N=g['N'][use], U=g['U'][use], K=None if g['K'] is None else g['K'][use], X=X)
for p in parts:
    g = read(p)
    if 'Tree' in p['n'] or 'Pine' in p['n']:
        if p['m'].startswith('Bark'):
            k = trunk(g, 900 if p['n'].startswith('Twisted') else 620); print(p['n'], 'tronc', len(g['X']), '→', len(k['X'])); write(p, k); continue
        k = far(g); print(p['n'], 'feuilles de fond', len(g['X']), '→', len(k['X'])); write(p, g); write(p, k, 'f_' + p['n']); continue
    if p['n'].startswith('RockPath') or p['n'].startswith('Mushroom_Laet'): k = trunk(g, 560); print(p['n'], len(g['X']), '→', len(k['X'])); g = k
    write(p, g)
if isinstance(head, list): head = new
else: head['p'] = new
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); z = struct.pack('<I', len(j)) + j + bytes(out); open(F, 'wb').write(gzip.compress(z, 9, mtime=0) if packed else z); print(len(raw) // 1024, 'Ko →', len(open(F, 'rb').read()) // 1024, 'Ko')
