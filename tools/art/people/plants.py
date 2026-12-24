# renders the dry plants of the plain (sage sprigs, creosote, brush, bunchgrass) to one atlas of cut-outs: real little 3D sprigs under an even sky
import bpy, math, random, sys, os
import numpy as np
from mathutils import Vector, Matrix
OUT = "/home/claude/art/out/plants"; os.makedirs(OUT, exist_ok=True)
T = int(sys.argv[-1]) if sys.argv[-1].isdigit() else 512
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.render.engine = "CYCLES"; S.cycles.device = "CPU"; S.cycles.samples = 48; S.cycles.use_denoising = False; S.render.film_transparent = True
S.render.resolution_x = S.render.resolution_y = T; S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGBA"; S.view_settings.view_transform = "Standard"
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.8
sun = bpy.data.lights.new("s", "SUN"); sun.energy = 1.1; sun.angle = 0.6; so = bpy.data.objects.new("s", sun); so.rotation_euler = (math.radians(35), math.radians(20), 0); S.collection.objects.link(so)
cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = 1.0; co = bpy.data.objects.new("c", cam); co.location = (0, -5, 0.5); co.rotation_euler = (math.pi / 2, 0, 0); S.collection.objects.link(co); S.camera = co
mats = {}
def mat(name, lin, trans=0.35, rough=0.7):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new("ShaderNodeOutputMaterial"); d = nt.nodes.new("ShaderNodeBsdfDiffuse"); t = nt.nodes.new("ShaderNodeBsdfTranslucent"); mx = nt.nodes.new("ShaderNodeMixShader"); mx.inputs[0].default_value = trans
    vc = nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name = "C"
    nt.links.new(vc.outputs[0], d.inputs[0]); nt.links.new(vc.outputs[0], t.inputs[0]); nt.links.new(d.outputs[0], mx.inputs[1]); nt.links.new(t.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0]); return m
LEAF = mat("leaf", None)
class B:
    def __init__(s): s.v = []; s.f = []; s.c = []
    def tube(s, pts, r0, r1, col, n=5):
        base = len(s.v); P = [Vector(p) for p in pts]
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); a = t.cross(Vector((0.3, 1, 0.2))).normalized(); b = t.cross(a); r = r0 + (r1 - r0) * i / (len(P) - 1)
            for k in range(n): q = p + a * math.cos(k / n * 6.2832) * r + b * math.sin(k / n * 6.2832) * r; s.v.append(q); s.c.append(col)
        for i in range(len(P) - 1):
            for k in range(n): a = base + i * n + k; b = base + i * n + (k + 1) % n; s.f.append((a, b, b + n, a + n))
    def leaf(s, p, d, up, L, W, col, bend=0.2, tip=None): # a little blade: a strip of quads, folded a touch and curved over
        d = d.normalized(); side = d.cross(up); side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0)); nrm = side.cross(d); base = len(s.v); K = 4; prof = [0.35, 1.0, 0.85, 0.08]
        for i in range(K):
            t = i / (K - 1); c = p + d * L * t + nrm * (-bend * L * t * t); w2 = W * prof[i] * 0.5; cc = tuple(col[j] * (1 - t) + (tip or col)[j] * t for j in range(3))
            s.v += [c - side * w2 + nrm * w2 * 0.3, c + side * w2 + nrm * w2 * 0.3]; s.c += [cc, cc]
        for i in range(K - 1): a = base + i * 2; s.f.append((a, a + 1, a + 3, a + 2))
    def done(s):
        me = bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in s.v], [], s.f); at = me.color_attributes.new("C", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.array([[*c, 1] for c in s.c], dtype=np.float32).ravel()); me.materials.append(LEAF); o = bpy.data.objects.new("o", me); S.collection.objects.link(o); return o
