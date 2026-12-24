# mane, forelock and tail as strips of hair laid on the horse: hair.npz (P, F, N, UV [u, v 0 root..1 tip], card id, sway 0..1, J, W); the tail rides on seven bones of its own
import sys, numpy as np; sys.path.insert(0, '/home/claude/horse'); import sdf, rig; from make import D; from scipy.spatial import cKDTree
A = lambda *a: np.array(a, np.float32); body = lambda P: sdf.body(np.asarray(P, np.float32)); r = np.random.default_rng(11); I3 = np.eye(3, dtype=np.float32) * .002
gr = lambda P: (lambda G: G / (np.linalg.norm(G, axis=-1, keepdims=True) + 1e-9))(np.stack([body(P + I3[k]) - body(P - I3[k]) for k in range(3)], -1)); nz = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
POLL, HD, HN = sdf.H(0, 0), np.array([0, -.735, .678]), np.array([0, .678, .735]); C = []
def grow(R):  # all the strands at once: each (root, dir, length, points, lift, stick, grav, fwd); hair grown from the root, falling, kept off the skin
    n = 9; p = np.array([q[0] for q in R], np.float32); d = nz(np.array([q[1] for q in R], np.float32)); L, lift, stick, grav, fwd = [np.array([q[k] for q in R], np.float32)[:, None] for k in (2, 4, 5, 6, 7)]; down = np.concatenate([L * 0, L * 0 - 1, fwd], 1); h = L / (n - 1); o = [p.copy()]
    for i in range((n - 1) * 2):
        g = gr(p); f = body(p)[:, None]; d = nz(d + down * grav * .45); k = np.minimum((d * g).sum(1, keepdims=True), 0) * (f < lift + .02); d = nz(d - g * k); p = p + d * h / 2; f = body(p)[:, None]; g = gr(p); p = p + g * np.where(f < lift, lift - f, -np.where(f < .10, np.minimum(f - lift, .008) * stick, 0))
        if i % 2: o.append(p.copy())
    o = np.stack(o, 1); return [np.stack([np.interp(np.linspace(0, 1, q[3]), np.linspace(0, 1, n), o[i][:, k]) for k in range(3)], 1).astype(np.float32) for i, q in enumerate(R)]
Q = []
def strand(root, d0, L, n, lift, stick=1.0, grav=1.0, fwd=0.): return (root, d0, L, n, lift, stick, grav, fwd)
def card(*a): Q.append(a)
def lay(S, w0, w1, cell, flip, side=None, sway=1.0, kind=0, wob=0.):  # a ribbon along S facing away from the skin
    n = len(S); T = nz(np.gradient(S, axis=0)); G = gr(S) if side is None else np.broadcast_to(nz(np.asarray(side, np.float32)), S.shape); B = nz(np.cross(T, G)); G = nz(np.cross(B, T)); a = wob * np.linspace(0, 1, n)[:, None]; B, G = nz(B * np.cos(a) + G * np.sin(a)), nz(G * np.cos(a) - B * np.sin(a)); w = np.linspace(0, 1, n); w = (w0 + (w1 - w0) * w)[:, None]
    P = np.concatenate([S - B * w / 2, S + G * w * .10, S + B * w / 2]); N = np.concatenate([nz(G - B * .55), G, nz(G + B * .55)]); v = np.linspace(.0, 1, n); u0, u1 = cell / 8 + .004, (cell + 1) / 8 - .004; u0, u1 = (u1, u0) if flip else (u0, u1); UV = np.concatenate([np.stack([np.full(n, u), v], 1) for u in (u0, (u0 + u1) / 2, u1)]); i = np.arange(n - 1); F = np.concatenate([np.stack([i + c * n, i + 1 + c * n, i + (c + 1) * n], 1) for c in (0, 1)] + [np.stack([i + 1 + c * n, i + 1 + (c + 1) * n, i + (c + 1) * n], 1) for c in (0, 1)]); C.append((P, F, N, UV, np.tile(v**1.2 * sway, 3), kind))
