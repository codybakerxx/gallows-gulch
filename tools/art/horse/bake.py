# the skin's fine shape and its shade, from the field onto the texture: R,G = tangent normal (the frame three.js finds from the uvs), B = how open to the sky
import sys, numpy as np; sys.path.insert(0, '/home/claude/horse'); import sdf; from make import D; from PIL import Image
S = int(sys.argv[1]) if len(sys.argv) > 1 else 1024; q = np.load(D + 'half.npz'); V, F, N, UV = q['V'].astype(np.float32), q['F'], q['N'].astype(np.float32), q['UV'].astype(np.float32)
# which triangle covers each texel
tid = np.full((S, S), -1, np.int32); ba = np.zeros((S, S, 3), np.float32); u = UV * S
for i, f in enumerate(F):
    a, b, c = u[f]; lo = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); hi = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int); xs, ys = np.meshgrid(np.arange(max(lo[0], 0), min(hi[0] + 1, S)), np.arange(max(lo[1], 0), min(hi[1] + 1, S)))
    if not xs.size: continue
    px, py = xs + .5, ys + .5; den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(den) < 1e-9: continue
    w0 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / den; w1 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / den; w2 = 1 - w0 - w1; k = (w0 > -.02) & (w1 > -.02) & (w2 > -.02); tid[ys[k], xs[k]] = i; ba[ys[k], xs[k]] = np.stack([w0[k], w1[k], w2[k]], 1)
Y, X = np.where(tid >= 0); t = tid[Y, X]; b = ba[Y, X]; f = F[t]; P = (V[f] * b[..., None]).sum(1); Nl = (N[f] * b[..., None]).sum(1); Nl /= np.linalg.norm(Nl, axis=1, keepdims=True); print('texels', len(P), len(P) / S / S)
# the frame as the shader builds it, triangle by triangle
e1, e2 = V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]; d1, d2 = UV[F[:, 1]] - UV[F[:, 0]], UV[F[:, 2]] - UV[F[:, 0]]; det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)
T = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det[:, None]; B = (e2 * d1[:, :1] - e1 * d2[:, :1]) / det[:, None]; T, B = T[t], B[t]; T -= Nl * (T * Nl).sum(1, keepdims=True); B -= Nl * (B * Nl).sum(1, keepdims=True); m = np.maximum(np.linalg.norm(T, axis=1), np.linalg.norm(B, axis=1))[:, None] + 1e-12; T /= m; B /= m
def run(fn, P, n=400000): return np.concatenate([fn(P[i:i + n]) for i in range(0, len(P), n)])
Q = P.copy()
for k in range(3): Q -= Nl * np.clip(run(sdf.body, Q), -.006, .006)[:, None] * .9
def g(P, e=.0011): I = np.eye(3, dtype=np.float32) * e; o = np.stack([sdf.body(P + I[k]) - sdf.body(P - I[k]) for k in range(3)], -1); return o / (np.linalg.norm(o, axis=-1, keepdims=True) + 1e-9)
G = run(g, Q); bad = (G * Nl).sum(1) < .3; G[bad] = Nl[bad]; ao = np.ones(len(P), np.float32); 
occ = 0; ws = 0
for h, w in ((.012, .8), (.03, 1), (.07, 1), (.14, .9), (.28, .7)): d = run(sdf.body, Q + (G * .6 + Nl * .4) * h); occ = occ + w * np.clip((h - d) / h, 0, 1); ws += w
ao = np.clip(1 - 1.15 * occ / ws, 0, 1) ; print('ao', np.percentile(ao, [1, 10, 50, 90]))
# solve for x, y in the shader's (not square) frame
tx = (G * T).sum(1); ty = (G * B).sum(1); tt = (T * T).sum(1); bb = (B * B).sum(1); tb = (T * B).sum(1); dd = tt * bb - tb * tb + 1e-9; x = (tx * bb - ty * tb) / dd; y = (ty * tt - tx * tb) / dd; x, y = np.clip(x, -1, 1), np.clip(y, -1, 1)
O = np.zeros((S, S, 3), np.float32); O[..., :2] = .5; O[..., 2] = 1; O[Y, X] = np.stack([x * .5 + .5, y * .5 + .5, ao], 1); have = tid >= 0
for k in range(8):  # bleed past the edges
    a = np.zeros_like(O); c = np.zeros((S, S, 1), np.float32)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): h = np.roll(have, (dy, dx), (0, 1)); a += np.roll(O, (dy, dx), (0, 1)) * h[..., None]; c += h[..., None]
    n = ~have & (c[..., 0] > 0); O[n] = (a / np.maximum(c, 1))[n]; have |= n
Image.fromarray((np.clip(O, 0, 1) * 255 + .5).astype(np.uint8)).save(D + 'horse_n.png'); print('saved')
