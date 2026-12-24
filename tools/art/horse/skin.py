# eyes, texture layout, bone weights (Blender's heat), the light version: half.npz -> horse.npz (whole horse)
import sys, numpy as np; sys.path.insert(0, '/home/claude/horse'); import sdf, rig, xatlas; from make import meshopt, compact, D
q = np.load(D + 'hi.npz'); V, F, N = q['P'], q['F'], q['N']; nb = len(V)
# whole body, welded down the middle
mid = np.abs(V[:, 0]) < 1e-5; m = np.where(mid, np.arange(nb), 0); m[~mid] = nb + np.arange((~mid).sum()); W = np.concatenate([V, V[~mid] * [-1, 1, 1]]); WF = np.concatenate([F, m[F][:, ::-1]])
# bone weights by heat: each point warms to the nearest bone it can see from inside the body, and the warmth spreads over the skin
import scipy.sparse as sp, scipy.sparse.linalg as spl
RAD = dict(back=.30, hips=.27, chest=.29, neck1=.21, neck2=.16, neck3=.13, head=.12, dock=.05, scap=.115, hum=.115, fore=.075, fcan=.045, fpas=.045, fhoof=.05, fem=.17, tib=.10, hcan=.05, hpas=.045, hhoof=.05)
use = [i for i, n in enumerate(rig.N) if n not in ('jaw', 'earL', 'earR')]; nw = len(W); DS = np.full((nw, len(rig.N)), 9.0)
for i in use:
    n = rig.N[i]; a, c = np.array(rig.POS[i], float), np.array(rig.TAILS[n], float); t = np.clip(((W - a) @ (c - a)) / ((c - a) @ (c - a)), 0, 1); Q = a + t[:, None] * (c - a); d = np.linalg.norm(W - Q, axis=1); r = RAD[n if n in RAD else n[:-1]]
    if n[-1] in 'LR' and n[:-1] in RAD: wrong = W[:, 0] * (1 if n[-1] == 'L' else -1) < -.02
    else: wrong = np.zeros(nw, bool)
    out = np.zeros(nw, bool)
    for f in np.linspace(.12, .88, 9): out |= sdf.body((W + (Q - W) * f).astype(np.float32)) > .006
    DS[:, i] = np.where(wrong, 9, d / r + 3 * out)
