# view.py out.png mode : the raw half mirrored, seen from the side, front quarter, behind, or the head close
import sys; sys.path.insert(0, '/home/claude/art'); sys.path.insert(0, '/home/claude/horse'); from bpyu import *; import sdf
out, mode = sys.argv[1], sys.argv[2]; q = np.load(sys.argv[3] if len(sys.argv) > 3 else '/home/claude/horse/raw.npz'); P, F = q['P'], q['F']
Zz = lambda v: np.stack([v[:, 2], v[:, 0], v[:, 1]], 1)  # nose to +x
S = reset(1300 if mode not in ('head','face','hside') else 1000, 760, 12, 'interior.exr', .6, .6); m = mat('h', color=(.20, .085, .04), rough=.42); e = mat('e', color=(.01, .006, .004), rough=.05)
mesh(S, 'a', Zz(P), F, mt=m); PM = P * [-1, 1, 1]; mesh(S, 'b', Zz(PM), F[:, ::-1], mt=m)
for s in (1, -1): bpy.ops.mesh.primitive_uv_sphere_add(radius=sdf.EYE_R, location=(sdf.EYE[2], s * sdf.EYE[0], sdf.EYE[1]), segments=32, ring_count=16); bpy.context.object.data.materials.append(e); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_plane_add(size=20); bpy.context.object.data.materials.append(mat('g', color=(.35, .3, .25), rough=.9))
l = bpy.data.lights.new('s', 'SUN'); l.energy = 3.5; l.angle = .05; o = bpy.data.objects.new('s', l); S.collection.objects.link(o); o.rotation_euler = (.9, .3, .5)
C = dict(hside=((1.3, 3.1, 1.78), (1.22, 0, 1.76), 18), side=((.12, 8.2, 1.10), (.12, 0, 1.08), 24), front=((5.6, 3.9, 1.5), (.15, 0, 1.05), 24), back=((-5.4, 4.0, 1.6), (.05, 0, 1.05), 24), head=((2.35, 1.15, 1.85), (1.28, 0.03, 1.74), 32), face=((3.0, .35, 1.7), (1.25, 0, 1.75), 24), leg=((1.6, 1.7, .6), (.36, .12, .5), 30), hleg=((-.2, 2.4, .7), (-.85, .12, .62), 34))
cam(S, *C[mode]); render(S, out)
