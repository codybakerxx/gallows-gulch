# photo textures for the world: reads CC0 scans, writes colour (webp), normal (jpg) and ao/rough (webp) maps to assets/textures
import numpy as np, sys, os
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d, zoom, map_coordinates
R='/home/claude/dl/envp/x/package/asset/'; FO='/tmp/fo/'; OUT='/home/claude/gallows-gulch/assets/textures/'
only=set(sys.argv[1:])
def img(f,g=False): return np.asarray(Image.open(f).convert('L' if g else 'RGB')).astype(np.float32)/255
def nor(f,dx=False,debias=True):
    n=img(f)*2-1
    if dx: n[:,:,1]*=-1
    if debias: n[:,:,:2]-=n[:,:,:2].mean((0,1))
    return renorm(n)
def renorm(n):
    n=n.copy(); n[:,:,2]=np.clip(n[:,:,2],.05,None); return n/np.linalg.norm(n,axis=2,keepdims=True)
def h2n(h,k):   # height -> normal (wraps), GL
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k
    return renorm(np.dstack([-dx,dy,np.ones_like(h)]))
def addn(a,b): return renorm(np.dstack([a[:,:,0]/a[:,:,2]+b[:,:,0]/b[:,:,2],a[:,:,1]/a[:,:,2]+b[:,:,1]/b[:,:,2],np.ones(a.shape[:2])]))
def rs(a,w,h):
    if a.ndim==2: return np.asarray(Image.fromarray((np.clip(a,0,1)*65535).astype(np.uint16)).resize((w,h),Image.LANCZOS)).astype(np.float32)/65535 if False else np.asarray(Image.fromarray(a.astype(np.float32),'F').resize((w,h),Image.LANCZOS))
    return np.dstack([rs(a[:,:,i],w,h) for i in range(a.shape[2])])
