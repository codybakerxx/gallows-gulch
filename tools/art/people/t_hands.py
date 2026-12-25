from sew import *
import mh
h = mh.Human(gender=1.0, muscle=.58, weight=.55, height=.5); fv, fu = mh.faces(h.r); print([k for k in h.r], h.r['faceUVs'].max(), {k: len(v) for k, v in h.r.items()})
b = load('body_m'); IX = fit.X.ix; hb = [i for n, i in IX.items() if 'Hand' in n]; w = b['W'][:, hb].sum(1); uv = h.r['uvs'].reshape(-1, 2) if 'uvs' in h.r else None; print(uv.min(0), uv.max(0))
for s in (1, -1):
    q = [u for f, u in zip(fv, fu) if max(f) < 13380 and w[f].mean() > .5 and b['V'][f][:, 0].mean() * s > 0]; U = uv[np.concatenate(q)]; print(s, len(q), U.min(0), U.max(0))
from PIL import Image, ImageDraw
import glob
A='/home/claude/dl/ara3d/x/package/assets/textures/'
f0=[f for f in glob.glob(A+'*') if 'skin' in f and 'male' in f][0]
im=Image.open(f0).convert('RGB'); print(f0, im.size); s0=im.size[0]; im=im.resize((1400,1400)); d=ImageDraw.Draw(im)
for f,u in zip(fv,fu):
    if max(f)<13380 and w[f].mean()>.5:
        p=[(uv[k,0]*1400,(1-uv[k,1])*1400) for k in u]; d.polygon(p, outline=(0,255,0) if b['V'][f][:,0].mean()>0 else (255,0,0))
im.save('/tmp/hands.png')
