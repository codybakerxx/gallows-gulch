# heads.glb: face shapes, hair, beards, hats, hood, bandana, holster, spurs, wrist ropes; plus the face skins
from export import *; import export, hats, heads0, sys; from PIL import Image
HO, HS = np.array([0, 1.578, -.008]), .0555; OUT.clear(); OUT.update(pickle.load(open('/home/claude/art/g/heads6.pkl', 'rb'))); D_ = '/home/claude/gallows-gulch/assets/'
HB = (HO + heads0.V * HS, heads0.F[(heads0.V[:, 1] > -3.6)[heads0.F].all(1)])
def put(name, V, F, part, n=None, near=(), R=.08, us=.45, scale=1.0, off=np.zeros(3), sm_=0, extras=None, uvy=True):
    """V in its own units; P2 metres = off + V * scale"""
    V = np.asarray(V, float); F = tri(np.asarray(F)); part = np.full(len(F), part, float) if np.isscalar(part) else part; W = V * scale + off; k = np.unique(W.round(6), axis=0, return_inverse=True)[1].ravel(); 
    f0 = np.cross(W[F[:, 1]] - W[F[:, 0]], W[F[:, 2]] - W[F[:, 0]]); ok = np.linalg.norm(f0, axis=1) > 1e-12; F = F[ok]; part = part[ok]
    if n and n < len(F): N0 = vnormals(W, F); T = bvh(W, F); W2, F2 = decimate(W, F, n); X_ = carry(W2, W, F, N0, T); N = X_ / np.linalg.norm(X_, axis=1, keepdims=True); part = np.full(len(F2), part[0]); W, F = W2, F2
    else:  # smooth across welded points where the angle is small
        fn = np.cross(W[F[:, 1]] - W[F[:, 0]], W[F[:, 2]] - W[F[:, 0]]); N = np.zeros_like(W); [np.add.at(N, F[:, i], fn) for i in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-15)
    a = ao(W, N, [bvh(W, F)] + list(near), R); q = (W - off) / scale; C = q[F]; c0 = q.mean(0); an = np.arctan2(C[..., 0] - c0[0], C[..., 2] - c0[2]); an = an - np.where(an - an[:, :1] > np.pi, 2 * np.pi, 0) + np.where(an - an[:, :1] < -np.pi, 2 * np.pi, 0); rr = np.hypot(C[..., 0] - c0[0], C[..., 2] - c0[2]); u = an / (2 * np.pi) * 4; v = (C[..., 1] - rr) * us * (1 if scale < .5 else 18); uv = np.stack([u, v], -1); pt = np.repeat(part[:, None], 3, 1)
    key = np.concatenate([F.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 2000), pt.reshape(-1, 1)], 1).astype(np.int64); un, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); s = F.reshape(-1)[ix]; J = np.zeros((len(s), 4), int); J[:, 0] = IX['Head']; w = np.zeros((len(s), 4)); w[:, 0] = 1
    OUT[name] = dict(P=W[s], N=N[s], UV=uv.reshape(-1, 2)[ix], J=J, W=w, AO=a[s], PT=pt.reshape(-1)[ix], F=inv.reshape(-1, 3), extras=extras or {}); print(name.ljust(12), len(s), 'v', len(F), 't ao', a.mean().round(2), flush=True)
def multi(name, d, ids, **k):
    V, F, P_, o = [], [], [], 0
    for key, ps in d.items():
        if not ps: continue
        v, f = hats.cat(ps); V.append(v); F.append(f + o); P_.append(np.full(len(f), ids[key], float)); o += len(v)
    put(name, np.concatenate(V), np.concatenate(F), np.concatenate(P_), **k)
for kd in ('cattle', 'plains', 'boss', 'bowler', 'boater'):
    for lod in (0, 1): multi('hat_' + kd + ('_l' if lod else ''), hats.hat(kd, lod=bool(lod)), dict(crown=20, brim=20, band=21, sweat=22), scale=HS, near=[] if lod else [bvh((HB[0] - HO) - np.array([-.08, 2.62, .12]) * HS, HB[1])])
