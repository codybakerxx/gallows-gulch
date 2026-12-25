import sys, json, numpy as np; sys.path.insert(0, '/home/claude/horse'); import rig
from scipy.optimize import least_squares; from scipy.interpolate import CubicSpline
N = 24; D2 = np.pi / 180; I = rig.ID; P = rig.POS
ang = lambda a, b: np.arctan2(b[2] - a[2], -(b[1] - a[1]))
CH = dict(F=['scap', 'hum', 'fore', 'fcan', 'fpas', 'fhoof'], H=['fem', 'tib', 'hcan', 'hpas', 'hhoof']); TOE = dict(F=np.array([.148, .0, .458]), H=np.array([.148, .0, -.806]))
def chain(k): J = [P[I[n + 'L']] for n in CH[k]] + [TOE[k]]; A = np.array([ang(J[i], J[i + 1]) for i in range(len(J) - 1)]); L = np.array([np.linalg.norm((J[i + 1] - J[i])[1:]) for i in range(len(J) - 1)]); return J, A, L
def trunk(ty, tz, pit, hips, chest):  # world place of the hip and shoulder-blade tops; rotations about x, nose down +
    def R(p, c, a): y, z = p[1] - c[1], p[2] - c[2]; return np.array([p[0], c[1] + y * np.cos(a) - z * np.sin(a), c[2] + y * np.sin(a) + z * np.cos(a)])
    b = P[I['back']]; t = np.array([0, ty, tz]); out = {}
    for k, bone, extra, top in (('H', 'hips', hips, 'femL'), ('F', 'chest', chest, 'scapL')): j = R(P[I[bone]], b, pit); out[k] = j + (R(P[I[top]], P[I[bone]], pit + extra) - P[I[bone]]) + t
    return out
def fk(top, A):  # A = angles from straight down, forward +, each in the world
    p = [top[1:]]; 
    for a, l in zip(A, L_): p.append(p[-1] + l * np.array([-np.cos(a), np.sin(a)]))
    return np.array(p)
def cyc(v, n=N):  # old frames -> n, round and round
    v = np.asarray(v, float); x = np.arange(len(v) + 1) / len(v); return CubicSpline(x, np.append(v, v[0]), bc_type='periodic')(np.arange(n) / n)
def cycs(v, n=N): V = np.unwrap(np.radians(v)); return cyc(V, n)
def solve(k, tops, toe, wt, pri, wp, straight, hoofw, flat, smooth=.10):
    global L_; J, A0, L = chain(k); L_ = L; n = len(tops); m = len(L)
    def res(x):
        a = x.reshape(n, m); r = []
        c = np.cumsum(L * -np.cos(a), 1) if 0 else None
        y = np.stack([t[1] for t in tops])[:, None] - np.cumsum(L * np.cos(a), 1); z = np.stack([t[2] for t in tops])[:, None] + np.cumsum(L * np.sin(a), 1)
        r += [(y[:, -1] - toe[:, 0]) * wt * 14, (z[:, -1] - toe[:, 1]) * wt * 14]; r += [((a - pri) * wp).ravel()]
        r += [np.minimum(y[:, -2] - .055, 0) * 30, np.minimum(y[:, -1], 0) * 40, np.minimum(y[:, -3] - .12, 0) * 30]                                  # nothing under the ground
        if k == 'F': kn = a[:, 2] - a[:, 3]; r += [np.minimum(kn + .05, 0) * 6, (kn - (A0[2] - A0[3])) * straight * 3.0, np.maximum(kn - 2.1, 0) * 4, np.minimum(a[:, 1] + 1.75, 0) * 3]
        else: hk = a[:, 2] - a[:, 1]; r += [np.minimum(hk - .30, 0) * 6, np.maximum(hk - 2.2, 0) * 4, np.minimum(a[:, 0] - a[:, 1] - .45, 0) * 6, np.maximum(a[:, 0] - a[:, 1] - 2.5, 0) * 4]
        r += [(a[:, -1] - A0[-1]) * flat * 4, np.maximum(a[:, -1] - A0[-1] - .15, 0) * wt * .6]
        d = np.roll(a, -1, 0) - 2 * a + np.roll(a, 1, 0) if n > 1 else a * 0; r += [(d * smooth * 8).ravel()]
        return np.concatenate([np.ravel(q) for q in r])
    x0 = np.where(np.isfinite(pri), pri, A0).ravel(); s = least_squares(res, x0, max_nfev=200); a = s.x.reshape(n, m); y = np.stack([t[1] for t in tops])[:, None] - np.cumsum(L * np.cos(a), 1); z = np.stack([t[2] for t in tops])[:, None] + np.cumsum(L * np.sin(a), 1); print(k, 'cost', round(s.cost, 3), 'toe miss', np.round(np.hypot(y[:, -1] - toe[:, 0], z[:, -1] - toe[:, 1]) * (wt > .9), 3).max()); return a - A0
