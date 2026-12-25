from heads0 import *
import bpyu
from PIL import Image, ImageDraw
def ortho(v, f, uv, tex, out, c, half, side, w=760):
    S = bpyu.reset(w, w, 12, 'studio.exr' if False else 'interior.exr', 1.0); mt = bpyu.mat('m', tex, rough=.6); o = bpyu.mesh(S, 'h', Zm(v), f, uv, f if uv is not None and len(uv) == len(v) else None, mt) if uv is not None and not isinstance(uv, tuple) else bpyu.mesh(S, 'h', Zm(v), f, uv[0], uv[1], mt)
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = half * 2; o = bpy.data.objects.new('c', cd); S.collection.objects.link(o); S.camera = o; C = Vector((c[0], -c[2], c[1])); d = Vector((1, 0, 0)) if side else Vector((0, -1, 0)); o.location = C + d * 30 * half / 4; o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cd.clip_end = 1000; bpyu.render(S, out)
    im = Image.open(out).convert('RGB'); dr = ImageDraw.Draw(im); step = half / 8
    for i in range(-8, 9):
        q = w / 2 + i * w / 16; dr.line([(q, 0), (q, w)], fill=(0, 255, 255) if i % 2 else (255, 255, 0)); dr.line([(0, q), (w, q)], fill=(0, 255, 255) if i % 2 else (255, 255, 0))
        h = (-c[2] + i * step * -1 * -1) if side else c[0] + i * step; 
        dr.text((q + 2, 2), '%.2f' % (c[2] - i * step if side else c[0] + i * step), fill=(255, 0, 0)); dr.text((2, q + 1), '%.2f' % (c[1] - i * step), fill=(255, 0, 0))
    im.save(out)
if __name__ == '__main__':
    k = sys.argv[1]
    if k == 'scan':
        for s in (0, 1): ortho(V, F.tolist(), U * [1, -1] + [0, 1], '/home/claude/gallows-gulch/assets/textures/Map-COL.jpg', f'/tmp/h_scan{s}.png', (0, 1.6, 0), 2.8, s)
    else:
        r0 = h.r; A, B = mh.faces(r0); q = [(a, b) for a, b in zip(A, B) if max(a) < 13380 and P[a][:, 1].min() > 5.0]; 
        for s in (0, 1): ortho(P[:13380], [a for a, b in q], (r0['uvs'].reshape(-1, 2), [b for a, b in q]), mh.A + 'textures/skin_young_caucasian_female.jpg', f'/tmp/h_mh{s}.png', (0, 6.7, .6), 1.4, s)
