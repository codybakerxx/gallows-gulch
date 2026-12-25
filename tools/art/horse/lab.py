import numpy as np
from PIL import Image, ImageDraw
q=np.load('/home/claude/horse/old.npz'); F,b,idx=q['F'],q['base'],q['idx']
u,inv=np.unique(np.round(F[0],4),axis=0,return_inverse=True); print(len(b),len(u))
V=F[0]; first={}
for i,k in enumerate(inv.ravel()): first.setdefault(k,i)
S=620; im=Image.new('RGB',(1900,1500),(255,255,255)); d=ImageDraw.Draw(im)
for side,oy in ((1,0),(-1,740)):
    P=lambda v:(60+(v[2]+1.95)*480, oy+720-v[1]*480)
    for t in idx.reshape(-1,3):
        if V[t,0].mean()*side>0.0 and V[t,1].min()<1.15: d.polygon([P(V[i]) for i in t],outline=(170,170,190))
    for k,i in first.items():
        if V[i,0]*side>0.02 and V[i,1]<1.25: x,y=P(V[i]); d.text((x-6,y-5),str(i),fill=(200,0,0))
im.save('/tmp/lab.png')