def pack(name, dur, ty, tz, pit, hips, chest, neck, head, legs, extra={}):
    n = len(ty); W = {b: np.zeros(n) for b in rig.N}  # world turns about x (nose down +) ; leg deltas are forward +, so minus
    W['back'] = pit; W['hips'] = pit + hips; W['chest'] = pit + chest; W['dock'] = pit + hips
    for i, b in enumerate(('neck1', 'neck2', 'neck3')): W[b] = pit + chest + neck[i]
    W['head'] = W['jaw'] = W['earL'] = W['earR'] = pit + chest + head
    for s in 'LR':
        for k in 'FH':
            for i, b in enumerate(CH[k]): W[b + s] = -legs[k + s][:, i]
    A = {}
    for i, b in enumerate(rig.N): p = rig.PAR[i]; a = W[b] - (W[rig.N[p]] if p >= 0 else 0); A[b] = a
    for k, v in extra.items(): A[k] = A[k] + v
    return dict(name=name, dur=dur, n=n, ty=np.round(ty, 4).tolist(), tz=np.round(tz, 4).tolist(), a={b: np.round(v / D2, 2).tolist() for b, v in A.items() if np.abs(v).max() > 1e-3})
CL = {}
# ---- gallop: timing and leg angles from the old horse's fifteen frames, feet set down flat and held to the ground
G_ = {}; exec(open('/home/claude/horse/gait.py').read().split('ang=lambda')[0], G_); F, V, L_IDX = G_['F'], G_['V'], G_['L']
wv = F[:, np.where((V[:,2]>.05)&(V[:,2]<.35)&(V[:,1]>1.5)&(np.abs(V[:,0])<.12))[0]].mean(1); cv = F[:, np.where((V[:,2]>-.95)&(V[:,2]<-.65)&(V[:,1]>1.5)&(np.abs(V[:,0])<.12))[0]].mean(1); hv = F[:, np.where((V[:,2]>1.2)&(V[:,1]>1.3))[0]].mean(1)
hp = np.array([0.0, 0.1, -1.7, -3.3, -5.2, -6.7, -6.5, -6.5, -5.5, -3.3, 0.9, 4.3, 6.6, 7.6, 4.4])
my = (wv[:, 1] + cv[:, 1]) / 2; opit = np.arctan2(wv[:, 1] - cv[:, 1], wv[:, 2] - cv[:, 2]); ph = np.arange(N) / N; fr = ph * 15
ty = (cyc(my) - my.min()) * .58 - .045; tz = ph * 0; pit = -(cyc(opit) + 2.2 * D2) * .75; hips = (1.5 - 7.5 * np.cos((fr - 9.6) / 15 * 2 * np.pi)) * D2; chest = (2.0 * np.cos((fr - 9.6) / 15 * 2 * np.pi)) * D2
na = np.arctan2(hv[:, 1] - wv[:, 1], hv[:, 2] - wv[:, 2]) - opit; nk = -(cyc(na) - na[[0, 1, 2, 3]].mean()) * .8 + 7 * D2; neck = [nk * .55, nk * .85, nk]; head = (cyc(hp) - 0) * D2 * .8 + 2 * D2
T = [trunk(ty[i], 0, pit[i], hips[i], chest[i]) for i in range(N)]; legs = {}; ST = dict(HR=10.7, HL=12.4, FR=14.5, FL=17.3); TD = dict(HR=-.32, HL=-.30, FR=.90, FL=.95); DUR = 2.9; VEL = .385
omy = cyc(my); otz = cyc((wv[:, 2] + cv[:, 2]) / 2); 
for k in 'HF':
    J, A0, L_ = chain(k)
    for s in 'RL':
        q_ = np.stack([F[:, i].mean(1) for i in L_IDX[s + k.lower()]], 1); toe_y, toe_z = cyc(q_[:, 4, 1]), cyc(q_[:, 4, 2]); A = [np.degrees(np.arctan2((q_[:, i + 1] - q_[:, i])[:, 2], -(q_[:, i + 1] - q_[:, i])[:, 1])) for i in range(4)]; A = [cycs(a) for a in A]
        u = (fr - ST[k + s]) % 15; st = u <= DUR; near = np.clip(1 - np.minimum(np.abs(u - DUR), np.abs(15 - u)) / 1.2, 0, 1)
        ty_ = np.where(st, 0.0, np.maximum(toe_y - omy + my.min() + ty + .045 - .02, .02)); tz_ = np.where(st, TD[k + s] - VEL * u, toe_z - (.0 if k == 'F' else -.06)); 
        if k == 'H': tz_ = np.where(st, tz_, np.maximum(tz_, -1.78))
        wt = np.where(st, 2.2, .35); half = (u - DUR / 2) / (DUR / 2); pri = np.zeros((N, len(A0))); wp = np.full((N, len(A0)), .5)
        if k == 'F':
            prot = cycs([np.degrees(np.arctan2(b, a)) for a, b in zip(q_[:, 0, 1] - q_[:, 4, 1] + .25, q_[:, 4, 2] - q_[:, 0, 2])]); pri[:, 0] = A0[0] - .22 * -prot * 1; pri[:, 0] = A0[0] + .20 * prot; pri[:, 1] = A0[1] + .42 * prot; pri[:, 2] = A[0] + 5 * D2; pri[:, 3] = A[1] + 4 * D2; pri[:, 4] = A[2] - 10 * D2; pri[:, 5] = A[3] - 5 * D2; wp[:, :2] = 1.2
            load = np.where(st, np.cos(half * np.pi / 2), 0); pri[:, 4] = np.where(st, A0[4] + .50 * load, pri[:, 4]); str_ = np.where(st & (u < DUR * .8), 1.0, 0)
        else:
            sx = q_[:, 0]; hipo = wv * 0 + cv; fem = cyc(np.arctan2(sx[:, 2] - (cv[:, 2] + .0) , -(sx[:, 1] - (cv[:, 1] - .33)))); pri[:, 0] = np.clip(fem + 12 * D2, .15, 1.75); pri[:, 1] = A[0] + 12 * D2; pri[:, 2] = A[1]; pri[:, 3] = A[2] - 10 * D2; pri[:, 4] = A[3]; load = np.where(st, np.cos(half * np.pi / 2), 0); pri[:, 3] = np.where(st, A0[3] + .50 * load, pri[:, 3]); str_ = 0
        flat = np.where(st, np.clip((DUR * .82 - u) / .4, 0, 1), 0); legs[k + s] = solve(k, [t[k] for t in T], np.stack([ty_, tz_], 1), wt, pri, wp, str_, 0, flat)
