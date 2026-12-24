# the skeleton at rest: name, parent, joint (x to its left side, y up, z to the nose); every bone rests unturned
import numpy as np, sdf
H = sdf.H
B = [('back', None, (0, 1.40, -.24)), ('hips', 'back', (0, 1.48, -.54)), ('chest', 'back', (0, 1.42, .02)), ('neck1', 'chest', (0, 1.36, .36)), ('neck2', 'neck1', (0, 1.53, .585)), ('neck3', 'neck2', (0, 1.70, .80)), ('head', 'neck3', (0, 1.875, .975)),
     ('jaw', 'head', H(.115, -.035)), ('earL', 'head', (.052, 1.962, 1.045)), ('earR', 'head', (-.052, 1.962, 1.045)), ('dock', 'hips', (0, 1.535, -1.045))]
FL = [('scap', 'chest', (.140, 1.48, .20)), ('hum', 'scap', (.172, 1.165, .480)), ('fore', 'hum', (.160, 1.005, .285)), ('fcan', 'fore', (.150, .540, .330)), ('fpas', 'fcan', (.146, .213, .315)), ('fhoof', 'fpas', (.147, .084, .392))]
HL = [('fem', 'hips', (.135, 1.33, -.80)), ('tib', 'fem', (.185, 1.025, -.535)), ('hcan', 'tib', (.150, .665, -.988)), ('hpas', 'hcan', (.146, .248, -.956)), ('hhoof', 'hpas', (.147, .084, -.872))]
for s, m in (('L', 1), ('R', -1)):
    for S in (FL, HL): names = {n for n, _, _ in S}; B += [(n + s, p + s if p in names else p, (x * m, y, z)) for n, p, (x, y, z) in S]
N = [b[0] for b in B]; ID = {n: i for i, n in enumerate(N)}; PAR = [-1 if b[1] is None else ID[b[1]] for b in B]; POS = np.array([b[2] for b in B], float)
TAILS = dict(back=(0, 1.42, .02), hips=(0, 1.44, -.98), chest=(0, 1.36, .36), neck1=(0, 1.53, .585), neck2=(0, 1.70, .80), neck3=(0, 1.875, .975), head=H(.52, -.01), jaw=H(.54, -.085), earL=(.068, 2.12, 1.085), earR=(-.068, 2.12, 1.085), dock=(0, 1.41, -1.18))
for s, m in (('L', 1), ('R', -1)):
    for S, end in ((FL, (.148, .02, .46)), (HL, (.148, .02, -.80))):
        for i, (n, _, _) in enumerate(S): e = S[i + 1][2] if i + 1 < len(S) else end; TAILS[n + s] = (e[0] * m, e[1], e[2])
