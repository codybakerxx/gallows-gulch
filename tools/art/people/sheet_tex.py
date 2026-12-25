import sys,os,glob
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS=None
root='/home/claude/dl/envp/x/package/asset/'
names=[n for n in sorted(os.listdir(root)) if os.path.isdir(root+n) and n!='hdris']
W=Image.new('RGB',(6*330,((len(names)+5)//6)*330)); d=ImageDraw.Draw(W)
for i,n in enumerate(names):
    fs=sorted(glob.glob(root+n+'/**/*',recursive=True)); c=[f for f in fs if any(k in f.lower() for k in ('col','diff','albedo','_diff')) and f.lower().endswith(('jpg','png','webp'))]
    if not c: print('none',n,[os.path.basename(f) for f in fs][:8]); continue
    im=Image.open(c[0]).convert('RGB').resize((325,325),Image.LANCZOS); W.paste(im,((i%6)*330,(i//6)*330)); d.text(((i%6)*330+4,(i//6)*330+4),n,fill=(255,255,0))
W.save('/tmp/tex.jpg',quality=85)
