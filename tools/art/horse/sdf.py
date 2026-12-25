# the horse as a field: muscles, bones and tendons laid as rounded shapes that melt into one another. x to its side (one half: it is symmetric), y up, z toward the nose, metres.
import numpy as np
V = lambda *a: np.array(a, np.float32)
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * h * k / 6
def smax(a, b, k): return -smin(-a, -b, k)
def cap(p, a, b, ra, rb, sx=1.0):  # a tapered rod, squeezed sideways by sx (its width over its depth)
    q = p.copy(); mx = None
    a = V(*a); b = V(*b)
    if sx != 1.0:
        # squeeze about the rod's own line
        ab = b - a; t = np.clip(((q[..., 1] - a[1]) * ab[1] + (q[..., 2] - a[2]) * ab[2]) / (ab[1]**2 + ab[2]**2 + 1e-9), 0, 1); cx = a[0] + ab[0] * t; q[..., 0] = cx + (q[..., 0] - cx) / sx
    pa = q - a; ba = b - a; t = np.clip((pa @ ba) / (ba @ ba), 0, 1); d = np.linalg.norm(pa - t[..., None] * ba, axis=-1); r = ra + (rb - ra) * t; o = d - r
    if sx < 1: # the squeezed field runs too steep sideways: ease it
        n = np.abs(q[..., 0] - (a[0] + ba[0] * t)) / (d + 1e-6); o = o * (1 - n + n * sx)
    return o
def ell(p, c, r, ang=0.0, yaw=0.0):  # an ellipsoid, r = (x, y, z) half axes, turned by ang in the side view, by yaw seen from above
    q = p - V(*c); s, k = np.sin(ang), np.cos(ang); y = q[..., 1] * k + q[..., 2] * s; z = -q[..., 1] * s + q[..., 2] * k; x = q[..., 0]
    if yaw: s, k = np.sin(yaw), np.cos(yaw); x, z = x * k - z * s, x * s + z * k
    q = np.stack([x, y, z], -1); r = V(*r); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / (k1 + 1e-6)
def interp(z, zs, v):  # smooth through the points
    from scipy.interpolate import PchipInterpolator; o = np.argsort(zs); return PchipInterpolator(np.asarray(zs)[o], np.asarray(v)[o], extrapolate=True)(np.clip(z, min(zs), max(zs))).astype(np.float32)
# ---- the barrel: sections along the horse [z, top, bottom, half width, height of the widest place, how peaked the top is, how round the bottom]
T = np.array([
 [0.56, 1.36, 0.98, 0.130, 1.16, 2.0, 2.0], [0.44, 1.50, 0.935, 0.190, 1.15, 1.9, 2.1], [0.30, 1.615, 0.905, 0.222, 1.14, 1.6, 2.2], [0.14, 1.660, 0.885, 0.245, 1.14, 1.45, 2.2],
 [0.00, 1.632, 0.875, 0.278, 1.16, 1.65, 2.1], [-0.15, 1.592, 0.878, 0.305, 1.18, 1.95, 2.05], [-0.32, 1.578, 0.895, 0.318, 1.20, 2.1, 2.0], [-0.50, 1.590, 0.935, 0.308, 1.23, 2.15, 2.0], [-0.66, 1.622, 1.005, 0.280, 1.29, 2.0, 2.0],
 [-0.80, 1.638, 1.08, 0.255, 1.34, 1.9, 2.0], [-0.95, 1.605, 1.13, 0.215, 1.36, 1.9, 2.0], [-1.06, 1.53, 1.18, 0.150, 1.36, 1.9, 2.0]])
def barrel(p):
    z = p[..., 2]; z1 = z[0, 0] if z.ndim == 3 else z; g = lambda k: interp(z1, T[:, 0], T[:, k]); yt, yb, w, ym, nt, nb = [g(k) for k in range(1, 7)]
    x, y = np.abs(p[..., 0]), p[..., 1]; up = y >= ym; h = np.where(up, yt - ym, ym - yb); n = np.where(up, nt, nb); u = x / w; v = np.abs(y - ym) / h
    f = np.power(np.power(u, n) + np.power(v, n) + 1e-9, 1 / n); r = np.sqrt(x * x + (y - ym)**2); d = r * (1 - 1 / np.maximum(f, 1e-3)); d = np.where(f < 0.2, -np.minimum(w, h) * 0.8, d)
    e = np.maximum(np.maximum(z - 0.56, -1.06 - z), 0); return np.where(e > 0, np.sqrt(np.maximum(d, 0)**2 + e * e) + np.minimum(d, 0) * 0, d)
