#!/usr/bin/env python3
"""craterview.py MAP X0 Y0 X1 Y1 SCALE OUT : recorte con rejilla fina, etiqueta de cada hex y circulo rojo en los hexes con craters=true"""
import sys,math
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image,ImageDraw,ImageFont
Image.MAX_IMAGE_PIXELS=None
n=int(sys.argv[1]);x0,y0,x1,y1=map(int,sys.argv[2:6]);sc=float(sys.argv[6]);out=sys.argv[7]
m,t=load(n);im=Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB').crop((x0,y0,x1,y1)).resize((int((x1-x0)*sc),int((y1-y0)*sc)),Image.LANCZOS)
d=ImageDraw.Draw(im);F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',int(14))
R=75.2
for k,v in m['hexes'].items():
    cx,cy=(v['x']-x0)*sc,(v['y']-y0)*sc
    if not(-50<cx<im.width+50 and -50<cy<im.height+50): continue
    pts=[(cx+R*sc*math.cos(math.radians(60*i-30)),cy+R*sc*math.sin(math.radians(60*i-30))) for i in range(6)]
    h=t['hexes'][k];c=h.get('craters')
    d.line(pts+[pts[0]],fill=(255,0,0) if c else (90,90,90),width=3 if c else 1)
    d.text((cx-10,cy-5),k,fill=(255,0,0) if c else (0,0,0),font=F)
im.save(out)
