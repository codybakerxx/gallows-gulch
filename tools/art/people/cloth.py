# woven cloth, wool, felt and folds for the clothes: one map each, red/green the normal's lean, blue the tone (linear), all tiling
import numpy as np, os
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
S='/home/claude/art/cl/'; O='/home/claude/gallows-gulch/assets/textures/'
def img(f): return np.asarray(Image.open(S+f).convert('RGB').resize((512,512),Image.LANCZOS)).astype(np.float32)/255
def lum(c): return (c**2.2)@np.array([.2126,.7152,.0722],np.float32)
def tile_ok(a,name):
    d=lambda x:np.abs(x).mean(); print(name,'seam x',round(float(d(a[:,0]-a[:,-1])/d(a[:,1]-a[:,0])),2),'y',round(float(d(a[0]-a[-1])/d(a[1]-a[0])),2))
def save(name,n,t,k=1.0,q=88):
    nx=(n[:,:,0]*2-1); ny=(n[:,:,1]*2-1); nx-=nx.mean(); ny-=ny.mean(); s=float(np.sqrt((nx**2+ny**2).mean())); f=k/s
    t=t/t.mean(); o=np.dstack([np.clip(.5+.5*nx*f,0,1),np.clip(.5+.5*ny*f,0,1),np.clip(t*.6,0,1)])
    Image.fromarray((o*255+.5).astype(np.uint8)).save(O+name+'_n.jpg',quality=q,subsampling=0); print(name,'rms lean was',round(s,3),'tone sd',round(float(t.std()),3),os.path.getsize(O+name+'_n.jpg')//1024,'KB'); tile_ok(t,name)
def soft(t,s): g=gaussian_filter(t,s,mode='wrap'); return t*(1+.7*(t.mean()/g-1))
for name,src in (('linen','fabric.linen'),('wool','floor.carpet-wool'),('felt','fabric.velvet')):
    c=img(f'xf_{src}_0.png'); n=img(f'xf_{src}_1.png'); a=img(f'xf_{src}_2.png'); t=lum(c)*(.35+.65*a[:,:,0]/a[:,:,0].mean()); t=soft(t,40); g=(np.dstack([np.roll(t,1,1)-np.roll(t,-1,1),np.roll(t,-1,0)-np.roll(t,1,0)])/t.mean()); g/=np.sqrt((g**2).mean()); m=np.dstack([gaussian_filter(n[:,:,i],.7,mode='wrap')*2-1 for i in (0,1)]); m-=m.mean((0,1)); m/=np.sqrt((m**2).mean()); f=(m*.6+g*.8); save(name,np.dstack([f[:,:,0]*.1+.5,f[:,:,1]*.1+.5,t*0]),t,{'linen':.2,'wool':.24,'felt':.13}[name])
# folds: cloth pushed up along v buckles into ridges that run across, fork, pinch out and cross at a slant. Sharp crests, round valleys
N=512; r=np.random.default_rng(5)
def noise(f,seed,oct=3,asp=1):
    q=np.random.default_rng(seed); out=np.zeros((N,N),np.float32); a=1; tt=0; fx,fy=f,f*asp
    for o in range(oct):
        g=q.random((int(fy),int(fx))).astype(np.float32); g=np.pad(g,2,mode='wrap'); yy,xx=np.meshgrid((np.arange(N)+.5)/N*int(fy)+1.5,(np.arange(N)+.5)/N*int(fx)+1.5,indexing='ij'); out+=a*map_coordinates(g,[yy,xx],order=3); tt+=a; a*=.5; fx*=2; fy*=2
    return out/tt-.5
yy,xx=np.meshgrid(np.arange(N)/N,np.arange(N)/N,indexing='ij'); H=np.zeros((N,N),np.float32)
for i,(k,sl,amp,wv) in enumerate(((5,1,1.0,.26),(7,-2,.8,.2),(11,2,.42,.12),(3,-1,.7,.3))):
    ph=k*yy+sl*xx+noise(3,20+i,3,2)*wv*k*1.5; w=np.abs(((ph%1)*2)-1); ridge=np.exp(-(w/.34)**2)+.35*np.exp(-(w/.12)**2)
    m=np.clip((noise(2 if i==3 else 3,40+i,3,2)+.12)*4.2,0,1); H+=amp*ridge*m*(1/k)*5
H=gaussian_filter(H,2.2,mode='wrap')+.25*gaussian_filter(H,9,mode='wrap')
gy=(np.roll(H,-1,0)-np.roll(H,1,0))*N/2; gx=(np.roll(H,-1,1)-np.roll(H,1,1))*N/2; s=.035; nx=-gx*s; ny=gy*s; l=np.sqrt(nx*nx+ny*ny+1); nn=np.dstack([nx/l*.5+.5,ny/l*.5+.5,nx*0])
cav=np.clip(.5+(H-gaussian_filter(H,16,mode='wrap'))*.5,0.05,1); save('folds',nn,cav,.33,84)
W=[np.asarray(Image.open(O+f+'_n.jpg')) for f in ('linen','wool','felt','folds')]; L=np.array([-.4,.5,.77])
def lit(a): a=a.astype(np.float32)/255; x=a[:,:,0]*2-1; y=a[:,:,1]*2-1; z=np.sqrt(np.clip(1-x*x-y*y,0,1)); return np.clip((x*L[0]+y*L[1]+z*L[2]),0,1)*a[:,:,2]/.6*.8
Image.fromarray((np.hstack([np.clip(lit(a),0,1)**.45 for a in W])*255).astype(np.uint8)).save('/tmp/cl.jpg')
