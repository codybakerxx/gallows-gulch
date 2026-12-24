import sys, struct, json, numpy as np
from sew import *
import mh
def glb(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); o = 28 + n; T = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}; C = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)
    def ac(i): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; return np.frombuffer(b, T[a['componentType']], a['count'] * C[a['type']], o + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], -1)
    p = J['meshes'][0]['primitives'][0]; return ac(p['attributes']['POSITION']).astype(float), ac(p['indices']).reshape(-1, 3).astype(int), ac(p['attributes']['TEXCOORD_0']).astype(float), J
V, F, U, J = glb('/home/claude/gallows-gulch/assets/models/LeePerrySmith.glb'); print(V.shape, V.min(0), V.max(0), J['nodes'][:2])
h = mh.Human(gender=0.0, muscle=.4, weight=.45, height=.5); fv, fu = mh.faces(h.r); P = h.P; fv = [f for f in fv if max(f) < 13380]; hd = P[:13380][:, 1] > 5.6; print('mh y', P[:13380].min(0), P[:13380].max(0)); m, r = h.meta, h.r; print(list(m.keys())[:20])
S = cam_ = None
def render(items, out, views, w=900, ht=900, lens=85):
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
    for k, (v, f, x) in enumerate(items): v = v.copy(); v[:, 0] += x; o = mesh(S, 'o%d' % k, Zm(v), f); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    return S