ears = np.full(N, 34.) * D2
CL['gallop'] = pack('gallop', 1.5, ty, tz, pit, hips, chest, neck, head, legs, dict(earL=-ears, earR=-ears, dock=np.full(N, -18.) * D2))
# ---- walk: four beats, near hind, near fore, off hind, off fore
STR = 1.62; DU = .63; ty = -.012 + .012 * np.cos(4 * np.pi * (ph - .30)); pit = .6 * D2 * np.cos(4 * np.pi * (ph - .05)); hips = 1.2 * D2 * np.cos(4 * np.pi * ph); chest = ph * 0; nk = (3 + 4.0 * np.cos(4 * np.pi * (ph - .36))) * D2; neck = [nk * .5, nk * .8, nk]; head = (3 + 3.0 * np.cos(4 * np.pi * (ph - .42))) * D2
T = [trunk(ty[i], 0, pit[i], hips[i], chest[i]) for i in range(N)]; legs = {}
for k in 'HF':
    J, A0, L_ = chain(k)
    for s, o in (('L', 0), ('R', .5)):
        u = (ph - o - (0 if k == 'H' else .25)) % 1; st = u <= DU; c = TOE[k][2] + (.02 if k == 'F' else .02); half = STR * DU / 2; w = np.clip((u - DU) / (1 - DU), 0, 1); e = w * w * (3 - 2 * w); lift = .115 if k == 'F' else .085
        tz_ = np.where(st, c + half - STR * u, c - half + 2 * half * (w + .06 * np.sin(2 * np.pi * w) * -1)); ty_ = np.where(st, 0, .004 + lift * np.sin(np.pi * np.power(w, .75))); wt = np.where(st, 2.2, 1.2); pr = np.where(st, (tz_ - c), tz_ - c) / .9; pri = np.tile(A0, (N, 1)); wp = np.full((N, len(A0)), .35); b = np.sin(np.pi * np.power(w, .7)) * ~st; ld = np.where(st, np.sin(np.pi * np.clip(u / DU, 0, 1)), 0)
        if k == 'F': pri[:, 0] += .16 * pr; pri[:, 1] += .30 * pr; pri[:, 2] += .55 * pr + .38 * b; pri[:, 3] += .70 * pr - .75 * b; pri[:, 4] += .55 * pr - 1.05 * b + .22 * ld; pri[:, 5] += .5 * pr - 1.25 * b; wp[:, :2] = 1.4; str_ = np.where(st & (u < DU * .86), 1.0, 0)
        else: pri[:, 0] += .30 * pr + .22 * b; pri[:, 1] += .55 * pr - .22 * b; pri[:, 2] += .60 * pr + .02 * b; pri[:, 3] += .5 * pr - .85 * b + .20 * ld; pri[:, 4] += .5 * pr - 1.1 * b; wp[:, 0] = 1.0; str_ = 0
        flat = np.where(st, np.clip((DU * .84 - u) / .06, 0, 1), 0); legs[k + s] = solve(k, [t[k] for t in T], np.stack([ty_, tz_], 1), wt, pri, wp, str_, 0, flat)