# ---- the head's own frame: s along it from the poll to the lips, n out through the face, x to the side
POLL = V(0, 1.935, 1.055); HD = V(0, -0.735, 0.678); HN = V(0, 0.678, 0.735)
H = lambda s, n, x=0.0: tuple(POLL + HD * s + HN * n + V(x, 0, 0)); HA = float(np.arctan2(-0.735, 0.678))  # (the angle that lays an ellipsoid's z along the head)
hang = -np.arctan2(0.735, 0.678)
EYE = V(*H(0.195, 0.022, 0.0835)); EYE_R = 0.0205
def head(p):
    e = lambda s, n, x, rx, rn, rs, a=0, yaw=0: ell(p, H(s, n, x), (rx, rn, rs), -hang + a, yaw)
    d = e(0.070, -0.006, 0, .070, .084, .110)                                            # the skull behind the brow
    d = smin(d, e(0.185, 0.012, 0, .086, .060, .125), .06)                              # the forehead, broad between the eyes
    d = smin(d, cap(p, H(.22, .024), H(.50, .016), .050, .035, .86), .05)                # the bridge of the nose
    d = smin(d, cap(p, H(.26, -.03, .022), H(.52, -.022, .016), .052, .040, .9), .05)      # the cheek below it, down to the muzzle
    jaw = e(0.190, -0.094, .040, .037, .106, .118, 0.12); d = smin(d, jaw, .038)          # the round of the jaw
    d = smin(d, cap(p, H(.27, -.115, .034), H(.50, -.082, .012), .036, .027), .04)       # the jawbone, forward to the chin
    d = smin(d, cap(p, H(.235, -.012, .078), H(.37, -.014, .056), .010, .007), .035)     # the ridge of bone under the eye
    d = smin(d, e(.558, -.020, .012, .046, .054, .058), .04)                             # the muzzle
    d = smin(d, e(.600, -.034, .008, .036, .036, .028), .03)                             # the upper lip
    d = smin(d, e(.572, -.079, .004, .031, .022, .036), .022)                            # the lower lip
    d = smin(d, e(.528, -.094, .000, .026, .022, .028), .025)                            # the chin
    d = smin(d, e(.532, .012, .040, .017, .025, .032, .5, .35), .022)                    # the wing of the nostril
    d = smin(d, cap(p, H(.140, .034, .070), H(.198, .046, .078), .013, .010), .040)      # the brow
    # the eye: a socket, lids round the ball
    er = np.linalg.norm(p - EYE, axis=-1); d = smax(d, -(er - EYE_R * 1.02), .008)
    lid = np.abs(er - EYE_R * 1.13) - .0032; q = (p - EYE) @ np.stack([HD, HN], 1).astype(np.float32); sl = q[..., 0] / .0245; open_ = q[..., 1] - .0015; gap = np.abs(open_ + .05 * q[..., 0]) - .0128 * np.sqrt(np.maximum(1 - sl * sl, 0)); lid = np.maximum(np.maximum(lid, -gap), er - .032); d = smin(d, lid, .009)
    # the nostril, a comma opening forward and to the side; the line of the mouth
    d = smax(d, -cap(p, H(.545, .020, .064), H(.572, -.006, .050), .0125, .0095), .009); d = smax(d, -cap(p, H(.530, .028, .050), H(.548, .012, .046), .008, .012), .010)
    m = np.minimum(cap(p, H(.492, -.052, .056), H(.565, -.060, .044), .0024, .0028), cap(p, H(.565, -.060, .044), H(.612, -.060, .0), .0028, .0028)); d = smax(d, -m, .014)
    return d
def ears(p):
    b, t = V(.052, 1.965, 1.045), V(.068, 2.125, 1.085); ax = (t - b) / np.linalg.norm(t - b); q = p - b; s = q @ ax; L = 0.165; u = np.clip(s / L, 0, 1); r = .0335 * np.sqrt(np.maximum(np.sin(np.pi * np.power(u * .93 + .07, .72)), 1e-4))
    fw = V(.42, -.18, .90); fw = fw - ax * (fw @ ax); fw /= np.linalg.norm(fw); sd = np.cross(ax, fw); a, c = q @ sd, q @ fw; rad = np.sqrt(a * a + (c * 1.15)**2); over = np.maximum(np.maximum(s - L, -s), 0); o = np.sqrt(np.maximum(rad - r, 0)**2 + over**2) + np.minimum(rad - r, 0)
    inn = np.sqrt(a * a * 1.35 + (c - .018 - .03 * np.maximum(.05 - s, 0) / .05)**2) - r * .80; o = smax(o, -smax(inn, .012 - s, .03), .006); return o
