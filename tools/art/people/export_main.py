import sys
from export import *
sh = load('shirt_m'); shf = load('shirt_f'); tr = load('trousers_m'); ve = load('vest_m'); co = load('coatl_m'); bo = load('boots_m'); ke = load('kerch_m'); sk = load('skirt_f'); bm = load('body_m'); bf = load('body_f')
for g in (sh, shf, tr, ve, co, bo, ke, sk): g['F'] = tri(np.asarray(g['F'])); g['W'] = np.asarray(g['W'], float)
B_ = {k: bvh(g['V'], g['F']) for k, g in dict(sh=sh, shf=shf, tr=tr, ve=ve, co=co, sk=sk, bm=bm, bf=bf).items()}
def ring(T, y0, y1, off, n=48, rows=2, c=(0, 0), tilt=0., wv=None):
    """a band wrapped on the cloth: outside, edges and back"""
    a = np.arange(n) / n * 2 * np.pi; V = []; 
    def rad(y):
        r = np.zeros(n)
        for i, t in enumerate(a):
            d = Vector((np.cos(t), 0, np.sin(t))); best = 0
            for tt in T:
                q = tt.ray_cast(Vector((c[0], y + tilt * np.sin(t), c[1])) + d * .32, -d, .32)
                if q[0] is not None: best = max(best, .32 - q[3])
            r[i] = best if best > .02 else np.nan
        ok = ~np.isnan(r); r = np.interp(a, a[ok], r[ok], period=2 * np.pi); k = np.array([1, 2, 3, 2, 1.]); return sum(np.roll(r, j - 2) * k[j] for j in range(5)) / 9
    ym = (y0 + y1) / 2; r = np.maximum(rad(y0), np.maximum(rad(ym), rad(y1))); prof = [(y0, -.006), (y0, off), (y0 + .003, off + .002)] + ([(ym, off + .0025)] if rows > 1 else []) + [(y1 - .003, off + .002), (y1, off), (y1, -.006)]
    for y, o in prof: V.append(np.stack([c[0] + np.cos(a) * (r + o), y + tilt * np.sin(a), c[1] + np.sin(a) * (r + o)], 1))
    m = len(prof); V = np.concatenate(V); F = np.array([[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(m - 1) for i in range(n)]); return V, F, (a, r)
def onfront(T, x, y, back=False, side=None):
    best = None
    for t in T:
        q = t.ray_cast(Vector((x, y, -.5 if back else .5)), Vector((0, 0, 1 if back else -1)), .7)
        if q[0] is not None and (best is None or (q[0][2] < best[0][2] if back else q[0][2] > best[0][2])): best = q
    return (np.array(best[0]), np.array(best[1])) if best else None
def ribbon(pts, nrm, w, h):
    """a stitched strip along points on the cloth"""
    p = np.array(pts); n = np.array(nrm); n /= np.linalg.norm(n, axis=1, keepdims=True); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); s = np.cross(n, t); s /= np.linalg.norm(s, axis=1, keepdims=True); w = np.broadcast_to(w, len(p))[:, None]
    V = np.stack([p - s * w / 2 - n * .003, p - s * w / 2 + n * h, p + s * w / 2 + n * h, p + s * w / 2 - n * .003], 1).reshape(-1, 3); m = len(p); F = [[i * 4 + j, i * 4 + j + 1, i * 4 + 5 + j, i * 4 + 4 + j] for i in range(m - 1) for j in range(3)]; F += [[0, 3, 2, 1], [m * 4 - 4, m * 4 - 3, m * 4 - 2, m * 4 - 1]]
    V, F = np.array(V), np.array(F); N = vnormals(V, tri(F)); 
    if (N[1::4] * n).sum(1).mean() < 0: F = F[:, ::-1]
    return V, F