def srgb(h): return tuple(((c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def jit(r, c, k=0.18): f = 1 + (r.random() - 0.5) * 2 * k; g = 1 + (r.random() - 0.5) * k * 0.6; return (c[0] * f * g, c[1] * f, c[2] * f / g)
def curve(p, d, L, r, grav, n=7, wob=0.12):
    pts = [Vector(p)]; d = Vector(d).normalized(); st = L / (n - 1)
    for i in range(n - 1): d = (d + Vector(((r.random() - 0.5) * wob, (r.random() - 0.5) * wob, (r.random() - 0.5) * wob)) + Vector((0, 0, grav * st))).normalized(); pts.append(pts[-1] + d * st)
    return pts
def rv(r): return Vector((r.random() - 0.5, r.random() - 0.5, r.random() - 0.5)).normalized()
def sprig(seed, leafc, tipc, stemc, L, W, nb, dens, spread=1.0, clus=3, height=0.92, bare=0.0):
    r = random.Random(seed); b = B(); col = srgb(leafc); tip = srgb(tipc); st = srgb(stemc)
    main = curve((0, 0, -0.02), ((r.random() - 0.5) * 0.25, 0, 1), height * 0.86, r, 0.1, 9, 0.2); b.tube(main, 0.0085, 0.003, st)
    stems = [(main, 0.35)]
    for i in range(nb):
        t = 0.1 + 0.85 * (i + r.random() * 0.6) / nb; k = t * (len(main) - 1); j = min(int(k), len(main) - 2); p = main[j].lerp(main[j + 1], k - j); a = (1 if i % 2 else -1) * (0.55 + r.random() * 0.45) * spread
        d = Vector((math.sin(a), (r.random() - 0.5) * 0.9, math.cos(a))); LL = (0.5 * (1 - t) + 0.16) * (0.75 + r.random() * 0.5) * height; c = curve(p, d, LL, r, 0.9, 7, 0.22); b.tube(c, 0.0045, 0.0016, st, 4); stems.append((c, 0.12))
        for q in range(3): # twigs off the branch
            kk = (0.3 + 0.22 * q + 0.1 * r.random()) * 5.9; jj = min(int(kk), 5); pp = c[jj].lerp(c[jj + 1], kk - jj); dd = (c[jj + 1] - c[jj]).normalized() + rv(r) * 0.8; cc = curve(pp, dd, LL * 0.4, r, 0.8, 5, 0.25); b.tube(cc, 0.0022, 0.001, st, 3); stems.append((cc, 0.0))
    for c, start in stems:
        n = max(2, int(dens * sum((c[i + 1] - c[i]).length for i in range(len(c) - 1))))
        for i in range(n):
            t = start + (1 - start) * (i + r.random()) / n; 
            if r.random() < bare: continue
            k = t * (len(c) - 1); j = min(int(k), len(c) - 2); p = c[j].lerp(c[j + 1], k - j); ax = (c[j + 1] - c[j]).normalized()
            for q in range(clus): d = (ax * 0.8 + rv(r)).normalized(); lc = jit(r, col); b.leaf(p, d, rv(r), L * (0.65 + 0.6 * r.random()), W * (0.8 + 0.4 * r.random()), lc, 0.25, jit(r, tip))
    return b.done()
def grass(seed, n, h, basec, tipc, lean, heads=0, W=0.007, spread=0.075):
    r = random.Random(seed); b = B(); c0 = srgb(basec); c1 = srgb(tipc)
    for i in range(n):
        a = r.random() * 6.2832; q = r.random() ** 0.6; p = Vector((math.cos(a) * spread * q, math.sin(a) * spread * q, -0.02)); d = Vector((math.cos(a) * lean * (0.2 + q) + (r.random() - 0.5) * 0.35, math.sin(a) * lean * q, 1)); L = h * (0.45 + 0.6 * r.random()); c = curve(p, d, L, r, -2.2 * lean - 0.5 * r.random(), 9, 0.1)
        side = Vector((math.cos(a + 1.57 + r.random()), math.sin(a + 1.57) * 0.6, 0)).normalized(); base = len(b.v); k = 0.8 + 0.4 * r.random(); w = W * (0.6 + 0.7 * r.random())
        for j, pt in enumerate(c): t = j / 8; ww = w * (1 - t) ** 0.55 * 0.5 + 0.0004; cc = tuple((c0[m] * (1 - t) + c1[m] * t) * k for m in range(3)); b.v += [pt - side * ww, pt + side * ww]; b.c += [cc, cc]
        for j in range(8): a0 = base + j * 2; b.f.append((a0, a0 + 1, a0 + 3, a0 + 2))
        if i < heads: # a seed head: a comb of little husks along the last of the stalk
            for j in range(16): t = 0.72 + 0.28 * j / 16; kk = t * 8; jj = min(int(kk), 7); pp = c[jj].lerp(c[jj + 1], kk - jj); b.leaf(pp, (c[jj + 1] - c[jj]).normalized() + rv(r) * 0.55, rv(r), 0.024, 0.0065, jit(r, srgb("d9bd84"), 0.15))
    return b.done()
def brush(seed, col, n=11):
    r = random.Random(seed); b = B(); st = srgb(col)
    def grow(p, d, L, rad, dep):
        c = curve(p, d, L, r, 0.4, 6, 0.4); cc = jit(r, st, 0.2); b.tube(c, rad, rad * 0.55, cc, 4)
        if dep: 
            for q in range(3 if dep > 1 else 4): k = r.uniform(0.35, 1) * 4.9; j = int(k); grow(c[j].lerp(c[j + 1], k - j), (c[j + 1] - c[j]).normalized() + rv(r) * 0.95, L * r.uniform(0.45, 0.7), rad * 0.55, dep - 1)
    for i in range(n): a = (r.random() - 0.5) * 1.9; grow((0, 0, -0.02), (math.sin(a), (r.random() - 0.5) * 0.8, math.cos(a)), 0.42 * r.uniform(0.8, 1.2), 0.006, 3 if i < 6 else 2)
    return b.done()
TILES = [
    lambda: sprig(3, "8b9478", "a9ae92", "5d4d3c", 0.05, 0.013, 13, 46, 1.0, 3),
    lambda: sprig(8, "7f8a6d", "a2a987", "5a4a39", 0.048, 0.012, 15, 44, 1.15, 3),
    lambda: sprig(21, "5e6a3a", "87904f", "4b3c2e", 0.03, 0.011, 15, 48, 1.1, 3, 0.94, 0.25),
    lambda: brush(5, "7d6a55"),
    lambda: grass(2, 170, 0.95, "8d7a4e", "cdb27a", 0.45),
    lambda: grass(14, 140, 0.8, "7d6f49", "c0a66e", 0.95),
    lambda: grass(31, 85, 1.0, "8a784c", "d2b87f", 0.32, 34, 0.006, 0.06),
    lambda: sprig(44, "8c7452", "a58c63", "5f4c39", 0.055, 0.012, 11, 20, 1.0, 2, 0.95, 0.3),
]
for i, f in enumerate(TILES):
    k = 1.14 if i in (3, 4, 5, 6) else 1.0; cam.ortho_scale = k; co.location = (0, -5, 0.5 * k)
    o = f(); S.render.filepath = f"{OUT}/t{i}.png"; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(o)