# the neck: sections [top y, z], [bottom y, z], half width
NK = np.array([[1.640, .16, 1.00, .50, .195], [1.672, .30, 1.10, .585, .172], [1.738, .485, 1.255, .635, .128], [1.835, .680, 1.440, .765, .093], [1.925, .865, 1.600, .905, .079], [1.985, .990, 1.690, 1.010, .074], [2.000, 1.050, 1.735, 1.065, .070]], np.float32)
def _spl(P, n):
    from scipy.interpolate import CubicSpline; t = np.linspace(0, 1, len(P)); return CubicSpline(t, P)(np.linspace(0, 1, n)).astype(np.float32)
def loft(p, S, n=44, sq=2.0):  # a tube through sections given by their two ends in the side view and a half width
    S = _spl(S, n); c = np.stack([(S[:, 0] + S[:, 2]) / 2, (S[:, 1] + S[:, 3]) / 2], 1); u = np.stack([S[:, 0] - S[:, 2], S[:, 1] - S[:, 3]], 1); hl = np.linalg.norm(u, axis=1) / 2; u /= 2 * hl[:, None]; tg = np.stack([u[:, 1], -u[:, 0]], 1); tg *= np.sign((np.gradient(c, axis=0) * tg).sum(1))[:, None]
    # which section a point lies in: where it crosses from the front of one to the back of the next
    yz = p[..., 1:]; sh = yz.shape[:-1]; one = yz.ndim == 4; q = (yz[0] if one else yz).reshape(-1, 2); f = np.stack([(q - c[i]) @ tg[i] for i in range(n)], 1); idx = np.clip((f > 0).sum(1) - 1, 0, n - 2); r = np.arange(len(q)); f0, f1 = f[r, idx], f[r, idx + 1]; t = np.clip(f0 / (f0 - f1 + 1e-9), 0, 1); mix = lambda A: A[idx] + (A[idx + 1] - A[idx]) * (t[:, None] if A.ndim > 1 else t)
    cc, uu, tt, h, w = mix(c), mix(u), mix(tg), mix(hl), mix(S[:, 4]); v = ((q - cc) * uu).sum(1); along = ((q - cc) * tt).sum(1); out = np.where((f[:, 0] < 0) | (f[:, -1] > 0), np.abs(along), 0)
    if one: k = (1,) + sh[1:]; v, h, w, out = [a.reshape(k) for a in (v, h, w, out)]
    else: v, h, w, out = [a.reshape(sh) for a in (v, h, w, out)]
    x = p[..., 0]; ff = np.power(np.power(np.abs(x) / w, sq) + np.power(np.abs(v) / h, sq) + 1e-9, 1 / sq); r = np.sqrt(x * x + v * v); d = r * (1 - 1 / np.maximum(ff, 1e-3)); d = np.where(ff < .25, -np.minimum(w, h) * .75, d); return np.where(out > 0, np.sqrt(np.maximum(d, 0)**2 + out * out), d)
def neck(p):
    d = loft(p, NK, sq=2.1)
    d = smin(d, cap(p, (0, 1.632, .24), (0, 1.700, .52), .034, .034), .08); d = smin(d, cap(p, (0, 1.700, .52), (0, 1.955, 1.0), .034, .030), .08)          # the crest
    d = smin(d, cap(p, (.125, 1.24, .505), (.050, 1.700, .985), .062, .040), .08)                                       # the long muscle from the jaw to the shoulder
    d = smin(d, cap(p, (.135, 1.52, .30), (.055, 1.80, .82), .060, .040), .09)                                         # the splenius, above it
    d = smin(d, cap(p, (.0, 1.24, .600), (.0, 1.665, .985), .048, .040), .06)                                           # the windpipe
    return d