best = DS.argmin(1); dm = DS.min(1) * np.array([RAD.get(n, RAD.get(n[:-1], .1)) for n in rig.N])[best]
e0, e1, e2 = W[WF[:, 2]] - W[WF[:, 1]], W[WF[:, 0]] - W[WF[:, 2]], W[WF[:, 1]] - W[WF[:, 0]]; ar2 = np.linalg.norm(np.cross(e1, e2), axis=1) + 1e-12
ct = [-(e1 * e2).sum(1) / ar2, -(e2 * e0).sum(1) / ar2, -(e0 * e1).sum(1) / ar2]; I_, J_, V_ = [], [], []
for k, (p, q_) in enumerate(((1, 2), (2, 0), (0, 1))): c = np.clip(ct[k], .02, 8) / 2; I_ += [WF[:, p], WF[:, q_]]; J_ += [WF[:, q_], WF[:, p]]; V_ += [c, c]
A_ = sp.coo_matrix((np.concatenate(V_), (np.concatenate(I_), np.concatenate(J_))), (nw, nw)).tocsr(); Lp = sp.diags(np.asarray(A_.sum(1)).ravel()) - A_
ma = np.zeros(nw); np.add.at(ma, WF.ravel(), np.repeat(ar2 / 6, 3)); Hh = ma * 1.1 / np.maximum(dm, .02)**2; lu = spl.splu((Lp + sp.diags(Hh)).tocsc()); X = np.zeros((nw, len(rig.N)), np.float32)
for i in use: X[:, i] = lu.solve(Hh * (best == i))
X = X[:nb]; X[X < .01] = 0; X /= X.sum(1, keepdims=True)
print('unweighted', (X.sum(1) < .5).sum()); L = [i for i, n in enumerate(rig.N) if n[-1] == 'L']; R = [rig.ID[rig.N[i][:-1] + 'R'] for i in L]
# smooth over the surface a little so skin slides rather than creases
import scipy.sparse as sp; e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (nb, nb)).tocsr(); A = ((A + A.T) > 0).astype(np.float32); A = sp.diags(1 / np.asarray(A.sum(1)).ravel()) @ A
low = V[:, 1] < .45; bad = X.sum(1) < .5
if bad.any(): from scipy.spatial import cKDTree; X[bad] = X[~bad][cKDTree(V[~bad]).query(V[bad])[1]]
AL = np.abs(ct[0]) * 0; tau = np.interp(W[:, 1], [.62, .95], [.010, .055])**2; ed = (np.concatenate(I_), np.concatenate(J_)); LT = sp.coo_matrix((np.concatenate(V_) * (tau[ed[0]] + tau[ed[1]]) / 2, ed), (nw, nw)).tocsr(); LT = sp.diags(np.asarray(LT.sum(1)).ravel()) - LT
XW = np.zeros((nw, X.shape[1])); XW[:nb] = X; sR = [i for i in range(X.shape[1])]
for i, q0 in zip(L, R): sR[i], sR[q0] = q0, i
XW[nb:] = X[~mid][:, sR]; X = spl.splu((sp.diags(ma) + LT).tocsc()).solve(ma[:, None] * XW)[:nb]
# by hand: the head is one bone but for the jaw and ears; hooves are stiff
s = (V - sdf.POLL) @ sdf.HD; n = (V - sdf.POLL) @ sdf.HN; ss = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1)**2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1)); I = rig.ID
hd = ss(-.02, .10, s) * (V[:, 2] > 1.0); jw = hd * ss(-.050, -.085, n) * ss(.14, .30, s); jl = np.where(s > .49, hd * ss(-.0585, -.0625, n), jw)
ear = ss(0, .035, (V - np.array([.052, 1.965, 1.045])) @ (np.array([.016, .16, .04]) / .1657) - .004) * (V[:, 0] > .015) * (V[:, 1] > 1.965)
E = np.zeros_like(X); E[:, I['head']] = 1; X = X * (1 - hd[:, None]) + E * hd[:, None]; J = np.zeros_like(X); J[:, I['jaw']] = 1; X = X * (1 - jl[:, None]) + J * jl[:, None]; K = np.zeros_like(X); K[:, I['earL']] = 1; X = X * (1 - ear[:, None]) + K * ear[:, None]
for a, b in (('fhoofL', V[:, 2] > 0), ('hhoofL', V[:, 2] < 0)): h = (ss(.098, .078, V[:, 1]) * b)[:, None]; Z = np.zeros_like(X); Z[:, I[a]] = 1; X = X * (1 - h) + Z * h
X[mid] = (X[mid] + np.take(X[mid], np.array([R[L.index(i)] if i in L else (L[R.index(i)] if i in R else i) for i in range(X.shape[1])]), 1)) / 2  # the middle belongs to both sides
o = np.argsort(-X, 1)[:, :4]; w = np.take_along_axis(X, o, 1); w /= w.sum(1, keepdims=True)
# the texture's layout
at = xatlas.Atlas(); at.add_mesh(V, F.astype(np.uint32), N); co = xatlas.ChartOptions(); co.max_cost = 6.0; co.normal_deviation_weight = 1.2; co.normal_seam_weight = 0; co.max_iterations = 4; po = xatlas.PackOptions(); po.resolution = 1024; po.padding = 5; po.bilinear = True; po.create_image = False; po.rotate_charts = True; at.generate(co, po); print('atlas', at.width, at.height, 'charts', at.chart_count, 'util', at.utilization)
vm, F2, UV = at[0]; V, N, o, w = V[vm], N[vm], o[vm], w[vm]; F = F2.astype(np.int64); print('after seams', len(V))
if at.width != at.height: UV = UV * [at.width / max(at.width, at.height), at.height / max(at.width, at.height)]
# the light version, from the same points
mid = np.abs(V[:, 0]) < 1e-5; lo, = meshopt(V, F, [2500], attr=np.concatenate([N, UV], 1), w=[.03] * 3 + [.02] * 2); print('light', len(lo))
np.savez(D + 'half.npz', V=V, F=F, N=N, UV=UV, J=o, W=w, lo=lo)
