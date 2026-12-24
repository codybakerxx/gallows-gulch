from sew import *
import sys
FEM = len(sys.argv) > 1 and sys.argv[1] == 'f'; sx = 'f' if FEM else 'm'
B = Body(gender=0.0, muscle=.45, weight=.5, height=.5) if FEM else Body(gender=1.0, muscle=.58, weight=.55, height=.5); V, W, F = B.V, B.W, B.F; save('body_' + sx, V=V, W=W, F=F, at=B.at, arm=B.arm, leg=B.leg, L=B.L)
P = fit.REF[1]; neck = P['Neck']; hem = .90; cuff = B.L - .012
ny = V[:, 1] - (neck[1] + .012) + (V[:, 2] - neck[2]) * .42
keep = (V[:, 1] > hem) & ((ny < 0) | (np.abs(V[:, 0]) > .1)) & (B.at < cuff + .03) & (B.leg < .97)
f, (v, w, at, arm), u = sub(F[keep[F].all(1)], V, W, B.at, B.arm); T = bvh(V, F); fix = np.zeros(len(v), bool); fix[np.unique(boundary(f))] = True
v = even(v, f, T, np.full(len(v), .010), 48, 8, fix)
v, f, W1 = quads(v, f, 2700, np.concatenate([w, at[:, None], arm[:, None]], 1)); f = f[~((W1[f][:, :, -2].mean(1) > cuff) & (W1[f][:, :, -1].mean(1) > .5))]; f, (v, W1), _ = sub(f, v, W1)
for S, sg in (('Left', 1), ('Right', -1)):  # square the cut at the wrists
    e, h = P[S + 'ForeArm'], P[S + 'Hand']; d = (h - e) / np.linalg.norm(h - e); i = [k for k in np.unique(boundary(f)) if W1[k, -1] > .5 and v[k, 0] * sg > 0]; q = cuff - (B.L - np.linalg.norm(h - e)); v[i] += d * (q - (v[i] - e) @ d)[:, None]; W1[i, -2] = cuff
print('edge loops', [len(l) for l in loops(f)])
v, f, W1 = subdiv(v, f, W1, 1); w, at, arm = W1[:, :-2], W1[:, -2], W1[:, -1]
v = smooth(v, f, 6, .5); N = vnormals(v, f); y = v[:, 1]; A = (arm > .5)
sl = np.clip((at - .02) / .06, 0, 1) * arm
puff = .010 + (.012 if FEM else .006) * np.exp(-((at - .06) / .06) ** 2) + .006 * np.clip((at - .15) / .25, 0, 1) - .020 * np.clip((at - cuff + .06) / .045, 0, 1)
body = (.004 if FEM else .008) + (.003 if FEM else .009) * np.exp(-((y - 1.11) / .08) ** 2); wst = np.clip((1.02 - y) / .03, 0, 1); body = body * (1 - wst) - .003 * wst
v0 = v + N * (body * (1 - sl) + puff * sl)[:, None]
bd = np.unique(boundary(f)); isb = np.zeros(len(v), bool); isb[bd] = True; pin = np.zeros(len(v))
pin[isb & (y > 1.3) & (arm < .3)] = 1; pin[(y < hem + .10) & (arm < .3)] = 1; pin[(at > cuff - .035) & A] = 1
R = drape('shirt', v0, f, pin, V, F, frames=34, shrink=-.035 if FEM else -.075, bend=.3)
save('shirt_' + sx, V=R, F=f, W=w, at=at, arm=arm, V0=v0)