F = dict(sh=(.175, 1.150, .520), el=(.165, 1.005, .285), kn=(.150, .540, .325), ft=(.146, .215, .318), co=(.147, .078, .398), toe=(.148, 0, .455))
B = dict(hp=(.145, 1.330, -.800), st=(.190, 1.020, -.520), hk=(.150, .660, -.985), ft=(.146, .250, -.945), co=(.147, .078, -.868), toe=(.148, 0, -.812))
def hoof(p, co, w=.061):  # a hoof: a cone cut off, sloping forward, flat below
    x, y, z = p[..., 0] - co[0], p[..., 1], p[..., 2]; h = .086; t = np.clip(y / h, -.2, 1.3); cz = co[2] + .012 + (1 - t) * .034; rx = w * (1.02 - .17 * t); rz = .072 - .017 * t
    zz = z - cz; rz2 = np.where(zz < 0, rz * .92, rz); f = np.sqrt((x / rx)**2 + (zz / rz2)**2) + 1e-6; d = np.sqrt(x * x + zz * zz) * (1 - 1 / f); d = np.where(f < .3, -.03, d); d = smax(d, -y + .0015, .004); return smax(d, y - h, .012)
def fore(p):
    s, e, k, f, c = F['sh'], F['el'], F['kn'], F['ft'], F['co']
    d = ell(p, (.140, 1.345, .325), (.080, .270, .130), -.60)                                # the shoulder blade and what lies on it
    d = smin(d, ell(p, (.178, 1.165, .455), (.068, .135, .110), -.25), .11)                 # the point of the shoulder
    d = smin(d, ell(p, (.190, 1.115, .265), (.066, .160, .135), .25), .10)                  # triceps
    d = smin(d, ell(p, (.080, 1.095, .500), (.092, .135, .085), -.15), .10)                 # the breast
    d = smin(d, cap(p, e, (.155, .935, .30), .080, .082, .8), .09)
    d = smin(d, cap(p, (.160, .940, .305), (.151, .680, .328), .086, .048, .80), .07)        # the forearm's bulge
    d = smin(d, cap(p, (.152, .80, .335), k, .050, .044, .88), .04)
    d = smin(d, cap(p, (.150, 1.03, .185), (.154, .89, .235), .032, .040), .06)             # the elbow
    d = smin(d, ell(p, (.150, .540, .332), (.0465, .066, .047)), .035); d = smin(d, ell(p, (.150, .560, .280), (.019, .028, .021)), .025)  # the knee, the bone behind it
    d = smin(d, cap(p, (.149, .50, .330), (.147, .25, .324), .0300, .0270, .94), .03)       # the cannon bone
    d = smin(d, cap(p, (.149, .525, .290), (.147, .235, .280), .0155, .0170, .9), .022)      # the tendons, a cord behind it
    d = smin(d, ell(p, (.146, .218, .312), (.0385, .042, .041)), .028); d = smin(d, ell(p, (.146, .196, .277), (.025, .027, .021)), .022)    # the fetlock
    d = smin(d, cap(p, (.146, .200, .325), (.147, .105, .384), .0325, .036, 1.0), .025); d = smin(d, ell(p, (.147, .096, .386), (.0455, .026, .050), -.35), .035)  # the pastern, the coronet
    return smin(d, hoof(p, c), .012)
def hind(p):
    h, s, k, f, c = B['hp'], B['st'], B['hk'], B['ft'], B['co']
    d = ell(p, (.125, 1.42, -.80), (.125, .175, .240), .10)                                 # the croup
    d = smin(d, ell(p, (.165, 1.500, -.590), (.055, .070, .085)), .12)                      # the point of the hip
    d = smin(d, ell(p, (.138, 1.250, -.940), (.108, .275, .165), .05), .10)                 # the hamstrings, down from the buttock
    d = smin(d, ell(p, (.175, 1.20, -.700), (.088, .250, .165), -.50), .10)                  # the thigh
    d = smin(d, ell(p, (.190, 1.035, -.560), (.066, .090, .080)), .09)                      # the stifle
    d = smin(d, cap(p, (.178, 1.05, -.660), (.160, .82, -.860), .115, .064, .74), .08)       # the gaskin
    d = smin(d, cap(p, (.152, 1.10, -.955), (.150, .80, -.970), .098, .046, .74), .08); d = smin(d, cap(p, (.158, 1.05, -.84), (.151, .82, -.925), .085, .045, .62), .06)
    d = smin(d, cap(p, (.160, .86, -.850), (.151, .69, -.962), .060, .043, .82), .05); d = smin(d, cap(p, (.150, .88, -.965), (.150, .735, -1.030), .026, .021), .045)  # to the hock; the cord to its point
    d = smin(d, ell(p, (.150, .712, -1.028), (.024, .042, .029), .3), .03); d = smin(d, ell(p, (.150, .650, -.978), (.042, .074, .053), .12), .035); d = smin(d, cap(p, (.150, .70, -1.028), (.150, .57, -.992), .023, .019), .03)     # the hock and its point
    d = smin(d, cap(p, (.150, .60, -.968), (.146, .285, -.950), .0325, .0290, .92), .03); d = smin(d, cap(p, (.150, .60, -1.003), (.146, .27, -.992), .0170, .0180, .9), .022)  # cannon, tendons
    d = smin(d, ell(p, (.146, .250, -.954), (.0395, .043, .042)), .028); d = smin(d, ell(p, (.146, .228, -.990), (.025, .028, .021)), .022)
    d = smin(d, cap(p, (.146, .232, -.940), (.147, .108, -.882), .033, .036, 1.0), .025); d = smin(d, ell(p, (.147, .096, -.876), (.0450, .026, .049), -.35), .035)
    return smin(d, hoof(p, c, .058), .012)
