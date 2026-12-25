import sys, numpy as np; sys.path.insert(0, '/home/claude/horse'); import sdf
from skimage.measure import marching_cubes
def grid(fn, lo, hi, h):
    ax = [np.arange(l, u + h, h, np.float32) for l, u in zip(lo, hi)]; out = np.empty([len(a) for a in ax], np.float32)
    step = max(1, int(3e6 / (len(ax[0]) * len(ax[2]))))
    for j in range(0, len(ax[1]), step):
        p = np.stack(np.meshgrid(ax[0], ax[1][j:j + step], ax[2], indexing='ij'), -1); out[:, j:j + step] = fn(p)
    return out, ax
def mc(fn, lo, hi, h):
    v, ax = grid(fn, lo, hi, h); P, F, N, _ = marching_cubes(v, 0, spacing=(h, h, h)); return P + np.array(lo), F[:, ::-1]
LO, HI = (0.0, -0.01, -1.26), (0.36, 2.16, 1.60)
if __name__ == '__main__':
    import time; t = time.time(); h = float(sys.argv[1]) if len(sys.argv) > 1 else .012; P, F = mc(sdf.body, LO, HI, h); np.savez('/home/claude/horse/raw.npz', P=P, F=F); print(len(P), len(F), time.time() - t, P.min(0), P.max(0))
