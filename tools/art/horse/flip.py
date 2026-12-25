# which skin triangles fold over in each pose of each gait
import json, sys, numpy as np; sys.path.insert(0, '/home/claude/horse'); import rig
q = np.load('/home/claude/horse/half.npz'); V, F, N, J, W = [q[k] for k in 'V F N J W'.split()]; cl = json.load(open('/home/claude/horse/clips.json')); n = len(rig.N)
def fk(rx):
    M = [None] * n; O = np.zeros((n, 3)); R = np.zeros((n, 3, 3))
    for b in range(n):
        c, s = np.cos(rx[b]), np.sin(rx[b]); L = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); p = rig.PAR[b]
        if p < 0: R[b] = L; O[b] = rig.POS[b]
        else: R[b] = R[p] @ L; O[b] = O[p] + R[p] @ (rig.POS[b] - rig.POS[p])
    return R, O
fnorm = lambda P: np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
A = fnorm(V); lA = np.linalg.norm(A, axis=1); bad = np.zeros(len(F), int); rep = {}
for k, c in cl.items():
    for i in range(c['n']):
        rx = np.zeros(n)
        for b, v in c['a'].items(): rx[rig.ID[b]] = np.radians(v[i])
        R, O = fk(rx); P = sum(W[:, a:a + 1] * (np.einsum('nij,nj->ni', R[J[:, a]], V - rig.POS[J[:, a]]) + O[J[:, a]]) for a in range(4)); B = fnorm(P); d = (A * B).sum(1) / (lA * np.linalg.norm(B, axis=1) + 1e-15)
        # compared with how its corners' skin turned
        Nk = sum(W[:, a:a + 1] * np.einsum('nij,nj->ni', R[J[:, a]], N) for a in range(4)); s0 = np.sign((A * N[F].sum(1)).sum(1)); g = (B * Nk[F].sum(1)).sum(1) * s0 / (np.linalg.norm(B, axis=1) * np.linalg.norm(Nk[F].sum(1), axis=1) + 1e-15); f = g < .15; bad += f; rep[k] = rep.get(k, []) + [int(f.sum())]
print(rep); i = np.where(bad > 0)[0]; i = i[np.argsort(-bad[i] * lA[i])]
for j in i[:25]: e = [np.linalg.norm(V[F[j][a]] - V[F[j][(a + 1) % 3]]) for a in range(3)]; print(V[F[j]].mean(0).round(2), 'poses', bad[j], 'mm2', round(lA[j] * 5e5), 'edges', np.round(e, 3))