def dock(p): return cap(p, (0, 1.545, -1.02), (0, 1.40, -1.185), .045, .020)
def body(p, fine=True):
    q = p.copy(); q[..., 0] = np.sqrt(q[..., 0]**2 + .009**2); d = barrel(q); d = smin(d, neck(q), .12); d = smin(d, fore(q), .10); d = smin(d, hind(q), .11); d = smin(d, dock(q), .05)
    d = smin(d, cap(q, (.0, .975, .46), (.0, .925, .12), .060, .050), .10)                    # the breastbone
    d = smin(d, head(q), .032); d = smin(d, ears(q), .016)
    if fine: d = d + detail(q)
    return d
def groove(p, pts, w, depth):  # a soft furrow along a line laid on the skin
    m = 1e9
    for a, b in zip(pts[:-1], pts[1:]): m = np.minimum(m, cap(p, a, b, 0, 0))
    return depth * np.exp(-(m / w)**2)
def detail(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; d = np.zeros_like(x)
    # furrows between the muscles
    d += groove(p, [(.20, 1.52, .16), (.215, 1.30, .33), (.20, 1.17, .40)], .022, .006)     # down the shoulder blade's spine
    d += groove(p, [(.17, 1.50, .06), (.25, 1.27, .12), (.25, 1.05, .16), (.20, .98, .20)], .034, .008)  # behind the triceps
    d += groove(p, [(.13, 1.42, .52), (.15, 1.25, .60)], .025, .007)
    d += groove(p, [(.06, 1.70, 1.00), (.10, 1.45, .74), (.12, 1.28, .62)], .016, .008)       # the jugular furrow
    d += groove(p, [(.20, 1.50, -.62), (.265, 1.28, -.55), (.235, 1.06, -.47)], .030, .008)   # the flank
    d += groove(p, [(.17, 1.52, -.88), (.225, 1.30, -.80), (.20, 1.06, -.78)], .020, .007)    # between thigh and hamstrings
    d += groove(p, [(.12, 1.50, -1.03), (.17, 1.28, -.98), (.16, 1.05, -.92)], .016, .006)
    d += groove(p, [(.20, .98, .34), (.185, .80, .345), (.17, .66, .335)], .010, .004); d += groove(p, [(.21, .95, .275), (.19, .78, .295), (.17, .64, .305)], .010, .004)
    d += groove(p, [(.23, .98, -.70), (.21, .84, -.84), (.18, .72, -.93)], .012, .005)
    # ribs, just felt through the coat
    rb = np.sin((z * 1.0 + (y - 1.2) * .28) * 2 * np.pi / .062); d -= .0007 * rb * np.exp(-((z + .20) / .20)**2) * np.exp(-((y - 1.18) / .16)**2) * (x > .15)
    # veins on the inside of the skin of the face, forearm and belly
    for a, b, c, r in [(H(.26, -.055, .082), H(.36, -.035, .062), H(.44, .0, .052), .0035), (H(.30, -.045, .075), H(.40, -.03, .058), H(.50, -.02, .05), .003), ((.20, 1.0, .16), (.285, 1.0, -.1), (.27, 1.02, -.36), .005), ((.08, .92, .36), (.085, .78, .35), (.10, .64, .34), .004), ((.10, .86, -.80), (.115, .76, -.90), (.125, .66, -.95), .0045)]:
        d -= groove(p, [a, b, c], r * 1.6, r * .9)
    return d
