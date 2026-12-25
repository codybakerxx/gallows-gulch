import sys; from sew import *; import heads0, bpyu, hats; V, F = heads0.V, heads0.F; Fh = F[(V[:, 1] > -3.6)[F].all(1)]; r2 = lambda a, x: (lambda v: np.stack([v[:, 0] * math.cos(a) + v[:, 2] * math.sin(a) + x, -(-v[:, 0] * math.sin(a) + v[:, 2] * math.cos(a)), v[:, 1]], 1))
mode = sys.argv[1]; R = bpyu.reset(1500, 560, 14, 'interior.exr', 1.0); skin = bpyu.mat('s', color=(.5, .32, .24), rough=.6); X = []
def put(n, v, f, c, a, x, rough=.9, metal=0): bpyu.mesh(R, n, r2(a, x)(v), f, None, None, bpyu.mat(n, color=c, rough=rough, metal=metal))
if mode == 'cloth':
    H = load('hood'); B = load('band')
    for k, (g, a) in enumerate(((H, 0), (H, -.8), (B, 0), (B, -.8), (B, 2.6))): put('h%d' % k, V, Fh, (.5, .32, .24), a, (k - 2) * 5.4); put('c%d' % k, g['V'], g['F'], (.03, .028, .026) if g is H else (.3, .04, .02), a, (k - 2) * 5.4)
    W = 27; Y = .8
elif mode == 'hats':
    for k, kd in enumerate(('cattle', 'plains', 'boss', 'bowler', 'boater')):
        a = -.6; x = (k - 2) * 7.0; put('h%d' % k, V, Fh, (.5, .32, .24), a, x); p = hats.hat(kd); 
        for part, c in (('crown', (.16, .1, .06)), ('brim', (.16, .1, .06)), ('band', (.03, .02, .015)), ('sweat', (.2, .1, .05))):
            if part in p: v, f = hats.cat(p[part]); v = v + np.array([-.08, 2.62, .12]); put(part + kd, v, f, c if kd != 'boater' or part in ('band', 'sweat') else (.5, .38, .18), a, x)
    W = 36; Y = .8
else:
    for k, (o, a) in enumerate(((hats.holster(), -1.9), (hats.holster(), -.6), (hats.spur(), -2.2), (hats.wrist(), -.5))):
        for part, ps in o.items(): v, f = hats.cat(ps); put('%s%d' % (part, k), v * (1 if k < 2 else 2.2), f, dict(leather=(.12, .05, .02), wood=(.18, .07, .03), metal=(.5, .5, .5), rope=(.45, .33, .18))[part], a, (k - 1.5) * .28, .45 if part != 'rope' else .9, 1 if part == 'metal' else 0)
    W = 1.1; Y = -.08
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = W; o = bpy.data.objects.new('c', c); R.collection.objects.link(o); R.camera = o; o.location = (0, -60, Y + 60 * math.tan(.06)); o.rotation_euler = (math.pi / 2 - .06, 0, 0); c.clip_end = 1000; bpyu.render(R, f'/tmp/hv_{mode}.png')
