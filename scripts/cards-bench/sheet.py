# python sheet.py <folder> <pack|box>: joins the shots into one contact sheet
import sys,glob
from PIL import Image
d,k=sys.argv[1:3]
f=sorted(glob.glob(f'{d}/{k}-*.png'),key=lambda x:int(''.join(c for c in x.split('-')[-1].split('.')[0] if c.isdigit())))
im=[Image.open(x).convert('RGB') for x in f]
im=[x.resize((300,int(300*x.height/x.width))) for x in im]
c=min(5,len(im));h=im[0].height+5
o=Image.new('RGB',(305*c,h*((len(im)+c-1)//c)))
for i,x in enumerate(im):o.paste(x,(305*(i%c),h*(i//c)))
o.save(f'{d}/{k}.jpg',quality=88)
