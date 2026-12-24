# two real skies (HDRI Haven, CC0): their buildings, trees and lamp post taken out, turned so the sun is in the middle, the top half only,
# kept as pictures under a curve that holds the glow round the sun (v = (x / (1 + x)) ^ (1 / 2.2))
import sys, json; sys.path.insert(0,'/home/claude/sky')
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as N
S='/home/claude/sky/'; LW=np.array([.2126,.7152,.0722]); H,W=1024,2048; Hh=512
def bil(a,y,x): # rows clamp, columns wrap
    x=np.mod(x,W); y=np.clip(y,0,a.shape[0]-1); return np.stack([N.map_coordinates(np.concatenate([a[...,c],a[:,:2,c]],1),[y,x],order=1,mode='nearest') for c in range(3)],-1)
def skyline(a,thr,top):
    # the highest thing standing against the sky in each column: going up from the horizon, the last row that is much darker (or busier) than the sky over it
    L=np.log2(a[:Hh]@LW+1e-3); ref=N.gaussian_filter(L,(3,3),mode=('nearest','wrap')); h=np.zeros(W)
    up=np.roll(ref,14,0); up[:14]=ref[:14]; d=(up-L); busy=N.generic_gradient_magnitude(L,N.sobel)
    for x in range(W):
        ys=np.nonzero((d[top:,x]>thr)|(busy[top:,x]>thr*5))[0]; h[x]=(Hh-(top+ys.min()))*180/H if len(ys) else 1.0
    return h
def make(n,name,scale,lamp,pts,sunU):
    a=np.load(S+n+'.npy').astype(np.float64)
    for x0,x1,y0,y1 in lamp: # a post: across it, from the sky on either side
        l=a[y0:y1,x0-6:x0].mean(1,keepdims=True); r=a[y0:y1,x1:x1+6].mean(1,keepdims=True); t=np.linspace(0,1,x1-x0)[None,:,None]; a[y0:y1,x0:x1]=l*(1-t)+r*t
    px,ph=zip(*pts); h=np.interp(np.arange(W)/W*1000,px,ph,period=1000); h=N.gaussian_filter1d(h,24,mode='wrap')
    print(name,'skyline',[round(float(q),1) for q in h[::128]])
    u=np.arange(W); src=np.mod(u-W/2+sunU*W,W); hs=np.interp(src,np.arange(W),h,period=W)
    out=np.zeros((Hh,W,3))
    el=(np.arange(Hh)+.5)/Hh*90 # row 0 = horizon here
    E=hs[None]+el[:,None]*(90-hs[None])/90; y=(90-E)/180*H-.5
    out=bil(a,y,np.broadcast_to(src[None],y.shape)); out*=scale
    m=out.max(-1); out[...,2]=np.maximum(out[...,2],m*.13); out[...,1]=np.maximum(out[...,1],m*.4) # (the camera ran out of colours round the sun)
    f=np.clip((el[:,None,None]-0)/2.0,0,1); lo=N.gaussian_filter1d(N.gaussian_filter1d(out[2:14].mean(0),20,axis=0,mode='wrap'),1,axis=0); out=out*f+(out*.5+lo[None]*.5)*(1-f)
    return out,el
def stats(o,el):
    c=np.cos(np.radians(el)); s=np.sin(np.radians(el)); w=(c*s)[:,None,None]; dA=(np.pi/2/Hh)*(2*np.pi/W); E=(o*w).sum((0,1))*dA/np.pi
    hz=[o[4:22,int((k/16)*W)-32 if k else 0:int((k/16)*W)+32].mean((0,1)) for k in range(0,17)]; return E,hz
def save(o,name,q):
    e=np.clip(o,0,None); e=(e/(1+e))**(1/2.2); im=(e[::-1]*255+np.random.default_rng(1).random(e.shape)-.0).clip(0,255).astype(np.uint8); Image.fromarray(im).save(S+name+'.jpg',quality=max(q,94),subsampling=0,optimize=True)
    import os; print(name,os.path.getsize(S+name+'.jpg'))
R={}
A=json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
o,el=make('winter_lake_01_2k','sky_day',A.get('kd',1.0),[],[(0,7.3),(35,7.6),(70,6.6),(150,6.4),(380,7.4),(490,7.2),(560,5.6),(640,5.6),(690,6.8),(790,6.8),(950,6.5),(985,7.2),(1000,7.3)],217.0/360); E,hz=stats(o,el); print('day E/pi',E.round(3),'sun row',el[(o@LW).max(1).argmax()]); [print(k,h.round(2)) for k,h in enumerate(hz)]; save(o,'sky_day',90); R['d']=o
o,el=make('the_sky_is_on_fire_2k','sky_dusk',A.get('ke',1.0),[(452,486,325,512)],[(0,13.5),(30,16.6),(110,16.8),(250,16.8),(290,14.5),(345,11.8),(390,11),(420,6.5),(470,1.8),(640,1.3),(680,1.3),(840,1.8),(870,6.5),(905,8),(930,11.2),(955,12),(1000,12.8)],239.7/360); E,hz=stats(o,el); print('dusk E/pi',E.round(3),'sun row',el[(o@LW).max(1).argmax()]); [print(k,h.round(2)) for k,h in enumerate(hz)]; b=o[24:56,150:228]; l=o[24:56,140:150].mean(1,keepdims=True); r=o[24:56,228:238].mean(1,keepdims=True); t=np.linspace(0,1,78)[None,:,None]; m=np.outer(np.hanning(34)[1:-1]**.35,np.hanning(80)[1:-1]**.35)[...,None]; o[24:56,150:228]=b*(1-m)+(l*(1-t)+r*t)*m; save(o,'sky_dusk',90); R['e']=o
import importlib; hdr=importlib.import_module('hdr'); s=Image.new('RGB',(2048,1030)); s.paste(Image.fromarray(hdr.tone(R['d'][::-1],1.2)),(0,0)); s.paste(Image.fromarray(hdr.tone(R['e'][::-1],1.2)),(0,518)); s.save('/tmp/skies.jpg',quality=92)
