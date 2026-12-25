from sew import *
sh = load('shirt_m'); b = load('body_m'); P = fit.REF[1]; neck = P['Neck']; nu, nv = 72, 18; th = np.arange(nu) / nu * 2 * np.pi; c = np.array([0, 0, neck[2] + .012]); R = []
for j in range(nv + 1):
    t = j / nv; fr = np.maximum(0, np.sin(th)); d = .052 + .105 * fr ** 5; r = .064 + .004 * np.sin(th * 5) + (d + .02) * t; y = neck[1] + .036 - .020 * fr + .006 * np.sin(th * 9 + 2) * t - .030 * t; R.append(np.stack([c[0] + np.cos(th) * r, y, c[2] + np.sin(th) * r * 1.04], 1))
V = np.concatenate(R); F = np.array([[j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i] for j in range(nv) for i in range(nu)]); 
if vnormals(V, F)[:, 1].mean() < 0: F = F[:, ::-1]
pin = np.zeros(len(V)); pin[:nu] = 1
D = drape('kerch', V, F, pin, b['V'], b['F'], others=[(sh['V'], sh['F'])], frames=30, shrink=-.07, bend=.25, tens=12, mass=.25, thick=.004, selfd=.003)
D, f, _ = rim(D, F, np.zeros((len(D), 1)), .002, .004); w = np.zeros((len(D), 67)); u = np.clip((D[:, 1] - 1.44) / .06, 0, 1); w[:, fit.X.ix['Neck']] = u; w[:, fit.X.ix['Spine2']] = 1 - u
save('kerch_m', V=D, F=f, W=w)