def disc(p, n, r, h, k=10, dome=.4):
    n = n / np.linalg.norm(n); u = np.cross(n, [0, 1, 0.01]); u /= np.linalg.norm(u); v = np.cross(n, u); a = np.arange(k) / k * 2 * np.pi; c = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v; V = np.concatenate([p + c * r, p + c * r + n * h * .7, p + c * r * .8 + n * h, [p + n * h * (1 - dome * .5)]]); F = [[i, (i + 1) % k, k + (i + 1) % k, k + i] for i in range(k)] + [[k + i, k + (i + 1) % k, 2 * k + (i + 1) % k, 2 * k + i] for i in range(k)]; T = tri(np.array(F)); T = np.concatenate([T, [[2 * k + i, 2 * k + (i + 1) % k, 3 * k] for i in range(k)]]); 
    if ((np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])).sum(0) @ n) < 0: T = T[:, ::-1]
    return V, T
class Bag:
    def __init__(s): s.V, s.F, s.p, s.n = [], [], [], 0
    def add(s, V, F, part): s.V.append(V); s.F.append(tri(np.asarray(F)) + s.n); s.p.append(np.full(len(V), float(part))); s.n += len(V)
    def get(s): return np.concatenate(s.V), np.concatenate(s.F), np.concatenate(s.p)
def bones(V, src):
    """weights from the nearest cloth"""
    T = bvh(src['V'], src['F']); return carry(V, src['V'], src['F'], src['W'], T)
def hard(name, bag, src, near=(), arm=None, at=None, kind='body', skirt=None):
    V, F, p = bag.get(); W = bones(V, src); add(name, V, F, W, p, len(F), kind, at, arm, near, sm=0, sk=skirt)
def cuffs(src, bag, L=.026, r0=.0):
    P_ = P
    for S, s in (('Left', 1), ('Right', -1)):
        m = (src['arm'] > .5) & (src['V'][:, 0] * s > 0); at = src['at']; e = at[m].max(); w = m & (at > e - .03); q = src['V'][w]; a, h = P_[S + 'ForeArm'], P_[S + 'Hand']; d = (h - a) / np.linalg.norm(h - a); u = np.cross(d, [0, 0, 1.]); u /= np.linalg.norm(u); v = np.cross(d, u); c = q.mean(0); c = c + d * ((q - c) @ d).max(); r = np.linalg.norm((q - c) - np.outer((q - c) @ d, d), axis=1); R_ = np.percentile(r, 55); k = 20; A = np.arange(k) / k * 2 * np.pi; C = np.cos(A)[:, None] * u * 1.06 + np.sin(A)[:, None] * v * .94; prof = [(-L - .012, R_ * .98 - .004), (-L - .012, R_ + .0035), (-L * .5, R_ + .0045), (.004, R_ + .004), (.006, R_ + .001), (-.004, R_ - .003), (-L, R_ - .004)]; V = np.concatenate([c + d * t + C * rr for t, rr in prof]); F = np.array([[j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i] for j in range(len(prof) - 1) for i in range(k)]); N = vnormals(V, tri(F)); 
        if (N[k:2 * k] * C).sum(1).mean() < 0: F = F[:, ::-1]
        bag.add(V, F, src.get('cp', 0)); p = c + d * (-L * .5) + (u * -1.06 * 0 + v * .94 * -1) * (R_ + .004); bag.add(*disc(p, -v if True else v, .0055, .003, 8), 9)
