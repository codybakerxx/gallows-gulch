import bpy, sys, numpy as np, math
sys.path.insert(0, '/home/claude/art'); import mh
W = '/home/claude/bl/lib/python3.13/site-packages/bpy/5.3/datafiles/studiolights/world/'
def reset(w=900, h=600, spp=48, hdri='sunset.exr', strength=1.0, rot=0):
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = spp; S.cycles.use_denoising = True
    S.render.resolution_x, S.render.resolution_y = w, h; S.view_settings.view_transform = 'AgX'
    wo = bpy.data.worlds.new('w'); S.world = wo; wo.use_nodes = True; n = wo.node_tree; e = n.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(hdri if hdri[0] == '/' else W + hdri)
    m = n.nodes.new('ShaderNodeMapping'); t = n.nodes.new('ShaderNodeTexCoord'); m.inputs['Rotation'].default_value[2] = rot; n.links.new(t.outputs['Generated'], m.inputs['Vector']); n.links.new(m.outputs['Vector'], e.inputs['Vector'])
    bg = next(x for x in n.nodes if x.type == 'BACKGROUND'); n.links.new(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength; return S
def cam(S, p, t, fov=35):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o; c.angle = math.radians(fov); o.location = p
    from mathutils import Vector; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); return o
def mat(name, diffuse=None, normal=None, color=(.8, .8, .8), rough=0.7, metal=0, alpha=False, nstr=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; b = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if diffuse:
        t = n.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(diffuse, check_existing=True); n.links.new(t.outputs[0], b.inputs['Base Color'])
        if alpha: n.links.new(t.outputs[1], b.inputs['Alpha'])
    if normal:
        t = n.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(normal, check_existing=True); t.image.colorspace_settings.name = 'Non-Color'; k = n.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value = nstr; n.links.new(t.outputs[0], k.inputs[1]); n.links.new(k.outputs[0], b.inputs['Normal'])
    return m
def mesh(S, name, V, F, UV=None, FU=None, mt=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist() if hasattr(V, 'tolist') else V, [], F if isinstance(F, list) else F.tolist()); me.update()
    if UV is not None:
        l = me.uv_layers.new(name='UVMap'); idx = np.array([i for f in FU for i in f]); l.data.foreach_set('uv', np.asarray(UV, np.float32)[idx].ravel())
    if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    if mt: me.materials.append(mt)
    return o
def render(S, f): S.render.filepath = f; S.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)
Z = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1) * 0.1  # MakeHuman y up dm -> Blender z up m
def human(S, h, x, skin, outfit=None, hair=None, shoes=None, extra=(), hide=()):
    T = mh.A + 'textures/'; off = np.array([x, 0, 0]); r = h.r; import json; C = json.load(open(mh.A + 'catalog.json')); F, FU = mh.faces(r); reg = r['regions']; dele = set()
    zoff = None
    def cat(kind, i): return next(o for o in C[kind] if o['id'] == i)
    items = []
    if outfit: items.append(('outfits', 'outfit_', outfit))
    if hair: items.append(('hair', 'hair_', hair))
    if shoes: items.append(('shoes', 'shoes_', shoes))
    items += list(extra)
    gz = Z(h.P[:13380])[:, 2].min(); off = off - np.array([0, 0, gz])
    for kind, pre, i in items:
        c = cat(kind, i); m, q, V = h.proxy(c['file'][8:-5]); mm = c['material']; f, fu = mh.faces(q); dele |= set(q['deleteVerts'].tolist()) if 'deleteVerts' in q else set()
        mt = mat(i, T + mm['diffuse'], T + mm['normal'] if mm.get('normal') else None, rough=mm['roughness'], alpha=mm['alpha'] != 'opaque'); mesh(S, i, Z(V) + off, f, q['uvs'].reshape(-1, 2), fu, mt)
    keep = [k for k, f in enumerate(F) if max(f) < 13380 and not any(v in dele for v in f)]
    mesh(S, 'skin', Z(h.P) + off, [F[k] for k in keep], r['uvs'].reshape(-1, 2), [FU[k] for k in keep], mat('sk', T + skin, rough=0.5))
    ce = C['eyes'][4]; m, q, V = h.proxy('eyes_high-poly'); f, fu = mh.faces(q); mesh(S, 'eyes', Z(V) + off, f, q['uvs'].reshape(-1, 2), fu, mat('ey', T + 'eyes_brown.png', rough=0.1))