def save(name,c,n,ao,ro,q=(82,86,80),orm=None):
    H,W=c.shape[:2]
    Image.fromarray((np.clip(c,0,1)*255+.5).astype(np.uint8)).save(OUT+name+'_c.webp',quality=q[0],method=6)
    Image.fromarray((np.clip(renorm(n)*.5+.5,0,1)*255+.5).astype(np.uint8)).save(OUT+name+'_n.jpg',quality=q[1],subsampling=0,optimize=True)
    o=np.dstack([ao,ro,np.zeros_like(ao)]); f=orm or 2; o=rs(o,W//f,H//f)
    Image.fromarray((np.clip(o,0,1)*255+.5).astype(np.uint8)).save(OUT+name+'_o.webp',quality=q[2],method=6)
    print(name,W,H,[os.path.getsize(OUT+name+s)//1024 for s in ('_c.webp','_n.jpg','_o.webp')],'KB', 'mean',c.mean((0,1)).round(3),'rough',float(ro.mean().round(3)))
def lum(c): return c@np.array([.2126,.7152,.0722],np.float32)
def flat(c,s,k=1.0):  # take out the large light/dark patches that would show as a repeat
    l=lum(c); g=gaussian_filter(l,s,mode='wrap'); return np.clip(c*(1+k*(l.mean()/np.maximum(g,1e-3)-1))[:,:,None],0,1)
def grade(c,target,sat=1.0,con=1.0):  # move the mean colour to target, keep the local variation
    l=lum(c)[:,:,None]; c=l+(c-l)*sat; m=c.mean((0,1)); return np.clip(np.array(target,np.float32)*(1+(c/m-1)*con),0,1)
rng=np.random.default_rng(7)
def noise(n,f,seed,oct=4):  # periodic value noise
    r=np.random.default_rng(seed); out=np.zeros((n,n),np.float32); a=1; t=0
    for o in range(oct):
        g=r.random((f,f)).astype(np.float32); g=np.pad(g,2,mode='wrap'); yy,xx=np.meshgrid((np.arange(n)+.5)/n*f+1.5,(np.arange(n)+.5)/n*f+1.5,indexing='ij')
        out+=a*map_coordinates(g,[yy,xx],order=3); t+=a; a*=.5; f*=2
    return out/t
def pebbles(n,count,rmin,rmax,seed,pal,power=2.6):
    """scatter stones into a periodic tile: height (px), colour, coverage"""
    r=np.random.default_rng(seed); H=np.zeros((n,n),np.float32); C=np.zeros((n,n,3),np.float32); A=np.zeros((n,n),np.float32)
    for i in range(count):
        rad=rmin+(rmax-rmin)*r.random()**power; x,y=r.random(2)*n; an=r.random()*6.283; el=.6+.4*r.random(); K=int(rad*1.6+3)
        yy,xx=np.mgrid[-K:K+1,-K:K+1].astype(np.float32); xx+=(int(x)-x); yy+=(int(y)-y)
        u=xx*np.cos(an)+yy*np.sin(an); v=(-xx*np.sin(an)+yy*np.cos(an))/el; th=np.arctan2(v,u); ph=r.random(4)*6.283
        lim=rad*(1+.12*np.cos(2*th+ph[0])+.09*np.cos(3*th+ph[1])+.06*np.cos(5*th+ph[2])); d=np.hypot(u,v)/lim
        a=np.clip((1-d)*rad/1.2,0,1); facet=1+.18*np.cos(3*th+ph[3])*d; h=rad*.62*np.sqrt(np.clip(1-d**2.4,0,1))*facet*(.5+.5*r.random())
        col=np.array(pal[r.integers(len(pal))],np.float32)*(.78+.44*r.random()); 
        iy=(np.arange(-K,K+1)+int(y))%n; ix=(np.arange(-K,K+1)+int(x))%n; I=np.ix_(iy,ix)
        m=(h>H[I])&(a>0); H[I]=np.where(m,h,H[I]); A[I]=np.maximum(A[I],a); 
        sp=(1+.16*(r.random((2*K+1,2*K+1))-.5))[:,:,None]; C[I]=np.where(m[:,:,None],col*sp,C[I])
    return H,C,A
do=lambda n: not only or n in only
P=lambda d,b: R+d+'/'+b

if do('dirt'):   # packed street dirt: cracked dusty clay with grit and small stones pressed into it. One tile is 3.2 m
    d='sandstone_cracks_2k_jpg'; c=flat(img(P(d,'sandstone_cracks_diff_2k.jpg')),90,.8); n=nor(P(d,'sandstone_cracks_nor_2k.jpg')); ao=img(P(d,'sandstone_cracks_AO_2k.jpg'),1)
    N=2048; c=grade(c,(.585,.475,.365),.62,1.0)
    pal=[(.50,.42,.34),(.56,.50,.44),(.44,.36,.30),(.62,.55,.46),(.40,.36,.33),(.55,.40,.30)]
    H,C,A=pebbles(N,5200,2.0,19,3,pal,4.2); H2,C2,A2=pebbles(N,26000,1.0,3.2,4,pal,1.2)
    clump=noise(N,5,5,3); A2=A2*np.clip((clump-.42)*5,0,1)*.8; A=A*.95
    for (h,cc,a) in ((H2*(A2>.05),C2,A2),(H,C,A)): c=c*(1-a[:,:,None])+cc*a[:,:,None]
    hh=gaussian_filter(np.maximum(H*(A>.05),H2*(A2>.05)*.9),.6,mode='wrap'); near=gaussian_filter((hh>1).astype(np.float32),5,mode='wrap')
    aop=1-.55*np.clip(near-(hh>1)*1.0,0,1); c*=(.72+.28*aop)[:,:,None]
    big=noise(N,3,8,4); c*=(1+.16*(big-big.mean()))[:,:,None]
    k=np.clip(1-A-.7*A2,0,1); n=renorm(np.dstack([n[:,:,0]*k*.85,n[:,:,1]*k*.85,n[:,:,2]])); n=addn(n,h2n(hh,.42))
    save('dirt',rs(c,1024,1024),rs(n,1024,1024),rs(ao*aop,1024,1024),rs(.93-.16*A,1024,1024),(84,84,78))

if do('scrub'):  # off the street: dry grass litter over dirt. One tile is 2.4 m
    d='forrest_ground_03_2k_jpg'; c=flat(img(P(d,'forrest_ground_03_diff_2k.jpg')),110,.7); n=nor(P(d,'forrest_ground_03_nor_2k.jpg')); ao=img(P(d,'forrest_ground_03_AO_2k.jpg'),1)
    c=grade(c,(.555,.465,.345),.8,1.0); ro=img(P(d,'forrest_ground_03_rough_2k.jpg'),1)
    save('scrub',rs(c,1024,1024),rs(n,1024,1024),rs(ao,1024,1024),np.clip(rs(ro,1024,1024)*.4+.58,0,1),(80,80,76))

if do('cliff'):  # red sandstone for the mesas and the canyon. One tile is 5 m or so
    d='sandstone_cracks_2k_jpg'; c=flat(img(P(d,'sandstone_cracks_diff_2k.jpg')),160,.5); n=nor(P(d,'sandstone_cracks_nor_2k.jpg')); ao=img(P(d,'sandstone_cracks_AO_2k.jpg'),1)
    N=2048; st=np.zeros(N,np.float32); r=np.random.default_rng(21)
    for f,a in ((6,.5),(14,.3),(33,.2)): g=r.random(f).astype(np.float32); st+=a*np.interp(np.arange(N)/N*f,np.arange(f+1),np.append(g,g[0]))
    w=noise(N,4,22,4); yy=(np.arange(N)[:,None]+(w-.5)*420)%N; S=np.interp(yy.ravel(),np.arange(N),st).reshape(N,N)
    c=grade(c,(.60,.385,.265),1.0,1.15); c*=(1+.30*(S-S.mean()))[:,:,None]; dark=np.clip((noise(N,6,23,4)-.55)*4,0,1); c=c*(1-.08*dark[:,:,None])
    n=addn(n,h2n(gaussian_filter(S,2,mode='wrap')*40,.35)); save('cliff',rs(c,1024,1024),rs(n,1024,1024),rs(ao,1024,1024),rs(.88+.08*(1-dark),1024,1024),(82,84,78))

if do('stone'):  # weathered brown rock for the boulders
    d='rock_05_2k_jpg'; c=flat(img(P(d,'rock_05_diff_2k.jpg')),140,.5); n=nor(P(d,'rock_05_nor_2k.jpg')); ao=img(P(d,'rock_05_ao_2k.jpg'),1); ro=img(P(d,'rock_05_rough_2k.jpg'),1)
    c=grade(c,(.47,.385,.315),.75,.9); save('stone',rs(c,1024,1024),rs(n,1024,1024),rs(ao,1024,1024),np.clip(rs(ro,1024,1024)*.5+.45,0,1),(80,82,76))

def boards():
    """the clapboard scan's six boards, each without its lap shadow, as long strips"""
    d='brown_planks_04_2k_jpg'; c=img(P(d,'brown_planks_04_diff_2k.jpg')); n=nor(P(d,'brown_planks_04_nor_2k.jpg')); ao=img(P(d,'brown_planks_04_ao_2k.jpg'),1); ro=img(P(d,'brown_planks_04_rough_2k.jpg'),1)
    return c,n,ao,ro
if do('wood'):   # sawn timber: four 25 cm boards side by side, 2 m long (u across the grain, v along it)
    c,n,ao,ro=boards(); rows=lum(c).mean(1); dk=rows<rows.mean()*.62; idx=np.where(dk)[0]; gaps=[]; 
    for i in idx:
        if not gaps or i-gaps[-1][-1]>40: gaps.append([i])
        else: gaps[-1].append(i)
    g=[(a[0],a[-1]) for a in gaps]; print('gaps',g)
    spans=[(g[i][1]+16,g[i+1][0]-14) for i in range(len(g)-1)]; print(spans)
    W=1024; Hh=2048; sw=256; Cc=np.zeros((Hh,W,3),np.float32); Nn=np.zeros((Hh,W,3),np.float32); Ao=np.zeros((Hh,W),np.float32); Ro=np.zeros((Hh,W),np.float32)
    # where each board's butt joint falls: the darkest column
    for k in range(4):
        a,b=spans[k%len(spans)]; s=c[a:b]; col=lum(s).mean(0); 
        dx=np.abs(np.gradient(gaussian_filter1d(col,1.5,mode='wrap'))); j=int(np.argmax(dx)); 
        roll=lambda z: np.roll(z,-(j+30),1)
        def strip(z,isn=False):
            z=roll(z[a:b]); L=2048-60; F=260; z=z[:,:L]
            if isn: z=z-np.array([z[:,:,0].mean(),z[:,:,1].mean(),0],np.float32)
            body=z[:,F:L-0].copy(); t=(np.linspace(0,1,F,dtype=np.float32)); t=t*t*(3-2*t); tt=t[None,:,None] if z.ndim==3 else t[None,:]
            body[:,-F:]=body[:,-F:]*(1-tt)+z[:,:F]*tt   # loops end to end
            if isn: body=np.dstack([body[:,:,1],-body[:,:,0],body[:,:,2]])   # turned a quarter: x' = y..., see below
            z=np.swapaxes(body[::-1] if False else body,0,1)
            return rs(z,sw,Hh)
        # source: +x along the grain, +y(up) across. target: column = source row (down), row = source x. so target +u = source down = -y ; target up(+v) = -x of source
        zz=roll(n[a:b]); 
        cs=strip(c); nsrc=strip(np.dstack([-n[:,:,1],-n[:,:,0],n[:,:,2]]) if True else n); nsrc=nsrc-np.array([nsrc[:,:,0].mean(),nsrc[:,:,1].mean(),0],np.float32)
        m=cs.mean((0,1)); cs=cs*(1+.75*(lum(c[spans[0][0]:spans[-1][1]]).mean()/lum(cs).mean()-1)); prof=gaussian_filter1d(lum(cs).mean(0),20,mode='nearest'); cs=cs*(1+.8*(prof.mean()/prof-1))[None,:,None]
        x0=k*sw; Cc[:,x0:x0+sw]=cs; Nn[:,x0:x0+sw]=nsrc; Ao[:,x0:x0+sw]=strip(ao); Ro[:,x0:x0+sw]=strip(ro)
    # long drying checks, darker heart streaks, the odd stain
    r=np.random.default_rng(31); Hc=np.zeros((Hh,W),np.float32)
    for i in range(26):
        k=r.integers(4); x=k*sw+22+r.random()*(sw-44); y=r.random()*Hh; L=int(120+r.random()**2*900); w0=.7+r.random()*1.5; xs=np.cumsum(r.normal(0,.12,L)); xs=gaussian_filter1d(xs,8)
        for q in range(L):
            e=min(q,L-q)/L*2; w=w0*e**.5; yy=int(y+q)%Hh; xc=np.clip(x+xs[q],k*sw+6,k*sw+sw-6); i0=int(xc)-4; xx=np.arange(i0,i0+9); Hc[yy,xx]=np.maximum(Hc[yy,xx],np.clip(w+.6-np.abs(xx-xc),0,1))
    st=noise(1024,4,33,4); st=np.repeat(st,2,0)[:Hh]; Cc*=(1+.22*(st-st.mean()))[:,:,None]; Cc*=(1-.72*Hc)[:,:,None]; Ao*=1-.5*Hc
    e=np.minimum(np.arange(W)%sw,sw-1-np.arange(W)%sw).astype(np.float32); seam=np.clip(1-e/2.4,0,1); rnd=np.clip(1-e/9,0,1)**2
    Cc*=(1-.75*seam-.12*rnd)[None,:,None]; Ao*=(1-.6*seam)[None,:]
    hs=np.tile(-rnd*6,(Hh,1))-Hc*3.5; Nn=addn(renorm(Nn),h2n(gaussian_filter(hs.astype(np.float32),.7,mode='wrap'),.5))
    Cc=grade(Cc,(.515,.455,.400),.92,1.12); save('wood',Cc,Nn,Ao,np.clip(Ro*.5+.45,0,1),(80,84,76))

if do('clap'):   # lapped boards. One tile is 1.1 m, six boards
    c,n,ao,ro=boards(); c=flat(c,300,.4); c=grade(c,(.545,.490,.440),.85,1.05); n=addn(n,h2n(np.zeros((2048,2048),np.float32),1)); 
    save('clap',rs(c,1024,1024),rs(n,1024,1024),rs(ao,1024,1024),np.clip(rs(ro,1024,1024)*.5+.45,0,1),(82,84,78))

if do('plank'):  # rough planks (boardwalks, decks, doors, crates): eight boards across 1.2 m, 2.4 m long
    d='WoodFloor041_2K-JPG'; c=img(P(d,'WoodFloor041_2K_Color.jpg'))[:,:1024]; n=nor(P(d,'WoodFloor041_2K_Normal.jpg'),dx=True)[:,:1024]; ao=img(P(d,'WoodFloor041_2K_AmbientOcclusion.jpg'),1)[:,:1024]; ro=img(P(d,'WoodFloor041_2K_Roughness.jpg'),1)[:,:1024]
    grey=lum(c)[:,:,None]; c=c*.62+.38*grey*np.array([1.05,1.0,.94],np.float32); c=grade(c,(.42,.355,.295),.95,.82)
    e=np.minimum(np.arange(1024)%128,127-np.arange(1024)%128).astype(np.float32); seam=np.clip(1-e/2.2,0,1); rnd=np.clip(1-e/7,0,1)**2
    c=c*(1-.7*seam-.1*rnd)[None,:,None]; ao=ao*(1-.6*seam)[None,:]; n=addn(n,h2n(np.tile(-rnd*5,(2048,1)).astype(np.float32),.5)); n=renorm(np.dstack([n[:,:,0]*1.5,n[:,:,1]*1.5,n[:,:,2]]))
    save('plank',c,n,ao,np.clip(ro*.35+.6,0,1),(78,82,74))

if do('shake'):  # split cedar shingles: eight courses, 1.2 m tile
    d='WoodFloor041_2K-JPG'; s1=img(P(d,'WoodFloor041_2K_Color.jpg')); c0,_,_,_=boards(); N=1024; C=np.zeros((N,N,3),np.float32); H=np.zeros((N,N),np.float32); A=np.ones((N,N),np.float32); r=np.random.default_rng(41); ch=N//8
    g0=lum(s1)
    for row in range(8):
        x=int(r.integers(0,90)); x_end=x+N; y0=row*ch
        while x<x_end:
            w=int(min(70+r.random()*95,x_end-x)); 
            if x_end-x-w<50: w=x_end-x
            ln=ch+int(r.normal(0,5)); sy=int(r.integers(0,2048-2*ch-40)); sx=int(r.integers(0,15))*128+4; 
            if sx+w//1>2040: sx=2040-w
            tile=s1[sy:sy+2*ch+20:2,sx:sx+w] if w<=118 else s1[sy:sy+2*ch+20:2,sx:sx+w]
            tone=.72+.5*r.random(); tint=np.array([1,.97+.05*r.random(),.93+.1*r.random()],np.float32); lift=2+3*r.random()
            for q in range(min(ln+6,tile.shape[0])):
                yy=(y0+q)%N; xx=(x+np.arange(w))%N; t=q/ch; hv=lift+t*9; 
                if q>=ln: continue
                C[yy,xx]=tile[q]*tone*tint*(1-.42*np.clip(1-q/9,0,1)); H[yy,xx]=hv; A[yy,xx]=1-.5*np.clip(1-q/10,0,1)
                C[yy,xx[-3:]]*=.35; H[yy,xx[-3:]]-=7; A[yy,xx[-3:]]*=.5
            x+=w
    g=lum(C)[:,:,None]; C=C*.35+.65*g*np.array([1.03,1.0,.96],np.float32); C=grade(C,(.36,.325,.29),1,.95); H=gaussian_filter(H,.7,mode='wrap')+3*(lum(C)-.33)
    save('shake',C,h2n(H,.32),A,np.full((N,N),.93,np.float32),(80,82,76))

if do('brick'):
    c=img(FO+'wall.brick-red_0.png'); c=grade(c,(.47,.325,.265),.8,1.0); o=img(FO+'wall.brick-red_2.png'); save('brick',c,nor(FO+'wall.brick-red_1.png'),o[:,:,0],np.clip(o[:,:,1]*.4+.55,0,1),(84,86,80),orm=1)
if do('iron'):   # forged iron, blackened and rusting
    c=img(FO+'floor.concrete_0.png'); g=lum(c); g=(g-g.min())/(np.percentile(g,99)-g.min()); r1=np.clip((noise(512,4,51,5)-.62)*4.5+(g-.45)*1.4,0,1); base=np.array([.20,.19,.185],np.float32); rust=np.array([.31,.205,.145],np.float32)
    C=(base*(1-r1[:,:,None])+rust*r1[:,:,None])*(.7+.6*g[:,:,None]); H=gaussian_filter(noise(512,40,52,3)*3+g*2,1,mode='wrap'); 
    save('iron',C,h2n(H,.5),np.ones((512,512),np.float32),np.clip(.42+.42*r1+.12*(g-.5),0,1),(84,86,82),orm=1)
if do('hide'):   # tack and harness leather
    c=img(FO+'fabric.leather_0.png'); o=img(FO+'fabric.leather_2.png'); c=lum(c); c=c/c.mean()*.80; C=np.dstack([c,c,c]); n=nor(FO+'fabric.leather_1.png'); save('hide',C,renorm(np.dstack([n[:,:,0]*1.6,n[:,:,1]*1.6,n[:,:,2]])),o[:,:,0],np.clip(o[:,:,1],0,1),(84,86,80),orm=1)
