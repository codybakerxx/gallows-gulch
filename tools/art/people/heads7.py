# preview: heads with hair, beards, hats
import sys; from heads4 import *; import bpyu; from sew import bpy
O = pickle.load(open(sys.argv[1], 'rb')); TX = '/home/claude/gallows-gulch/assets/textures/'; back = lambda p: (p - np.array([0, 1.578, -.008])) / .0555
SETS = eval(sys.argv[2]); out = sys.argv[3]; rots = eval(sys.argv[4]); CO = dict(brown=(.16, .09, .05), black=(.03, .025, .02), grey=(.42, .4, .38), red=(.3, .11, .04), felt=(.2, .12, .07), dark=(.04, .03, .025), straw=(.6, .45, .24), red2=(.35, .04, .02), cloth=(.03, .028, .026))
def hm(name, tex, c):
    m = bpyu.mat(name, tex, rough=.55, alpha=True); n = m.node_tree; b = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); t = next(x for x in n.nodes if x.type == 'TEX_IMAGE'); mx = n.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; mx.inputs[1].default_value = tuple(2.2 * x * 1.6 for x in c); n.links.new(t.outputs[0], mx.inputs[0]); n.links.new(mx.outputs[0], b.inputs['Base Color']); t.image.colorspace_settings.name = 'Non-Color'; return m
R = bpyu.reset(1500, int(1500 / len(SETS) * 1.12 * 1), 14, 'interior.exr', 1.1)
for k, (hd, items) in enumerate(SETS):
    a = rots[k % len(rots)]; rot = lambda v: np.stack([v[:, 0] * math.cos(a) + v[:, 2] * math.sin(a) + (k - (len(SETS) - 1) / 2) * 5.2, -(-v[:, 0] * math.sin(a) + v[:, 2] * math.cos(a)), v[:, 1]], 1)
    v = V if hd == 'scan' else pickle.load(open(f'/home/claude/art/g/head_{hd}.pkl', 'rb')); bpyu.mesh(R, 'h%d' % k, rot(v), Fh, U, Fh, bpyu.mat('m%d' % k, TX + 'Map-COL.jpg' if hd == 'scan' else f'/tmp/skin_{hd}.png', TX + 'Infinite-Level_02_Tangent_SmoothUV.jpg', rough=.5, nstr=.7))
    for j, (n, c) in enumerate(items):
        g = O[n] if n in O else O[n + '_' + hd]; f = np.array(g['F']); mt = hm('x%d_%d' % (k, j), TX + ('hair_m.webp' if not n.startswith('hair_w') else 'hair_w.webp'), CO[c]) if g['PT'][0] == 12 else bpyu.mat('x%d_%d' % (k, j), color=CO[c], rough=.9); bpyu.mesh(R, 'x%d_%d' % (k, j), rot(back(g['P'])), f, g['UV'], f, mt)
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = len(SETS) * 5.2; o = bpy.data.objects.new('c', c); R.collection.objects.link(o); R.camera = o; o.location = (0, -60, 1.0); o.rotation_euler = (math.pi / 2, 0, 0); c.clip_end = 1000; bpyu.render(R, out)
