import sys, numpy as np; sys.path.insert(0, '/home/claude/horse'); import sdf, mesh
P, F = mesh.mc(sdf.body, (0, 1.36, .84), (.16, 2.16, 1.58), float(sys.argv[1])); np.savez('/home/claude/horse/head.npz', P=P, F=F); print(len(P))