ears = np.zeros(N); CL['walk'] = pack('walk', 1.3, ty, tz * 0, pit, hips, chest, neck, head, legs, {})
# ---- poses of one frame: grazing, a hind leg at rest
def pose(name, toes, ty=0., pit=0., hips=0., chest=0., neck=(0, 0, 0), head=0., extra={}, pr={}):
    T = trunk(ty, 0, pit * D2, hips * D2, chest * D2); legs = {}
    for k in 'HF':
        J, A0, L_ = chain(k)
        for s in 'LR': y, dz, fl = toes.get(k + s, (0, 0, 1)); a = np.array(A0)[None].copy(); a += np.array(pr.get(k + s, [0] * len(A0)))[None]; legs[k + s] = solve(k, [T[k]], np.array([[y, TOE[k][2] + dz]]), np.array([2.2]), a, np.full((1, len(A0)), .5), np.array([1.0 if y == 0 else 0]), 0, np.array([fl]))
    o = lambda v: np.array([v * D2]); return pack(name, 1, np.array([ty]), np.array([0.]), o(pit), o(hips), o(chest), [o(n) for n in neck], o(head), legs, {k: o(v) for k, v in extra.items()})
def tipy(c, n):  # how high the end of a bone is
    W = {}; O = {}
    for b in range(len(rig.N)):
        p = rig.PAR[b]; W[b] = c['a'].get(rig.N[b], [0])[0] * D2 + (W[p] if p >= 0 else 0); d = P[b][1:] - (P[p][1:] if p >= 0 else 0); q = W[p] if p >= 0 else 0; O[b] = (O[p] if p >= 0 else np.array([c['ty'][0], 0])) + [d[0] * np.cos(q) - d[1] * np.sin(q), d[0] * np.sin(q) + d[1] * np.cos(q)]
    b = I[n]; d = np.array(rig.TAILS[n])[1:] - P[b][1:]; q = W[b]; return O[b][0] + d[0] * np.cos(q) - d[1] * np.sin(q)
