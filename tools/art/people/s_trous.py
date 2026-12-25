from sew import *
B = Body(gender=1.0, muscle=.58, weight=.55, height=.5); V, W, F = B.V, B.W, B.F; top = 1.045; bot = .055; P = fit.REF[1]
keep = (V[:, 1] < top) & (B.arm < .01) & ~((V[:, 1] < .125) & (V[:, 2] > P['LeftFoot'][2] + .075)) & (V[:, 1] > .0)
f, (v, w), u = sub(F[keep[F].all(1)], V, W); T = bvh(V, F); fix = np.zeros(len(v), bool); fix[np.unique(boundary(f))] = True
v = even(v, f, T, np.full(len(v), .009), 40, 8, fix); v, f, w = quads(v, f, 2300, w); v, f, w = subdiv(v, f, w, 1); v, f, w = trim(v, f, w, v[:, 1] - (.058 + .03 * np.clip((v[:, 2] - P['LeftFoot'][2]) / .09, 0, 1))); print('edge loops', [len(l) for l in loops(f)], len(v)); y = v[:, 1]
# hems made level, legs filled out into tubes
leg = np.clip((.86 - y) / .06, 0, 1); L = v[:, 0] > 0; c = np.zeros((len(v), 2))
for s, sg in ((L, 1), (~L, -1)):
    a, b, k = P['LeftUpLeg'] * [sg, 1, 1], P['LeftLeg'] * [sg, 1, 1], P['LeftFoot'] * [sg, 1, 1]; t = np.clip((y - b[1]) / (a[1] - b[1]), 0, 1); t2 = np.clip((y - k[1]) / (b[1] - k[1]), 0, 1); q = np.where((y > b[1])[:, None], b + (a - b) * t[:, None], k + (b - k) * t2[:, None]); c[s] = q[s][:, [0, 2]]
d = v[:, [0, 2]] - c; r = np.linalg.norm(d, axis=1); th = np.arctan2(d[:, 1], d[:, 0]); r0 = np.interp(y, [.05, .14, .30, .42, .53, .70, .86], [.074, .070, .073, .076, .080, .092, .104]); tube = np.clip((.80 - y) / .12, 0, 1) * leg
r1 = np.maximum(r + .008, r0); v[:, [0, 2]] = c + d / r[:, None] * (r * (1 - tube) + r1 * tube)[:, None]
v = smooth(v, f, 5, .5); cr = np.exp(-((y - .84) / .06) ** 2) * np.exp(-(v[:, 0] / .06) ** 2); A_ = adj(f, len(v)); d_ = np.asarray(A_.sum(1)).ravel()[:, None]
for _ in range(60): v = v + (A_ @ v / d_ - v) * (cr[:, None] * .6)
v[:, 1] -= .012 * cr; N = vnormals(v, f); v0 = v + N * (.006 * (1 - tube) + .001)[:, None]; w0 = np.clip((y - 1.0) / .02, 0, 1); v0 -= N * (w0 * .006)[:, None]
pin = (y > 1.0).astype(float)
sh = -.045 - .035 * np.clip((.5 - y) / .2, 0, 1); # a little long in the shin: breaks over the boot
v0[:, 1] += 0; bootc = None
R = drape('trousers', v0, f, pin, V, F, frames=34, shrink=(sh,), bend=.35, tens=16, mass=.35)
save('trousers_m', V=R, F=f, W=w, V0=v0)
