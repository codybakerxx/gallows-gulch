import sys; which = sys.argv[1].split(',') if len(sys.argv) > 1 else None
from heads4 import *; import heads4, bpyu; from sew import bpy
X = lambda **k: {('head/' if a.startswith('head') else a.split('_')[0] + '/') + a.replace('_', '-') if '/' not in a else a: b for a, b in k.items()}
def T(s): return {a.split('=')[0]: float(a.split('=')[1]) for a in s.split()}
VAR = {
 'w1': dict(shape=dict(k=1.15, nk=-1.3, gender=0.0, muscle=.35, weight=.45, height=.5, extra=T('nose/nose-point-up=.2 head/head-oval=.5 chin/chin-width-decr=.7 chin/chin-height-decr=.4 head/head-invertedtriangular=.35 mouth/mouth-lowerlip-volume-incr=.5 mouth/mouth-upperlip-volume-incr=.5')), skin='skin_young_caucasian_female.jpg', brow='eyebrow002', lips=(1.12, .84, .84)),
 'w2': dict(shape=dict(nk=-1.3, gender=0.0, muscle=.4, weight=.75, height=.5, old=.75, extra=T('head/head-round=.5 neck/neck-double-incr=.5 nose/nose-scale-horiz-incr=.3')), skin='skin_old_caucasian_female.jpg', brow='eyebrow010', browc=(.16, .13, .11)),
 'w3': dict(shape=dict(k=1.15, nk=-1.3, race='african', gender=0.0, muscle=.4, weight=.5, height=.5, extra=T('head/head-oval=.4 chin/chin-width-decr=.7 chin/chin-height-decr=.3 nose/nose-scale-horiz-incr=.4 nose/nose-hump-decr=.8 mouth/mouth-lowerlip-volume-incr=.6 mouth/mouth-upperlip-volume-incr=.6 mouth/mouth-scale-vert-incr=.4')), skin='skin_young_african_female.jpg', brow='eyebrow002', browc=(.02, .014, .01), lips=(1.05, .8, .85)),
 'm1': dict(shape=dict(gender=1.0, muscle=.3, weight=.25, height=.5, old=1.0, extra=T('nose/nose-hump-incr=.6 nose/nose-scale-vert-incr=.4 cheek/l-cheek-volume-decr=.6 cheek/r-cheek-volume-decr=.6 head/head-age-incr=.5')), skin='skin_old_caucasian_male.jpg', brow='eyebrow011', browc=(.30, .28, .26)),
 'm2': dict(shape=dict(gender=1.0, muscle=.5, weight=.95, height=.5, old=.35, extra=T('neck/neck-double-incr=.8 head/head-round=.5 nose/nose-volume-incr=.5')), skin='skin_middleage_caucasian_male.jpg', brow='eyebrow009', browc=(.07, .045, .03), keep=.35),
 'm3': dict(shape=dict(race='african', gender=1.0, muscle=.6, weight=.5, height=.5, extra=T('chin/chin-width-incr=.3 nose/nose-scale-horiz-incr=.4 nose/nose-hump-decr=.6 mouth/mouth-lowerlip-volume-incr=.5 mouth/mouth-upperlip-volume-incr=.5')), skin='skin_middleage_african_male.jpg', brow='eyebrow008', browc=(.02, .015, .011)),
 'm4': dict(shape=dict(race='asian', gender=1.0, muscle=.45, weight=.45, height=.5, extra=T('nose/nose-hump-decr=.4 head/head-diamond=.4 cheek/l-cheek-bones-incr=.4 cheek/r-cheek-bones-incr=.4')), skin='skin_middleage_asian_male.jpg', brow='eyebrow005', browc=(.02, .015, .012)),
 'm5': dict(shape=dict(gender=1.0, muscle=.7, weight=.3, height=.5, old=.3, extra=T('nose/nose-hump-incr=.8 nose/nose-scale-depth-incr=.4 chin/chin-prominent-incr=.6 chin/chin-height-incr=.5 head/head-rectangular=.7 cheek/l-cheek-bones-incr=.6 cheek/r-cheek-bones-incr=.6')), skin='skin_young_caucasian_male.jpg', brow='eyebrow012', browc=(.06, .035, .02), keep=.35)}
if __name__ == '__main__':
    setmap(1024); its = []
    names = which or list(VAR); 
    for n in names:
        v = VAR[n]; P, H = shape(**v['shape']); im = bake(v['skin'], v.get('brow'), v.get('browc', (.1, .065, .045)), v.get('lips'), v.get('keep', 0)); im.save(f'/tmp/skin_{n}.png'); its.append((P, Fh, U, Fh, f'/tmp/skin_{n}.png')); print(n, 'max shift', np.linalg.norm(P - V, axis=1).max().round(2)); pickle.dump(P, open(f'/home/claude/art/g/head_{n}.pkl', 'wb'))
    its = its or []
    def pic(rot, out, w=1600, h=520):
        R = bpyu.reset(w, h, 10, 'interior.exr', 1.0); n = len(its)
        for k, (v, f_, uv, fu_, tex) in enumerate(its): a = rot; q = np.stack([v[:, 0] * math.cos(a) + v[:, 2] * math.sin(a), v[:, 1], -v[:, 0] * math.sin(a) + v[:, 2] * math.cos(a)], 1); q[:, 0] += (k - (n - 1) / 2) * 4.5; bpyu.mesh(R, 'h%d' % k, np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1), f_, uv, fu_, bpyu.mat('m%d' % k, tex, '/home/claude/gallows-gulch/assets/textures/' + NRM, rough=.5, nstr=.7))
        c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = n * 4.5; o = bpy.data.objects.new('c', c); R.collection.objects.link(o); R.camera = o; o.location = (0, -60, 1.35); o.rotation_euler = (math.pi / 2, 0, 0); c.clip_end = 1000; bpyu.render(R, out)
    import os; NRM = [f for f in os.listdir('/home/claude/gallows-gulch/assets/textures') if 'nfinite' in f][0] if any('nfinite' in f for f in os.listdir('/home/claude/gallows-gulch/assets/textures')) else 'Map-NRM.jpg'
    t = '_'.join(names); (pic(0, f'/tmp/hv0_{names[0]}.png'), pic(-.75, f'/tmp/hv1_{names[0]}.png')) if os.environ.get('PIC') else 0
