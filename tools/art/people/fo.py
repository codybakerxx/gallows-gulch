import re,base64,json,struct,sys,os,io,glob
from PIL import Image, ImageDraw
root='/home/claude/dl/fitout/x/package/models/'
want=['fabric.leather','fabric.linen','floor.oak','floor.walnut','timber.grey-oak','wall.brick-red','wall.brick-white','wall.concrete','wall.oak','wall.plaster-clay','floor.concrete']
S=Image.new('RGB',(4*310,len(want)*310)); d=ImageDraw.Draw(S)
for r,n in enumerate(want):
    s=open(root+n+'.js').read(); b=max(re.findall(r'["\'`]([A-Za-z0-9+/=]{2000,})["\'`]',s),key=len)
    g=base64.b64decode(b); jl=struct.unpack('<I',g[12:16])[0]; j=json.loads(g[20:20+jl]); bo=20+jl+8
    for i,im in enumerate(j['images']):
        bv=j['bufferViews'][im['bufferView']]; o=bo+bv.get('byteOffset',0); dat=g[o:o+bv['byteLength']]
        p=Image.open(io.BytesIO(dat)).convert('RGB'); p.save(f'/tmp/fo/{n}_{i}.png'); S.paste(p.resize((300,300)),(i*310,r*310)); d.text((i*310+4,r*310+4),f'{n} {i} {im.get("name")} {p.size}',fill=(255,0,0))
    print(n,json.dumps(j['materials'])[:400])
S.save('/tmp/fo.jpg',quality=85)
