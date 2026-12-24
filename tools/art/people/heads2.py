# registers a MakeHuman head (closed eyes) to the photo scan; saves the correspondence
import sys, numpy as np, pickle; from heads0 import V, F, U, glb
import mh; from scipy.interpolate import RBFInterpolator; from scipy.spatial import cKDTree; import scipy.sparse as sp, scipy.sparse.linalg as sl
from mathutils.bvhtree import BVHTree
def human(race='caucasian', closed=1.0, **k):
    ex = dict(k.pop('extra', {})); 
    if closed: ex[f'expression/units/{race}/eye-left-closure'] = closed; ex[f'expression/units/{race}/eye-right-closure'] = closed
    return mh.Human(race=race, extra=ex, **k)
B = human(gender=1.0, muscle=.5, weight=.5, height=.5); P0 = B.P[:13380].copy()
fv, fu = mh.faces(B.r); q = [(a, b) for a, b in zip(fv, fu) if max(a) < 13380]; fv = [a for a, b in q]; fu = [b for a, b in q]; UVM = B.r['uvs'].reshape(-1, 2)
eye = B.proxy('eyes_high-poly')[2]; eL, eR = [eye[eye[:, 0] * s > 0] for s in (1, -1)]; ec = lambda e: (e.min(0) + e.max(0)) / 2; print('mh eye', ec(eL), ec(eR), np.ptp(eL, 0) / 2)
hd = P0[:, 1] > ec(eL)[1] - 1.45; print('head verts', hd.sum(), P0[hd].min(0), P0[hd].max(0))
def pick(P, box, f): i = np.where((P >= np.array(box[0])).all(1) & (P <= np.array(box[1])).all(1))[0]; return i[np.argmax(f(P[i]))]
ey, ez = ec(eL)[1], ec(eL)[2]; X = 9
def lm(P, c, e, s):  # landmarks on a head whose eye height is e, scale s (eye-to-chin ~ 1)
    r = {}; mid = lambda y0, y1, f, w=.12: pick(P, ([c - w * s, e + y0 * s, -99], [c + w * s, e + y1 * s, 99]), f)
    r['nose'] = mid(-.6, -.1, lambda p: p[:, 2]); return r
if __name__ == '__main__':
    # profile of both along the middle, to place landmarks
    for nm, P, c in (('mh', P0[hd], 0.0), ('scan', V[V[:, 1] > -1.3], -.095)):
        m = np.abs(P[:, 0] - c) < (.05 if nm == 'mh' else .12); p = P[m]; p = p[p[:, 2] > (.3 if nm == 'mh' else .8)]; o = np.argsort(-p[:, 1]); p = p[o]; print(nm, len(p)); print(' '.join('%.2f:%.2f' % (a, b) for _, a, b in p[:: max(1, len(p) // 60)]))
