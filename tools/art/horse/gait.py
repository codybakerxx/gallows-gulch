import numpy as np
q=np.load('/home/claude/horse/old.npz'); F=q['F']; V=F[0]
def pick(side,cx,cy,r,ylo=-1e9,yhi=1e9):
    oy=0 if side>0 else 740; px=60+(V[:,2]+1.95)*480; py=oy+720-V[:,1]*480
    m=(V[:,0]*side>.02)&((px-cx)**2+(py-cy)**2<r*r)&(py>ylo)&(py<yhi); assert m.sum()>2,(side,cx,cy,m.sum()); return np.where(m)[0]
L={}
L['Lf']=[pick(1,1300,245,70,205),pick(1,1555,305,62),pick(1,1698,468,26),pick(1,1722,508,28),pick(1,1745,556,45,545)]
L['Rf']=[pick(-1,1290,955,78,895,1000),pick(-1,1262,1175,60),pick(-1,1222,1372,30),pick(-1,1252,1408,32),pick(-1,1285,1455,50,1442)]
L['Lh']=[[40,295,64,5,6],pick(1,345,345,62),pick(1,285,602,36),pick(1,315,652,36),pick(1,325,702,50,688)]
L['Rh']=[[385,641,349,592,350],pick(-1,205,1025,62),pick(-1,42,1222,36)]
px=60+(V[:,2]+1.95)*480; py=740+720-V[:,1]*480
far=np.where((V[:,0]<-.02)&(px<15)&(py>1100))[0]; o=np.argsort(px[far]); print('right hind foot',len(far),px[far].min(),px[far].max(),py[far].min(),py[far].max())
L['Rh']+= [far[px[far]>-40], far[px[far]<-60]]
J={k:np.stack([F[:,i].mean(1) for i in v],1) for k,v in L.items()} # frames,joint,3
ang=lambda a,b: np.degrees(np.arctan2((b-a)[...,2],-(b-a)[...,1]))
for k in J:
    j=J[k]; print(k,'len',[round(float(np.linalg.norm(j[:,i+1,1:]-j[:,i,1:],axis=1).mean()),3) for i in range(4)])
    for i in range(4): print('  ',i,np.round(ang(j[:,i],j[:,i+1])).astype(int).tolist())
    print('   toe y',np.round(j[:,4,1],2).tolist()); print('   toe z',np.round(j[:,4,2],2).tolist()); print('   top z',np.round(j[:,0,2],2).tolist(), 'y',np.round(j[:,0,1],2).tolist())
# trunk: spine line points
def rng(z0,z1,y0): return np.where((V[:,2]>z0)&(V[:,2]<z1)&(V[:,1]>y0)&(np.abs(V[:,0])<.12))[0]
w=rng(.05,.35,1.5); c=rng(-.95,-.65,1.5); h=rng(.9,1.3,1.5); print(len(w),len(c),len(h))
print('withers y',np.round(F[:,w].mean(1)[:,1],3).tolist()); print('croup y',np.round(F[:,c].mean(1)[:,1],3).tolist()); print('pitch',np.round(np.degrees(np.arctan2(F[:,w].mean(1)[:,1]-F[:,c].mean(1)[:,1],F[:,w].mean(1)[:,2]-F[:,c].mean(1)[:,2])),1).tolist())
hd=np.where((V[:,2]>1.2)&(V[:,1]>1.3))[0]; A0=F[0][hd]-F[0][hd].mean(0)
r=[]
for k in range(15):
    B=F[k][hd]-F[k][hd].mean(0); r.append(np.degrees(np.arctan2((A0[:,1]*B[:,2]-A0[:,2]*B[:,1]).sum(),(A0[:,1]*B[:,1]+A0[:,2]*B[:,2]).sum())))
print('head pitch',np.round(r,1).tolist(),'head pos',np.round(F[:,hd].mean(1)[:,1:],2).tolist())
