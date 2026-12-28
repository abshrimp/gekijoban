import json,zlib,struct
from PIL import Image,ImageDraw,ImageFont
p=json.load(open('pools.json'))
for i,items in enumerate([['劇場版スロット'],*p,['✦']]):
 for j,string in enumerate(items):
  h=[90,160,145,145,90][i]
  im=Image.new('RGB',(1200,h),'#220711')
  d=ImageDraw.Draw(im)
  for x in [28,35,1164,1171]:d.line((x,0,x,h),fill='#ca8a47',width=2)
  if i in (0,4):
   if i==4:string='◆'
   y=26 if not i else 63
   for off in [0,7]:
    yy=y+off*(1 if not i else -1)
    d.line((28,yy,1172,yy),fill='#ce9047',width=2)
   d.rectangle((28,0 if not i else 65,1172,25 if not i else 90),fill='#220711')
   for x in range(60,1160,36):d.ellipse((x-3,y-3,x+3,y+3),fill='#ffdf99')
  if i==1:string='劇場版　'+string
  if i==4:
   d.polygon([(600,13),(617,28),(600,43),(583,28)],fill='#ffc477')
   for x in [410,635]:d.line((x,28,x+155,28),fill='#ca8a47',width=2)
  else:
   f=ImageFont.truetype('title.otf',[32,88,112,112][i])
   f=f.font_variant(size=min(f.size,int(1050*f.size/max(1,f.getlength(string)))))
   l,t,r,b=f.getbbox(string)
   d.text(((1200-r-l)/2,(h-b-t)/2+(14 if not i else 0)),string,font=f,fill='#fff1cc' if i==1 else '#ffd480')
  raw=b''.join(b'\0'+im.crop((0,y,1200,y+1)).tobytes() for y in range(h))
  c=zlib.compressobj(6,wbits=-15)
  open(f'public/{i}-{j}.bin','wb').write(struct.pack('>II',len(raw),zlib.adler32(raw))+c.compress(raw)+c.flush(zlib.Z_FINISH if i==4 else zlib.Z_FULL_FLUSH))
