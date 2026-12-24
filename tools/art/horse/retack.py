# only the tack's bone weights again, after skin.py
import sys, numpy as np; sys.path.insert(0, '/home/claude/horse'); import rig; from scipy.spatial import cKDTree
D = '/home/claude/horse/'; t = np.load(D + 'tack.npz'); P, F, N, UV, E, C, T = [t[k] for k in 'P F N UV E C T'.split()]
q = np.load(D + 'half.npz'); V = q['V']; sw = [rig.ID[x[:-1] + {'L': 'R', 'R': 'L'}[x[-1]]] if x[-1] in 'LR' else rig.ID[x] for x in rig.N]; VV = np.concatenate([V, V * [-1, 1, 1]]); JJ = np.concatenate([q['J'], np.array(sw)[q['J']]]); WW = np.concatenate([q['W'], q['W']]); d, i = cKDTree(VV).query(P, k=4); w = 1 / (d + .004); w /= w.sum(1, keepdims=True); X = np.zeros((len(P), len(rig.N)))
for a in range(4):
    for b in range(4): np.add.at(X, (np.arange(len(P)), JJ[i[:, a], b]), w[:, a] * WW[i[:, a], b])
sad = (C == 0) & (P[:, 2] < .12) & (P[:, 1] > .9) & (np.abs(P[:, 2] + .24) < .36) | (C == 2); np.savez(D + 'tack_raw.npz', P=P); flank = (np.abs(P[:, 2] + .475) < .03) & (P[:, 1] < 1.24); girth = (np.abs(P[:, 2] + .005) < .075) & (P[:, 1] < 1.21) & (np.abs(P[:, 0]) < .335); sad &= ~flank & ~girth
X[sad] = 0; X[sad, rig.ID['back']] = 1; bl = C == 3; k = np.clip((P[:, 2] + .60) / .1, 0, 1) * np.clip((.12 - P[:, 2]) / .1, 0, 1); k = (np.clip(k, 0, 1) * bl)[:, None]; Z = np.zeros_like(X); Z[:, rig.ID['back']] = 1; X = X * (1 - k) + Z * k
o = np.argsort(-X, 1)[:, :4]; w = np.take_along_axis(X, o, 1); w /= w.sum(1, keepdims=True); print('tack', len(P), len(F), {int(c): int((C[F[:, 0]] == c).sum()) for c in np.unique(C)}); np.savez(D + 'tack.npz', P=P, F=F, N=N, UV=UV, E=E, C=C, T=T, J=o, W=w)