def collar(bag, body, T, points=True, part=0, gap=.13):
    """a soft stand collar with turned-down points, inside the ring the noose needs"""
    nk = P['Neck']; c = np.array([0, nk[2] + .013]); n = 40; a = np.pi / 2 + np.linspace(gap, 2 * np.pi - gap, n); V = []; fr = np.maximum(0, np.sin(a)); prof = [(-.030, .0725), (-.012, .0705), (.012, .0675), (.024, .0685), (.022, .0735), (.004, .0790), (-.014, .0835), (-.015, .0815), (.0, .0765)]
    for t, r in prof:
        pt = np.where(fr > .8, (fr - .8) / .2, 0); down = -.016 * fr - (.020 * pt if t < 0 and r > .0755 and points else 0); V.append(np.stack([c[0] + np.cos(a) * r, nk[1] + .012 + t + down, c[1] + np.sin(a) * r * 1.05 + (.004 * pt if r > .075 else 0)], 1))
    V = np.concatenate(V); m = len(prof); F = np.array([[j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i] for j in range(m - 1) for i in range(n - 1)]); N = vnormals(V, tri(F)); o = V - np.array([c[0], nk[1], c[1]]); 
    k = slice(5 * n, 6 * n); 
    if (N[k] * o[k]).sum(1).mean() < 0: F = F[:, ::-1]
    bag.add(V, F, part)
def placket(bag, T, y0, y1, w, part, btn, x=0., nb=5, bx=0., h=.0022, br=.0058):
    pts, nn = [], []
    for y in np.linspace(y0, y1, 22):
        q = onfront(T, x, y)
        if q: pts.append(q[0]); nn.append(q[1] * np.sign(q[1][2] or 1))
    pts = np.array(pts); k = np.array([1, 2, 1]) / 4; pts[1:-1, 2] = np.maximum(pts[1:-1, 2], np.convolve(pts[:, 2], k, 'valid')); 
    if part is not None: bag.add(*ribbon(pts, nn, w, h), part)
    for y in np.linspace(y0 - (y0 - y1) * .06, y1 + (y0 - y1) * .06, nb):
        q = onfront(T, x + bx, y); 
        if q: n = q[1] * np.sign(q[1][2] or 1); bag.add(*disc(q[0] + n * (h if part is not None else .001), n * [.3, .3, 1], br, .0032), btn)
# ---- cloth
A = dict(sh=sh, ve=ve)
body_near = [B_['bm']]
def garment(n, g, part, l0, l1, kind='body', near=(), only=None, sk_=None):
    F = g['F'] if only is None else g['F'][only]; ks = [k for k in ('V', 'W', 'at', 'arm', 'sk') if k in g and g[k] is not None]; f, ar, _ = sub(F, *[np.asarray(g[k]) for k in ks]); q = dict(zip(ks, ar)); pt = part if np.isscalar(part) else None
    if not np.isscalar(part): pt = sub(F, np.asarray(part))[1][0]
    for sfx, m in (('', l0), ('_l', l1)): add(n + sfx, q['V'], f, q['W'], pt, m, kind, q.get('at'), q.get('arm'), near, sk=q.get('sk') if sk_ else None)
which = sys.argv[2].split(',') if len(sys.argv) > 2 else None; go = lambda k: which is None or k in which
if go('shirt'): garment('shirt', sh, 0, 4200, 1300, near=[B_['tr'], B_['bm']])
if go('shirtv'): garment('shirtv', sh, 0, 3000, 1000, near=[B_['ve'], B_['tr'], B_['bm']], only=under(sh['V'], sh['F'], (ve['V'], ve['F'])))
if go('shirto'):  # the condemned man's shirt, unbuttoned to the breastbone
    F = sh['F'][under(sh['V'], sh['F'], (ve['V'], ve['F']))]; X_ = np.concatenate([sh['W'], sh['at'][:, None], sh['arm'][:, None]], 1); V = sh['V']; g = np.where((V[:, 2] > .0) & (np.abs(V[:, 0]) < .12), np.abs(V[:, 0]) - (.006 + np.clip(V[:, 1] - 1.31, -.05, 1) * .33), .1); r = trim(V, F, X_, g); f, (v, x_), _ = sub(tri(r[1]), r[0], r[2]); so = dict(V=v, F=f, W=x_[:, :67], at=x_[:, 67], arm=x_[:, 68]); garment('shirto', so, 0, 3000, 1000, near=[B_['ve'], B_['tr'], B_['bm']])
