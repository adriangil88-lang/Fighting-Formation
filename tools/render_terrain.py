#!/usr/bin/env python3
"""render_terrain.py MAP X0 Y0 X1 Y1 SCALE OUT.png [--side] [--only]
Dibuja sobre el mapa la clasificacion de data/terrain/mapNN.json:
 contorno del hex coloreado por tipo (building=marron, commTrench=naranja, woods=verde oscuro, rough=gris, field=amarillo, open=sin contorno),
 texto: etiqueta, nivel (L-1/L1..), flags: R=road C=craters A=centerOnArtwork *=objective,
 lineas: carretera (cian) del centro a cada roadSide; aristas (bocage rojo, wall azul, stream magenta, tankObstacle naranja, trench negro);
 fullArtworkSides (verde claro grueso en el lado).
--only: no dibuja relleno (solo marcas). --side: genera imagen doble (original | superpuesta)."""
import sys,math
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image,ImageDraw
Image.MAX_IMAGE_PIXELS=None
a=sys.argv
n=int(a[1]);x0,y0,x1,y1=map(int,a[2:6]);sc=float(a[6]);out=a[7]
m,t=load(n);hx=t['hexes'];nb=neighbors(m)
base=Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB').crop((x0,y0,x1,y1))
raw=base.copy()
im=base.convert('RGBA');ov=Image.new('RGBA',im.size,(0,0,0,0));d=ImageDraw.Draw(ov)
TC={'building':(150,60,0),'commTrench':(255,140,0),'woods':(0,90,0),'rough':(90,90,90),'field':(200,170,0),'open':(0,0,0)}
EC={'bocage':(255,0,0),'wall':(0,0,255),'stream':(255,0,255),'tankObstacle':(255,128,0),'trench':(0,0,0)}
R=75.2
from PIL import ImageFont
FONT=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',22)
def P(x,y): return ((x-x0),(y-y0))
for k,v in m['hexes'].items():
    cx,cy=v['x'],v['y']
    if cx<x0-90 or cx>x1+90 or cy<y0-90 or cy>y1+90: continue
    h=hx[k];c=TC[h['type']]
    if h['type']!='open' or h['level']!=0:
        pts=[P(cx+R*math.cos(math.radians(60*i-30)),cy+R*math.sin(math.radians(60*i-30))) for i in range(6)]
        if h['type']!='open': d.polygon(pts,outline=c+(255,));d.line(pts+[pts[0]],fill=c+(255,),width=3)
        if h['level']!=0:
            d.ellipse((P(cx-9,cy+22)[0],P(cx-9,cy+22)[1],P(cx+9,cy+40)[0],P(cx+9,cy+40)[1]),outline=(0,0,0,255))
    for s in h.get('roadSides',[]):
        dq=[q for q in DIRS if q[0]==s][0];ex=cx+W*(dq[1]+dq[2]/2)/2;ey=cy+DY*dq[2]/2
        d.line([P(cx,cy),P(ex,ey)],fill=(0,220,255,255),width=5)
    if h.get('road') and not h.get('roadSides'): d.ellipse((P(cx-8,cy-8)+P(cx+8,cy+8)),fill=(0,220,255,255))
    fl=('R' if h['road'] else '')+('C' if h.get('craters') else '')+('A' if h.get('centerOnArtwork') else '')+('*' if h.get('objective') else '')
    d.text(P(cx-14,cy-40),f"{k}",fill=(0,0,0,255),font=FONT)
    d.text(P(cx-40,cy+6),f"{h['type'][:3]}{h['level']:+d}{fl}",fill=(255,0,0,255) if h['level']!=0 else (0,0,0,255),font=FONT)
    if h.get('objective'): d.ellipse((P(cx-30,cy-30)+P(cx+30,cy+30)),outline=(255,0,0,255),width=3)
    for s in t.get('fullArtworkSides',{}).get(k,[]):
        dq=[q for q in DIRS if q[0]==s][0];mx=cx+W*(dq[1]+dq[2]/2)/2;my=cy+DY*dq[2]/2
        ang=math.atan2(my-cy,mx-cx);ux,uy=-math.sin(ang),math.cos(ang)
        d.line([P(mx-ux*33,my-uy*33),P(mx+ux*33,my+uy*33)],fill=(0,255,0,255),width=8)
for e,ty in t['edges'].items():
    p,q=e.split('|');pa=m['hexes'][p];pb=m['hexes'][q]
    mx,my=(pa['x']+pb['x'])/2,(pa['y']+pb['y'])/2;dx,dy=pb['x']-pa['x'],pb['y']-pa['y'];L=math.hypot(dx,dy);ux,uy=-dy/L,dx/L
    d.line([P(mx-ux*37,my-uy*37),P(mx+ux*37,my+uy*37)],fill=EC[ty]+(255,),width=5)
im=Image.alpha_composite(im,ov).convert('RGB')
if '--side' in a:
    c=Image.new('RGB',(im.width*2,im.height));c.paste(raw,(0,0));c.paste(im,(im.width,0));im=c
im.resize((int(im.width*sc),int(im.height*sc)),Image.LANCZOS).save(out)
