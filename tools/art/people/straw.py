# a tile of straw, half a metre across, seamless: thousands of real little stalks piled in Blender and photographed from above (colour, normals, occlusion)
import bpy, math, random, os, numpy as np
from mathutils import Vector
OUT = "/home/claude/art/out/straw"; os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = "CYCLES"; S.cycles.samples = 64; S.cycles.use_denoising = False
S.render.resolution_x = S.render.resolution_y = 768; S.view_settings.view_transform = "Standard"; S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_depth = "16"
r = random.Random(5); L = 0.5; V = []; F = []; C = []
def stalk(x, y, z, a, l, w, col, til):
    ca, sa = math.cos(a), math.sin(a); K = 5; bend = (r.random() - .5) * .25 * l; ph = r.random() * 6.28
    for ox in (-L, 0, L):
        for oy in (-L, 0, L):
            if abs(x + ox) > L * .5 + l * .55 or abs(y + oy) > L * .5 + l * .55: continue
            b = len(V)
            for i in range(K):
                t = i / (K - 1) - .5; px = t * l; py = bend * (t * t * 4 - .5); cx = x + ox + ca * px - sa * py; cy = y + oy + sa * px + ca * py; cz = z + til * t * l; k = 1 + .12 * math.sin(ph + t * 9)
                for q in range(6): th = q / 5 * math.pi; V.append((cx - sa * math.cos(th) * w, cy + ca * math.cos(th) * w, cz + math.sin(th) * w * .8)); C.append((col[0] * k, col[1] * k, col[2] * k, 1))
            for i in range(K - 1):
                for q in range(5): F.append((b + i * 6 + q, b + i * 6 + q + 1, b + (i + 1) * 6 + q + 1, b + (i + 1) * 6 + q))
pal = [(.62, .45, .2), (.72, .55, .27), (.5, .35, .15), (.66, .5, .25), (.42, .3, .14), (.75, .6, .34), (.45, .4, .2)]
for i in range(5200):
    t = i / 5200; c = pal[r.randrange(len(pal))]; k = .8 + .4 * r.random(); a = r.gauss(0, .55) if r.random() < .75 else r.random() * 6.28
    stalk((r.random() - .5) * L, (r.random() - .5) * L, t * .035 + r.random() * .004, a, .05 + .12 * r.random(), .0011 + .0016 * r.random(), tuple(v * k for v in c), (r.random() - .5) * .16)
me = bpy.data.meshes.new("m"); me.from_pydata(V, [], F); at = me.color_attributes.new("C", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.array(C, np.float32).ravel())
for p in me.polygons: p.use_smooth = True
o = bpy.data.objects.new("o", me); S.collection.objects.link(o)
cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = L; co = bpy.data.objects.new("c", cam); co.location = (0, 0, 1); S.collection.objects.link(co); S.camera = co
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
def mk(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new("ShaderNodeOutputMaterial")
    if kind == "c": d = nt.nodes.new("ShaderNodeBsdfDiffuse"); vc = nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name = "C"; nt.links.new(vc.outputs[0], d.inputs[0]); nt.links.new(d.outputs[0], out.inputs[0])
    elif kind == "ao": d = nt.nodes.new("ShaderNodeBsdfDiffuse"); d.inputs[0].default_value = (.8, .8, .8, 1); nt.links.new(d.outputs[0], out.inputs[0])
    else:
        g = nt.nodes.new("ShaderNodeNewGeometry"); a = nt.nodes.new("ShaderNodeVectorMath"); a.operation = "MULTIPLY_ADD"; a.inputs[1].default_value = (.5, .5, .5); a.inputs[2].default_value = (.5, .5, .5); e = nt.nodes.new("ShaderNodeEmission"); nt.links.new(g.outputs["Normal"], a.inputs[0]); nt.links.new(a.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], out.inputs[0])
    return m
for k in ("c", "ao", "n"):
    me.materials.clear(); me.materials.append(mk(k)); S.view_settings.view_transform = "Raw" if k == "n" else "Standard"; S.render.filepath = f"{OUT}/{k}.png"; bpy.ops.render.render(write_still=True)
