import json,sys,os
from PIL import Image,ImageDraw,ImageFont
d=json.load(open('/home/claude/ballsff/public/rebuild-data/nba.v1.json'))
P=sorted([p for p in d['players'] if os.path.exists(f'/tmp/hs/{p["id"]}.png')],key=lambda p:-p['mpg']*max(1,p['s'].get('gp',0))**.3)
json.dump([(p['id'],p['n']) for p in P],open('/tmp/hs/order.json','w'))
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',15); C,R=8,5
for k in range((len(P)+C*R-1)//(C*R)):
    g=Image.new('RGB',(C*250,R*300),(120,150,170)); dr=ImageDraw.Draw(g)
    for j,p in enumerate(P[k*C*R:(k+1)*C*R]):
        try: im=Image.open(f'/tmp/hs/{p["id"]}.png').convert('RGBA')
        except Exception: continue
        w,h=im.size; im=im.crop((int(w*.22),0,int(w*.78),int(h*.86))).resize((250,int(250*(h*.86)/(w*.56))))
        x,y=(j%C)*250,(j//C)*300; g.paste(im,(x,y),im); dr.rectangle((x,y+280,x+250,y+300),fill=(0,0,0)); dr.text((x+4,y+281),f'{k*C*R+j} {p["n"]}',font=F,fill=(255,255,0))
    g.save(f'/tmp/hs/s{k}.jpg',quality=88)
print(len(P),k+1)