# the crest of the neck, from the poll to the withers: highest point of the body in each slice across the neck line
cz = np.linspace(.27, 1.06, 60); Y = np.linspace(2.12, 1.3, 1200); crest = []
for z in cz: q = np.stack([Y * 0, Y, Y * 0 + z], 1); f = body(q); crest.append(Y[np.argmax(f < 0)])
crest = np.stack([cz * 0, np.array(crest), cz], 1); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(crest, axis=0), axis=1))]; at = lambda t, sc=s: A(*[np.interp(t * sc[-1], sc, crest[:, k]) for k in range(3)])
if __name__ == '__main__':
    N1 = 46
    for layer, (cnt, lift, sc) in enumerate(((26, .006, .92), (24, .013, 1.0), (16, .021, .8))):
        for i in range(cnt):
            t = np.clip((i + .5 + r.uniform(-.4, .4)) / cnt, .01, .97); p = at(t); L = np.interp(t, [0, .12, .4, .75, 1], [.13, .26, .36, .37, .28]) * sc * r.uniform(.82, 1.12); p = p + A(r.uniform(.006, .016) - .008 * layer, -.002, 0); d = A(-1, .50 + .20 * layer, r.uniform(-.25, .15)); S = strand(p, d, L, 7, lift, .6, 1., r.uniform(-.10, .06)); card(S, r.uniform(.060, .080), r.uniform(.050, .085), int(r.integers(0, 8)), r.random() < .5, None, .8 + .2 * layer, 0, r.uniform(-.25, .25))
    for i in range(12):  # some that fell on the near side
        t = r.uniform(.05, .95); p = at(t) + A(.004, .004, 0); S = strand(p, A(1, .5, r.uniform(-.3, .2)), r.uniform(.10, .20), 5, .007, .7); card(S, .05, .05, int(r.integers(0, 8)), r.random() < .5, None, .8, 0)
    for i in range(11):  # the forelock between the ears, down the forehead
        x = r.uniform(-.013, .013); p = POLL + HN * .20 - HD * (.012 + .003 * (i % 4)) + A(x, 0, 0); p = min((POLL + HN * v - HD * (.012 + .003 * (i % 4)) + A(x, 0, 0) for v in np.linspace(.02, .2, 91)), key=lambda q: abs(float(body(q[None].astype(np.float32))[0]) - .003)).astype(np.float32); S = strand(p, HD * 1 + HN * .35 + A(x * 22, 0, 0), r.uniform(.17, .30), 6, .006 + .005 * (i % 3), .8, .5, .6); card(S, r.uniform(.036, .052), .04, int(r.integers(0, 8)), r.random() < .5, None, .5, 2)
    # the tail: a dock with hair falling from its top and sides, to just above the hocks' fetlocks
    d0, d1 = rig.POS[rig.ID['dock']], np.array(rig.TAILS['dock']); ax = nz(d1 - d0); J0 = d0; Tb = [d0 + ax * .16]; [Tb.append(Tb[-1] + nz(A(0, -1, -.13 + .045 * k)) * .135) for k in range(6)]; Tb = np.array(Tb); path = np.concatenate([[d0], Tb, [Tb[-1] + A(0, -.135, .02)]]); sp = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; pt = lambda s: np.stack([np.interp(s, sp, path[:, k]) for k in range(3)], -1)
    for i in range(54):
        a = r.uniform(-1.9, 1.9) if i > 11 else np.linspace(-1.7, 1.7, 12)[i]; s0 = np.clip(r.beta(1.2, 1.8) * .22, .0, .21) if i > 11 else .015 + .03 * abs(a) / 1.9; L = np.clip(r.normal(.80, .10), .5, .93) if i > 11 else r.uniform(.30, .5); q = np.linspace(0, 1, 9); s = s0 + q * L; c = pt(s); o = A(np.sin(a), np.cos(a) * .62, -np.cos(a) * .78); rad = (.022 + .058 * np.sin(np.pi * np.clip(q * .92 + .06, 0, 1))**.8 * r.uniform(.35, 1.1)) * np.interp(s, [0, .06, .2, 1.1], [.9, 1, 1.0, .75]); o2 = nz(A(np.sin(a), 0, -np.cos(a))); m = np.clip((s - .1) / .15, 0, 1)[:, None]; S = c + (o * (1 - m) + o2 * m) * rad[:, None] + A(1, 0, 0) * (r.normal(0, .012) * q**2)[:, None]; card(S.astype(np.float32), r.uniform(.050, .070), r.uniform(.05, .085), int(r.integers(0, 8)), r.random() < .5, nz(o * .3 + o2), .3, 1, r.uniform(-.6, .6))
    g = [i for i, q in enumerate(Q) if isinstance(q[0], tuple)]; G = grow([Q[i][0] for i in g])
    for i, S in zip(g, G): Q[i] = (S,) + Q[i][1:]
    for q in Q: lay(*q)
    P, F, N, UV, SW, K, ID, n = [], [], [], [], [], [], [], 0
    for i, c in enumerate(C): P.append(c[0]); F.append(c[1] + n); N.append(c[2]); UV.append(c[3]); SW.append(c[4]); K.append(np.full(len(c[0]), c[5])); ID.append(np.full(len(c[0]), i)); n += len(c[0])
    P, F, N, UV, SW, K, ID = [np.concatenate(a) for a in (P, F, N, UV, SW, K, ID)]; nb = len(rig.N)
    q = np.load(D + 'half.npz'); V = q['V']; sw = [rig.ID[x[:-1] + {'L': 'R', 'R': 'L'}[x[-1]]] if x[-1] in 'LR' else rig.ID[x] for x in rig.N]; VV = np.concatenate([V, V * [-1, 1, 1]]); JJ = np.concatenate([q['J'], np.array(sw)[q['J']]]); WW = np.concatenate([q['W'], q['W']]); X = np.zeros((len(P), nb + 7))
    # a hair moves with the skin at its root more than with the skin it hangs over
    root = np.zeros_like(P); 
    for i in range(len(C)): m = ID == i; k = m.sum() // 3; rr = P[m].reshape(3, k, 3)[1, 0]; root[m] = rr
    for Q, wt in ((root, 1 - .62 * UV[:, 1]), (P, .62 * UV[:, 1])):
        d, j = cKDTree(VV).query(Q, k=3); w = 1 / (d + .01); w /= w.sum(1, keepdims=True)
        for a in range(3):
            for b in range(4): np.add.at(X, (np.arange(len(P)), JJ[j[:, a], b]), w[:, a] * WW[j[:, a], b] * wt)
    for e in ('earL', 'earR', 'jaw'): X[:, rig.ID['head']] += X[:, rig.ID[e]]; X[:, rig.ID[e]] = 0
    for e in ('scapL', 'scapR', 'humL', 'humR'): X[:, rig.ID['chest']] += X[:, rig.ID[e]]; X[:, rig.ID[e]] = 0
    t = K == 1; X[t] = 0; y = np.array([np.interp(0, [0, 1], [0, 1])]); 
    for v in np.where(t)[0]:  # along the tail's own bones
        L = np.linalg.norm(path[None] - P[v], axis=1); seg = [(np.linalg.norm(P[v] - (path[k] + np.clip(((P[v] - path[k]) @ (path[k + 1] - path[k])) / ((path[k + 1] - path[k]) @ (path[k + 1] - path[k])), 0, 1) * (path[k + 1] - path[k]))), k + np.clip(((P[v] - path[k]) @ (path[k + 1] - path[k])) / ((path[k + 1] - path[k]) @ (path[k + 1] - path[k])), 0, 1)) for k in range(len(path) - 1)]; u = min(seg)[1] - .5; ids = [rig.ID['dock']] + [nb + k for k in range(7)]; k = int(np.floor(np.clip(u, 0, 6.999))); f = np.clip(u - k, 0, 1); X[v, ids[k]] += 1 - f; X[v, ids[k + 1]] += f
    o = np.argsort(-X, 1)[:, :4]; w = np.take_along_axis(X, o, 1); w /= w.sum(1, keepdims=True); np.savez(D + 'hair.npz', P=P, F=F, N=N, UV=UV, S=SW, K=K, ID=ID, J=o, W=w, tail=Tb); print('hair', len(C), len(P), len(F), 'tail bones', Tb.round(3).tolist())