H = load('hood'); put('hood', H['V'], H['F'], 23, n=6500, scale=HS, off=HO, us=.3, R=.05); nk = H['neck']; c = nk.mean(0)
# the draw cord: two strands laid round the gathered neck, a knot and two ends in front
a = np.linspace(0, 2 * np.pi, 97)[:-1]; ang = np.arctan2(nk[:, 0] - c[0], nk[:, 2] - c[2]); o_ = np.argsort(ang); rr = np.interp(a, np.linspace(0, 2 * np.pi, 0 + 7), np.ones(7)); r_ = np.interp((a + np.pi) % (2 * np.pi) - np.pi, ang[o_], np.hypot(nk[:, 0] - c[0], nk[:, 2] - c[2])[o_], period=2 * np.pi); y_ = np.interp((a + np.pi) % (2 * np.pi) - np.pi, ang[o_], nk[o_, 1], period=2 * np.pi); from scipy.ndimage import gaussian_filter1d as g1
r_ = g1(np.maximum(r_, g1(r_, 3, mode='wrap')), 2, mode='wrap') + .05; y_ = g1(y_, 4, mode='wrap'); co = [hats.tube(np.stack([c[0] + np.sin(a) * r_, y_ + dy, c[2] + np.cos(a) * r_], 1), .062, 7, True) for dy in (-.06, .06)]; f0 = np.array([c[0], y_[0], c[2] + r_[0] + .06])
co += [hats.tube(f0 + np.array(p), .062, 7) for p in ([(-.16, .08, 0), (0, -.05, .10), (.14, .06, .06), (.02, .12, -.02)], [(.0, -.05, .06), (-.16, -.45, .10), (-.14, -.95, .02), (-.20, -1.4, .05)], [(.02, -.02, .06), (.14, -.40, .10), (.20, -.85, .04), (.17, -1.15, .06)])]
v, f = hats.cat(co); put('hoodcord', v, f, 24, scale=HS, off=HO, us=1.2)
B = load('band'); kv, kf = hats.cat(hats.knot()); put('bandana', B['V'], B['F'], 25, n=5200, scale=HS, off=HO, near=[bvh(*HB)], us=.3, R=.04); b_ = OUT.pop('bandana')
# the printed pattern follows the folded square: uv of the flat sheet
nv_ = len(B['UV']); UVf = np.concatenate([B['UV'], np.zeros((len(B['V']) - nv_, 2))]); bi = np.unique(boundary(np.concatenate([tri(np.array([[j * 111 + i, j * 111 + i + 1, (j + 1) * 111 + i + 1, (j + 1) * 111 + i] for j in range(34) for i in range(110)]))]))); k3 = (len(B['V']) - nv_) // 3; UVf[nv_:] = np.tile(B['UV'][bi], (3, 1)) if k3 == len(bi) else 0
b_['UV'] = carry((b_['P'] - HO) / HS, B['V'], tri(B['F']), UVf); OUT['bandana'] = b_
put('knot', kv, kf, 25, scale=HS, off=HO, us=.3)
multi('holster', hats.holster(), dict(leather=26, wood=27, metal=28), R=.03); multi('spur', hats.spur(), dict(metal=28), R=.02); multi('wrist', hats.wrist(), dict(rope=24), R=.02)
# faces
FACES = {n: pickle.load(open(f'/home/claude/art/g/head_{n}.pkl', 'rb')) - heads0.V for n in ('w1', 'w2', 'w3', 'm1', 'm2', 'm3', 'm4', 'm5')}
print('largest shift', {k: float(np.abs(v).max().round(2)) for k, v in FACES.items()}); export.FACES = FACES; export.IDX_ = {k: np.fromfile(f'/tmp/lod_{k}.bin', np.uint16) for k in 'abc'}; write(D_ + 'models/heads.glb')
from scipy.ndimage import gaussian_filter, zoom
hmP, hmM, _, _ = pickle.load(open('/home/claude/art/g/headmap1024.pkl', 'rb'))
def clean(n):
    a = np.asarray(Image.open(f'/tmp/skin_{n}.png').convert('RGB').resize((1024, 1024), Image.LANCZOS)) / 255.
    if n[0] == 'w':
        P = hmP; W_ = 0
        for cx, sg in ((-.72, -1), (.53, 1)): u = (P[..., 0] - cx) * sg; e = ((u - .12) / .62) ** 2 + ((P[..., 1] - 1.66) / .34) ** 2; lid = (u / .31) ** 2 + ((P[..., 1] - 1.64) / .10) ** 2; W_ = np.maximum(W_, np.clip((1.15 - e) / .35, 0, 1) * np.clip((lid - .8) / .7, 0, 1))
        W_ = gaussian_filter(np.where(hmM & (P[..., 2] > .9), W_, 0), 2); ck = hmM & (P[..., 1] > 1.0) & (P[..., 1] < 1.35) & (np.abs(P[..., 0] + .09) > .6) & (P[..., 2] > 1.2); c = a[ck].mean(0); l = a.mean(-1); lo = c.mean() * .86; br = np.exp(-((P[..., 1] - 2.02) / .13) ** 2); T = np.maximum(l, lo * (1 - .5 * br) + .25 * (l - lo)); k = 1 + (T / np.maximum(l, .02) - 1) * W_; b = a * k[..., None]; d = (b.mean(-1) / c.mean())[..., None] * c; a = np.clip(b + (d - b) * (W_ * .6)[..., None], 0, 1)
    ck = hmM & (hmP[..., 1] > 1.0) & (hmP[..., 1] < 1.35) & (np.abs(hmP[..., 0] + .09) > .6) & (hmP[..., 2] > 1.2); c = a[ck].mean(0); lipm = hmM & (np.abs(hmP[..., 0] + .06) < .5) & (np.abs(hmP[..., 1] - .44) < .16) & (hmP[..., 2] > 1.5); rg = a[..., 0] / np.maximum(a[..., 1], .02); r0 = c[0] / c[1]; k = gaussian_filter(np.where(lipm, np.clip((rg / r0 - 1.55) / .5, 0, 1), 0), 1.2)[..., None]
    lipc = c * np.array([.80, .56, .54]); a = a * (1 - k) + (lipc * (.75 + .5 * (a.mean(-1) / a[lipm].mean()))[..., None]) * k; a = np.clip(a, 0, 1)
    return Image.fromarray((a * 255).round().astype(np.uint8))
for n in FACES: clean(n).resize((768, 768), Image.LANCZOS).save(D_ + f'textures/skin_{n}.jpg', quality=84, optimize=True)
import os; print(sum(os.path.getsize(D_ + f'textures/skin_{n}.jpg') for n in FACES)); Image.open('/tmp/hand_crop.png').convert('RGB').save(D_ + 'textures/skin_hand.jpg', quality=84)
