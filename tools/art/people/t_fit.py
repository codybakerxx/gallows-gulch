import sys; sys.path.insert(0,'/home/claude/art'); from bpyu import *; import fit
S=reset(1400,560,16); Zm=lambda V: np.stack([V[:,0],-V[:,2],V[:,1]],1)
F=None
for i,(h,x) in enumerate([(mh.Human(1.0,muscle=.62,weight=.52,height=.5),-1.6),(mh.Human(0.0,muscle=.45,weight=.5,height=.5),1.2)]):
    V,W,A,s0=fit.fit(h); print('scale',s0,V[:13380].min(0),V[:13380].max(0)); F,FU=mh.faces(h.r); F=[f for f in F if max(f)<13380]; B=fit.tobind(V,W)
    mesh(S,'r',Zm(V)+[x-.5,0,0],F,mt=mat('a',color=(.7,.5,.4))); mesh(S,'i',Zm(fit.pose(B,W))+[x+.35,0,0],F,mt=mat('b',color=(.7,.5,.4))); mesh(S,'t',Zm(B)+[x+1.4,1.4,0],F,mt=mat('c',color=(.5,.6,.4)))
cam(S,(0.1,-6,1.2),(0.1,0,.92),46); render(S,'/home/claude/rig/out/fit.png')