for k_ in np.arange(1.0, 1.8, .02):
    CL['graze'] = pose('graze', dict(FL=(0, .24, 1), FR=(0, -.22, 1), HL=(0, .05, 1), HR=(0, -.08, 1)), ty=-.045, pit=3.5, neck=(40 * k_, 64 * k_, 74 * k_), head=50 * k_ ** .5, chest=2.5)
    if tipy(CL['graze'], 'head') < .085: break
print('graze', k_, tipy(CL['graze'], 'head'))
CL['rest'] = pose('rest', dict(HR=(0.0, .10, 0)), ty=-.012, neck=(6, 9, 11), head=9, hips=1, pr=dict(HR=[.12, -.16, .10, -.2, -.75]))
json.dump(CL, open('/home/claude/horse/clips.json', 'w')); print({k: (v['n'], len(v['a'])) for k, v in CL.items()})
# ---- a sheet of stick figures to look at
from PIL import Image, ImageDraw
def world(c, i):
    W = {}; O = {}
    for b in range(len(rig.N)):
        n = rig.N[b]; p = rig.PAR[b]; a = c['a'].get(n, [0] * c['n'])[i] * D2; W[b] = a + (W[p] if p >= 0 else 0)
        if p < 0: O[b] = P[b][1:] + [c['ty'][i], c['tz'][i]]
        else: d = P[b][1:] - P[p][1:]; q = W[p]; O[b] = O[p] + [d[0] * np.cos(q) - d[1] * np.sin(q), d[0] * np.sin(q) + d[1] * np.cos(q)]
    return W, O
def tip(W, O, n): b = I[n]; d = np.array(rig.TAILS[n])[1:] - P[b][1:]; q = W[b]; return O[b] + [d[0] * np.cos(q) - d[1] * np.sin(q), d[0] * np.sin(q) + d[1] * np.cos(q)]
im = Image.new('RGB', (6 * 300, 10 * 215), (255, 255, 255)); dr = ImageDraw.Draw(im); k = 0
for nm in ('gallop', 'walk', 'graze', 'rest'):
    c = CL[nm]
    for i in range(c['n']):
        ox, oy = (k % 6) * 300 + 135, (k // 6) * 215 + 200; W, O = world(c, i); pt = lambda p: (ox + p[1] * 85, oy - p[0] * 85); dr.line((ox - 130, oy, ox + 160, oy), fill=(200, 200, 255)); dr.text((ox - 130, oy - 190), f'{nm} {i}')
        for b in range(len(rig.N)):
            n = rig.N[b]; col = (200, 60, 60) if n[-1] == 'R' else ((40, 40, 160) if n[-1] == 'L' else (90, 90, 90)); ch = [j for j in range(len(rig.N)) if rig.PAR[j] == b]
            for j in ch: dr.line((*pt(O[b]), *pt(O[j])), fill=col if n[-1] in 'LR' else (90, 90, 90), width=2)
            if not ch: dr.line((*pt(O[b]), *pt(tip(W, O, n))), fill=col, width=3)
        k += 1
im.save('/tmp/anim.png')
