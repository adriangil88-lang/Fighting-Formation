"""obsview.py MAP X0 Y0 X1 Y1 SC OUT [E1,E2,...]  : recorte; aristas de datos tankObstacle en naranja, extra (lista) en magenta, etiquetas de hex"""
import sys,math
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image,ImageDraw,ImageFont
Image.MAX_IMAGE_PIXELS=None
n=int(sys.argv[1]);x0,y0,x1,y1=map(int,sys.argv[2:6]);sc=float(sys.argv[6]);out=sys.argv[7]
extra=sys.argv[8].split(',') if len(sys.argv)>8 and sys.argv[8] else []
kinds=sys.argv[9].split(',') if len(sys.argv)>9 else ['tankObstacle']
m,t=load(n);im=Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB').crop((x0,y0,x1,y1)).resize((int((x1-x0)*sc),int((y1-y0)*sc)),Image.LANCZOS)
d=ImageDraw.Draw(im);F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',13)
def seg(e,col,w):
    p,q=e.split('|');pa=m['hexes'][p];pb=m['hexes'][q]
    ex,ey=(pa['x']+pb['x'])/2,(pa['y']+pb['y'])/2;dx,dy=pb['x']-pa['x'],pb['y']-pa['y'];L=math.hypot(dx,dy);ux,uy=-dy/L,dx/L
    d.line([((ex-ux*37.6-x0)*sc,(ey-uy*37.6-y0)*sc),((ex+ux*37.6-x0)*sc,(ey+uy*37.6-y0)*sc)],fill=col,width=w)
for k,v in m['hexes'].items():
    cx,cy=(v['x']-x0)*sc,(v['y']-y0)*sc
    if -40<cx<im.width+40 and -40<cy<im.height+40:
        d.text((cx-10,cy-6),k,fill=(0,0,0),font=F);d.ellipse((cx-2,cy-2,cx+2,cy+2),fill=(255,255,255))
COL={'tankObstacle':(255,128,0),'stream':(255,0,255),'trench':(0,0,0),'wall':(0,0,255),'bocage':(255,0,0)}
for e,ty in t['edges'].items():
    if ty in kinds: seg(e,COL[ty],4)
for e in extra: seg(e,(255,0,255) if e else (0,0,0),3)
im.save(out)
