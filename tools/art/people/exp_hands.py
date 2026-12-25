# hands and gloves with every finger on the game's joints
from export import *
import mh
def run(OUTD):
    h = mh.Human(gender=1.0, muscle=.58, weight=.55, height=.5); fv, fu = mh.faces(h.r); b = load('body_m'); hb = [i for n, i in IX.items() if 'Hand' in n]; w = b['W'][:, hb].sum(1); uv = h.r['uvs'].reshape(-1, 2)
    keep = [(f, u) for f, u in zip(fv, fu) if max(f) < 13380 and (w[f].mean() > .5 or (b['arm'][f].min() > .5 and b['at'][f].min() > b['L'] - .055))]
    F = tri(np.array([f if len(f) == 4 else f + [f[-1]] for f, u in keep])); U = np.concatenate([uv[np.array([u if len(u) == 4 else u + [u[-1]] for f, u in keep])[:, [0, 1, 2]]], uv[np.array([u if len(u) == 4 else u + [u[-1]] for f, u in keep])[:, [0, 2, 3]]]]) if False else None
    # face corners keep their own texture coordinates
    A = []; UU = []
    for f, u in keep:
        for k in range(1, len(f) - 1): A.append([f[0], f[k], f[k + 1]]); UU.append([uv[u[0]], uv[u[k]], uv[u[k + 1]]])
    A = np.array(A); UU = np.array(UU); V = b['V']; N = vnormals(V, tri(np.asarray(b['F']))); right = V[A][:, :, 0].mean(1) < 0; 
    # both hands read the same picture: the left hand's islands; forearm corners outside it clamp to the wrist
    u0, u1, v0, v1 = .567, .770, .005, .203; Q = UU.copy(); cx = (.009879 + .763) / 2; Q[right, :, 0] = 2 * ((UU[~right][:, :, 0].max() + UU[right][:, :, 0].min()) / 2) - Q[right][:, :, 0]
    bad = (Q[..., 0] < u0) | (Q[..., 1] > v1); 
    Q = np.stack([(Q[..., 0] - u0) / (u1 - u0), (Q[..., 1] - v0) / (v1 - v0)], 2); Q[bad.any(1)] = [.5, .55]; Q = np.clip(Q, .002, .998)
    # decimate with texture coordinates by going through Blender with a uv layer
    def dec(n):
        used, inv = np.unique(A, return_inverse=True); f = inv.reshape(-1, 3); v = V[used]; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; o = mesh(S, 'h', Zm(v), f); l = o.data.uv_layers.new(name='u'); l.data.foreach_set('uv', Q.reshape(-1)); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / len(f)); m.use_collapse_triangulate = True; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); q = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', q); g = np.zeros(len(e.loops) * 2); e.uv_layers[0].data.foreach_get('uv', g); lv = np.zeros(len(e.loops), int); e.loops.foreach_get('vertex_index', lv); return Ym(q.reshape(-1, 3)), lv.reshape(-1, 3), g.reshape(-1, 3, 2)
    T = bvh(V, tri(np.asarray(b['F']))); Fb = tri(np.asarray(b['F'])); X_ = np.concatenate([b['W'], N], 1)
    for nm, n, off in (('hands', 3000, 0), ('hands_l', 900, 0), ('gloves', 2600, .0017), ('gloves_l', 800, .0017)):
        p, f, q = dec(n); Y = carry(p, V, Fb, X_, T); wt, nn = Y[:, :67], Y[:, 67:]; nn /= np.linalg.norm(nn, axis=1, keepdims=True); p = p + nn * off; o = ao(p, nn, [T], .06); 
        o = .35 + .65 * o
        if off:  # gauntlet flare at the wrist
            for S, s in (('Left', 1), ('Right', -1)):
                e, hh = P[S + 'ForeArm'], P[S + 'Hand']; d = (hh - e) / np.linalg.norm(hh - e); m = p[:, 0] * s > 0; t = (p - hh) @ d; k = np.clip((-t - .005) / .045, 0, 1) * m; c = hh + np.outer(t, d); r = p - c; p = p + r / np.linalg.norm(r, axis=1, keepdims=True) * (k * .006)[:, None]
        B, NB = fit.tobind(p, wt, REF, nn); F3, uv3, src = split(f, q, None); s4 = np.argsort(-wt, 1)[:, :4]; w4 = np.take_along_axis(wt, s4, 1); w4 /= w4.sum(1, keepdims=True); OUTD[nm] = dict(P=B[src], N=NB[src], UV=uv3, J=s4[src], W=w4[src], AO=o[src], PT=np.full(len(src), 11.), F=F3); print(nm, len(src), 'v', len(F3), 't', B.min(0).round(2), B.max(0).round(2))
if __name__ == '__main__':
    import export; run(OUT); write('/tmp/hands.glb')
    from PIL import Image; T_ = mh.A + 'textures/skin_old_caucasian_male.jpg'; im = Image.open(T_).convert('RGB'); s = im.size[0]; im.crop((int(.567 * s), int((1 - .203) * s), int(.770 * s), int((1 - .005) * s))).resize((512, 512), Image.LANCZOS).save('/tmp/hand_crop.png')
