import numpy as np, re
def read(path):
    b=open(path,'rb').read(); i=b.index(b'\n\n')+2; j=b.index(b'\n',i); m=re.match(rb'-Y (\d+) \+X (\d+)',b[i:j]); H,W=int(m[1]),int(m[2]); d=np.frombuffer(b,np.uint8); p=j+1
    out=np.zeros((H,W,4),np.uint8)
    for y in range(H):
        assert d[p]==2 and d[p+1]==2; p+=4
        for c in range(4):
            x=0
            while x<W:
                n=int(d[p]); p+=1
                if n>128: out[y,x:x+n-128,c]=d[p]; p+=1; x+=n-128
                else: out[y,x:x+n,c]=d[p:p+n]; p+=n; x+=n
    e=out[...,3].astype(np.int32); f=np.where(e>0,np.ldexp(1.0,e-136),0)[...,None]
    return (out[...,:3]*f).astype(np.float32)
def tone(x,g=1.0):
    x=x*g; x=x/(1+x); return (np.clip(x,0,1)**(1/2.2)*255).astype(np.uint8)