if go('neck'):
    for n, g, y0 in (('skinn', bm, 1.40), ('skino', bm, 1.24), ('skinf', bf, 1.38)):
        V, F = g['V'], tri(np.asarray(g['F'])); c = V[F].mean(1); nk = P['Neck']; k = (c[:, 1] > y0) & (np.abs(c[:, 0]) < .13) & (c[:, 1] < nk[1] + .075 - .25 * (c[:, 2] - nk[2])) & ((c[:, 2] > -.02) | (c[:, 1] > 1.42)); garment(n, dict(V=V, F=F, W=np.asarray(g['W'], float)), 8, 900, 260, near=[B_['sh' if g is bm else 'shf']], only=k)
if go('shirtc'): m = under(sh['V'], sh['F'], (co['V'], co['F'])) & (sh['arm'][sh['F']].mean(1) < .2); garment('shirtc', sh, 0, 1200, 420, near=[B_['co'], B_['tr'], B_['bm']], only=m)
if go('trousers'): garment('trousers', tr, 1, 3400, 1200, 'legs', near=[B_['sh'], B_['bm']])
if go('trousersc'): garment('trousersc', tr, 1, 2800, 900, 'legs', near=[B_['co'], B_['bm']], only=under(tr['V'], tr['F'], (co['V'], co['F']), .02))
if go('vest'): garment('vest', ve, 3, 3000, 1000, near=[B_['sh'], B_['tr']])
if go('coat'): garment('coat', co, 2, 7000, 2300, near=[B_['sh'], B_['tr']], sk_=True)
if go('boots'): garment('boots', bo, 4, 2600, 700, 'legs', near=[B_['tr']])
if go('kerch'): garment('kerch', ke, 7, 1500, 500, near=[B_['sh'], B_['bm']])
if go('shirtf'): garment('shirtf', shf, 0, 4000, 1300, near=[B_['sk'], B_['bf']])
if go('skirt'): sk['sk'] = np.clip(1.0 - sk['V'][:, 1], 0, 1); garment('skirt', sk, 6, 3600, 1300, 'skirt', near=[B_['shf']], sk_=True)
# ---- sewn-on parts
if go('trims'):
    SB = bvh(sh['V'], sh['F'][sh['arm'][sh['F']].max(1) < .3])
    SF = bvh(shf['V'], shf['F'][shf['arm'][shf['F']].max(1) < .3])
    b = Bag(); collar(b, bm, None); placket(b, [B_['sh']], 1.44, 1.02, .030, 0, 9, nb=7); sh['cp'] = 0; cuffs(sh, b); hard('t_shirt', b, sh, [B_['sh'], B_['bm']])
    b = Bag(); collar(b, bm, None); placket(b, [B_['sh']], 1.44, 1.31, .030, 0, 9, nb=3); cuffs(sh, b); hard('t_shirtv', b, sh, [B_['sh'], B_['ve'], B_['bm']])
    b = Bag(); collar(b, bm, None, gap=.62); cuffs(sh, b); hard('t_shirto', b, sh, [B_['sh'], B_['ve'], B_['bm']])
    b = Bag(); collar(b, bm, None); placket(b, [B_['sh']], 1.44, 1.04, .030, 0, 9, nb=6); hard('t_shirtc', b, sh, [B_['sh'], B_['co'], B_['bm']])
    b = Bag(); T = [B_['ve']]; placket(b, T, 1.255, 1.015, .004, 3, 9, x=.014, nb=5, bx=-.012, h=.0016, br=.0072)
    for s in (1, -1):
        for y, w in ((1.085, .075), (1.235, .06)):
            pts, nn = [], []
            for x in np.linspace(.055, .055 + w, 7):
                q = onfront(T, x * s, y + (x - .055) * .16)
                if q: pts.append(q[0]); nn.append(q[1] * np.sign(q[1][2] or 1))
            if len(pts) > 3: b.add(*ribbon(pts, nn, .011, .0024), 3)
    q = onfront(T, 0, 1.122); pts = []; 
    for t in np.linspace(0, 1, 13):
        x = -.012 + .10 * t; y = 1.128 - .040 * np.sin(t * np.pi) * (1 - .35 * t); q = onfront(T, x, y); pts.append(q[0] + q[1] * np.sign(q[1][2]) * .003)
    b.add(*ribbon(pts, [[0, .2, 1]] * 13, .0032, .0016), 10); hard('t_vest', b, ve, T)
    for nm, T, src in (('belt', [B_['tr'], SB], tr), ('beltv', [B_['tr'], B_['ve']], tr)):
        b = Bag(); V, F, (a, r) = ring(T, .985, 1.021, .003, 56, tilt=.0); N = vnormals(V, tri(F)); F = F if (N[56 * 3:56 * 4] * np.stack([np.cos(a), a * 0, np.sin(a)], 1)).sum() > 0 else F[:, ::-1]; b.add(V, F, 5); z = np.interp(np.pi / 2, a, r) + .006
        for x0, x1, y0, y1 in ((-.027, .027, 1.019, 1.026), (-.027, .027, .980, .987), (-.027, -.020, .987, 1.019), (.020, .027, .987, 1.019), (-.003, .003, .987, 1.019)): 
            V = np.array([[x, y, zz] for zz in (z - .004, z + .0025) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]); b.add(V, [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], 10)
        hard(nm, b, src, T)
    b = Bag() # braces over the shirt
    for s in (1, -1):
        pts, nn = [], []; T = B_['sh']
        for t in np.linspace(0, 1, 34):
            if t < .5: u = t / .5; x, y, d = .085 - .012 * u + .02 * u ** 3, 1.02 + .40 * u, None; o = Vector((x * s, y, .5)); q = T.ray_cast(o, Vector((0, 0, -1)), .8)
            if t >= .5: u = (t - .5) / .5; y = 1.42 - .40 * u; x = .093 * (1 - u) ** .8 - .045 * u; o = Vector((x * s, y, -.5)); q = T.ray_cast(o, Vector((0, 0, 1)), .8)
            if .44 < t < .56: a = (t - .44) / .12; o = Vector((.093 * s, 1.75, .06 - .12 * a - .02)); q = T.ray_cast(o, Vector((0, -1, 0)), .6)
            if q[0] is not None: n = np.array(q[1]); d = np.array([0, 0, 1 if t < .44 else -1]) if not .44 < t < .56 else np.array([0, 1, 0]); n = n * np.sign(n @ d or 1); pts.append(np.array(q[0])); nn.append(n)
        pts = np.array(pts); nn = np.array(nn); k = np.array([1, 2, 1]) / 4
        for _ in range(3): pts[1:-1] = np.stack([np.convolve(pts[:, j], k, 'valid') for j in range(3)], 1); nn[1:-1] = np.stack([np.convolve(nn[:, j], k, 'valid') for j in range(3)], 1)
        b.add(*ribbon(pts + nn * .0025, nn, .030, .002), 5)
    hard('braces', b, sh, [B_['sh']])
    b = Bag(); shf['cp'] = 0; T = [B_['shf']]; collar(b, bf, None, points=False); placket(b, T, 1.43, 1.08, .020, 0, 9, nb=9, br=.0045); cuffs(shf, b, L=.04); hard('t_shirtf', b, shf, [B_['shf'], B_['bf']])
    b = Bag(); V, F, (a, r) = ring([B_['sk'], SF], 1.045, 1.088, .002, 48); N = vnormals(V, tri(F)); F = F if (N[48 * 3:48 * 4] * np.stack([np.cos(a), a * 0, np.sin(a)], 1)).sum() > 0 else F[:, ::-1]; b.add(V, F, 6); hard('waist', b, sk, [B_['shf']])
if go('hands'): import exp_hands; exp_hands.run(OUT)
write(sys.argv[1]); import pickle; pickle.dump(OUT, open(sys.argv[1] + '.pkl', 'wb'))
