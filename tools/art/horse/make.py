import sys, numpy as np, subprocess; sys.path.insert(0, '/home/claude/horse'); import sdf, rig
D = '/home/claude/horse/'
def meshopt(V, F, targets, lock=None, attr=None, w=None, reg=0):
    V.astype(np.float32).tofile('/tmp/mv.bin'); F.astype(np.uint32).tofile('/tmp/mf.bin'); (np.zeros(len(V), np.uint8) if lock is None else lock.astype(np.uint8)).tofile('/tmp/ml.bin')
    A = np.zeros((len(V), 1), np.float32) if attr is None else attr.astype(np.float32); A.tofile('/tmp/ma.bin'); import json; json.dump(dict(n=A.shape[1], w=w or [0.0], targets=targets, reg=reg), open('/tmp/mj.json', 'w'))
    print(subprocess.run(['node', D + 'simp.mjs'], capture_output=True, text=True, cwd='/home/claude/mo')); return [np.fromfile(f'/tmp/mo_{i}.bin', np.uint32).reshape(-1, 3) for i in range(len(targets))]
def compact(V, F, *A): u, i = np.unique(F, return_inverse=True); return (V[u], i.reshape(-1, 3), *[a[u] for a in A])
def grad(P, e=.0015, fn=sdf.body):
    P = P.astype(np.float32); G = np.stack([fn(P + np.eye(3, dtype=np.float32)[k] * e) - fn(P - np.eye(3, dtype=np.float32)[k] * e) for k in range(3)], -1); return G / (np.linalg.norm(G, axis=-1, keepdims=True) + 1e-9)
if __name__ == '__main__':
    q = np.load(D + 'raw.npz'); V, F = q['P'].astype(np.float32), q['F']
    # weld, and drop bits not joined to the horse
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    n, c = connected_components(sp.coo_matrix((np.ones(len(F)), (F[:, 0], F[:, 1])), (len(V), len(V))) + sp.coo_matrix((np.ones(len(F)), (F[:, 1], F[:, 2])), (len(V), len(V))), directed=False); big = np.bincount(c).argmax(); print('parts', n, np.sort(np.bincount(c))[-5:]); F = F[c[F[:, 0]] == big]; V, F = compact(V, F); V[np.abs(V[:, 0]) < 1e-5, 0] = 0
    s = (V - sdf.POLL) @ sdf.HD; hn = (V - sdf.POLL) @ sdf.HN; ishead = lambda V: ((V - sdf.POLL) @ sdf.HD > -.02) & (V[:, 2] > 1.02) & ((V - sdf.POLL) @ sdf.HN > -.24) | ((V[:, 1] > 1.985) & (V[:, 2] > .95)); N0 = grad(V)
    F1, = meshopt(V, F, [15000], attr=N0, w=[.02] * 3); V1, F1, N1 = compact(V, F1, N0); hd = ishead(V1); leg = V1[:, 1] < .30; print('first', len(V1), len(F1), 'head tris', hd[F1].all(1).sum(), 'feet', leg[F1].all(1).sum())
    # the head keeps more than its share: thin everything else, then the head by less
    F2, = meshopt(V1, F1, [int(hd[F1].any(1).sum() + 5200)], lock=hd, attr=N1, w=[.02] * 3, reg=1); V2, F2, N2 = compact(V1, F1 if 0 else F2, N1); hd = ishead(V2)
    F3, = meshopt(V2, F2, [int((~hd)[F2].any(1).sum() + 2700)], lock=~hd, attr=N2, w=[.02] * 3); V3, F3, N3 = compact(V2, F3, N2); print('hi half', len(V3), len(F3), 'head', ishead(V3)[F3].all(1).sum())
    np.savez(D + 'hi.npz', P=V3, F=F3, N=N3)
