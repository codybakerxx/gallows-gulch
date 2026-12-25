from sew import *
b = load('body_m'); V, W, F, arm = b['V'], b['W'], b['F'], b['arm']; sh = load('shirt_m'); tr = load('trousers_m'); P = fit.REF[1]; neck = P['Neck']; cx = .174
ny = V[:, 1] - (neck[1] + .02) + (V[:, 2] - neck[2]) * .42
keep = (V[:, 1] > .925) & (arm < .75) & (ny < 0) & (b['leg'] < .97)
f, (v, w), u = sub(F[keep[F].all(1)], V, W); fix = np.zeros(len(v), bool); fix[np.unique(boundary(f))] = True
v = even(v, f, bvh(V, F), np.full(len(v), .012), 40, 8, fix); v, f, w = quads(v, f, 2600, w); v, f, w = subdiv(v, f, w, 1); v = smooth(v, f, 6, .5)
shV = smooth(sh['V'], sh['F'], 3, .5); T = bvh(shV, sh['F'])
for _ in range(3):
    N = vnormals(v, f)
    for i in range(len(v)):
        p, n, _k, d = T.find_nearest(Vector(v[i])); s = (v[i] - np.array(p)) @ np.array(n); v[i] += N[i] * max(0, .008 - s)
    v = smooth(v, f, 2, .4)
y, z, x = v[:, 1], v[:, 2], v[:, 0]; pin = np.clip((y - 1.42) / .03, 0, 1); pin[np.unique(boundary(f))] = 1
R = drape('vest', v, f, pin, shV, sh['F'], frames=20, shrink=-.018, bend=1.2, tens=22, mass=.4, thick=.0035, selfd=0)
R = R + vnormals(R, f) * .0005; y, z, x = R[:, 1], R[:, 2], np.abs(R[:, 0]); zc = .0
def fields(y, z, x):
    front = z > zc + .02; hem = np.where(front, .985 - .048 * np.exp(-((x - .045) / .034) ** 2), .985); vee = np.where(front, 1.265 + np.clip(x - .004, 0, 9) / .082 * .205, 9); vee = np.where(x > .10, 9, vee)
    hole = np.where(x > .10, np.hypot((y - 1.390) / .118, (z - .002) / .096) - 1, 1) * .1;  hole = np.maximum(hole, .130 - x); aw = w[:, [i for i, n in enumerate(fit.X.names) if n.endswith('Arm')]].sum(1); hole = np.where(x > .10, np.minimum(hole, np.minimum((.42 - aw) * .2, np.where(y > 1.18, .186 - x, .1))), hole)
    back = -(y - (neck[1] + .004) + (z - neck[2]) * .42); return np.minimum.reduce([y - hem, (vee - y) * .4, hole, back])
for _ in range(1): R, f, w = trim(R, f, w, fields(y, z, x))
R, f, w = rim(R, f, w, .003, .012); save('vest_m', V=R, F=f, W=w, V0=R)
