import sys
from PIL import Image
O='/home/claude/gallows-gulch/assets/textures/'
ns=sys.argv[2:]; w=480
S=Image.new('RGB',(w*len(ns),w*2))
for i,n in enumerate(ns):
    c=Image.open(O+n+'_c.webp').convert('RGB'); m=Image.open(O+n+'_n.jpg')
    k=min(c.size); S.paste(c.crop((0,0,k,k)).resize((w,w),Image.LANCZOS),(i*w,0)); S.paste(m.crop((0,0,k,k)).resize((w,w),Image.LANCZOS),(i*w,w))
S.save(sys.argv[1],quality=88)
