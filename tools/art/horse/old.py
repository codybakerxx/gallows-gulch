import json,struct,numpy as np,sys
from PIL import Image,ImageDraw
b=open('/home/claude/gallows-gulch/assets/models/Horse.glb','rb').read() if len(sys.argv)<2 else open(sys.argv[1],'rb').read()
jl=struct.unpack('<I',b[12:16])[0]; J=json.loads(b[20:20+jl]); B=b[20+jl+8:]
def acc(i):
    a=J['accessors'][i]; bv=J['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; dt={5126:np.float32,5123:np.uint16,5125:np.uint32,5121:np.uint8}[a['componentType']]
    o=bv.get('byteOffset',0)+a.get('byteOffset',0); return np.frombuffer(B,dt,a['count']*n,o).reshape(a['count'],n)
P=J['meshes'][0]['primitives'][0]; pos=acc(P['attributes']['POSITION']); T=[acc(t['POSITION']) for t in P['targets']]; idx=acc(P['indices'])[:,0] if 'indices' in P else np.arange(len(pos))
print(J['nodes'],len(pos),len(idx)//3,len(T),pos.min(0),pos.max(0)); A=J['animations'][0]; t=acc(A['samplers'][0]['input']); print(t.ravel(), acc(A['samplers'][0]['output']).reshape(len(t),-1).shape)
h=pos[:,1].max()-pos[:,1].min(); s=2.2/h; ty=-pos[:,1].min()*s
F=np.array([ (pos+d)*s+[0,ty,0] for d in T]); base=pos*s+[0,ty,0]; np.savez('/home/claude/horse/old.npz',F=F,base=base,idx=idx)
W=440; im=Image.new('RGB',(W*4,300*4),(255,255,255)); dr=ImageDraw.Draw(im)
for k in range(16):
    V=base if k==15 else F[k]; ox,oy=(k%4)*W,(k//4)*300
    for t3 in idx.reshape(-1,3):
        q=[(ox+W/2+V[i,2]*125,oy+285-V[i,1]*120) for i in t3]; dr.polygon(q,outline=(90,90,90) if V[t3,0].mean()>0 else (200,120,120))
    dr.text((ox+5,oy+5),str(k),fill=(0,0,0)); dr.line((ox,oy+285,ox+W,oy+285),fill=(0,0,255))
im.save('/home/claude/horse/old.png')
