from sew import *
import sys
g = load('coat_m'); V, F, W, a, ar, sk = g['V'], g['F'], g['W'], g['at'], g['arm'], g['sk']; X_ = np.concatenate([W, a[:, None], ar[:, None], sk[:, None]], 1); P = fit.REF[1]; neck = P['Neck']; N = vnormals(V, F); T = bvh(V, F)
lp = max(loops(F), key=len); lp = np.array(lp); y = V[lp][:, 1]
# start the loop in the middle of the hem at the back, so the collar run is one piece
k0 = np.argmin(V[lp][:, 2] + (y > .5) * 9); lp = np.roll(lp, -k0); y = V[lp][:, 1]; sel = np.nonzero(y > 1.10)[0]; run = lp[sel[0]:sel[-1] + 1]; p = V[run]; n = len(run)
# even spacing and a smooth line
s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); m = 120; q = np.stack([np.interp(np.linspace(0, s[-1], m), s, p[:, i]) for i in range(3)], 1)
for _ in range(6): q[1:-1] = q[1:-1] * .5 + (q[:-2] + q[2:]) * .25
near = lambda pt: T.find_nearest(Vector(pt)); nn = np.array([list(near(x)[1]) for x in q]); 
for _ in range(8): nn[1:-1] = nn[1:-1] * .5 + (nn[:-2] + nn[2:]) * .25
nn /= np.linalg.norm(nn, axis=1, keepdims=True); tg = np.gradient(q, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); into = np.cross(tg, nn); c = V.mean(0) * [0, 1, 0]
if (into[m // 6] * (q[m // 6] * [1, 0, 0])).sum() < 0: into = -into  # away from the opening
yy = q[:, 1]; back = np.clip((neck[2] + .055 - q[:, 2]) / .05, 0, 1); lapw = np.interp(yy, [1.12, 1.22, 1.38, 1.44], [.002, .030, .066, .058]) * (1 - back); K = 9; rows = [q - into * .001]
colp = [(0, 0), (.014, .000), (.026, .003), (.033, .009), (.030, .016), (.018, .021), (.004, .026), (-.010, .031), (-.022, .036), (-.026, .034)]; cw = np.clip(back * 1.4, 0, 1)
rad = q * [1, 0, 1] - [0, 0, neck[2]]; rad /= np.linalg.norm(rad, axis=1, keepdims=True)
for k in range(1, K + 1):
    t = k / K; A_ = np.zeros_like(q)
    for i in range(m):
        pt = q[i] + into[i] * lapw[i] * t; h, nh, _, _ = near(pt); A_[i] = np.array(h) + np.array(nh) * (.0035 + .006 * np.sin(np.pi * min(1, t * 1.0)) * (1 - t) - (.0025 if k == K else 0))
    B_ = q + [0, 1, 0] * np.full((m, 1), colp[k][0]) + rad * colp[k][1]; rows.append(A_ * (1 - cw[:, None]) + B_ * cw[:, None])
R = np.stack(rows); R[1:, 1:-1] = R[1:, 1:-1] * .6 + (R[1:, :-2] + R[1:, 2:]) * .2; nv = R.reshape(-1, 3); fc = []
for k in range(K):
    for i in range(m - 1): a_, b_, c_, d_ = k * m + i, k * m + i + 1, (k + 1) * m + i + 1, (k + 1) * m + i; fc.append([a_, b_, c_, d_])
fc = np.array(fc); nt = vnormals(nv, fc); 
if (nt[m * 4 + 5] * nn[5]).sum() < 0: fc = fc[:, ::-1]
near_i = np.array([np.argmin(((V - x) ** 2).sum(1)) for x in q]); Xn = np.tile(X_[near_i], (K + 1, 1)); VV = np.concatenate([V, nv]); FF = np.concatenate([F, tri(fc) + len(V)]); XX = np.concatenate([X_, Xn])
VV, FF, XX = rim(VV, FF, XX, .003, .008); g.update(V=VV, F=FF, W=XX[:, :-3], at=XX[:, -3], arm=XX[:, -2], sk=XX[:, -1]); g.pop('V0', 0); save('coatl_m', **g); print('with lapels', len(VV), len(FF))
