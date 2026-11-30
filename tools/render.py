#!/usr/bin/env python3
"""render.py MAP X0 Y0 X1 Y1 SCALE OUT.png [--noedges]
Recorta la imagen del mapa (coords locales de imagen), dibuja etiquetas de hex (centro) y las aristas auto-detectadas
(rojo=bocage, azul=wall, magenta=stream, negro=otro). Usa data/maps/mapNN.json y data/terrain_auto/edgesNN.json."""
import json,sys,math
from PIL import Image,ImageDraw
Image.MAX_IMAGE_PIXELS=None
n=int(sys.argv[1]);x0,y0,x1,y1=map(int,sys.argv[2:6]);sc=float(sys.argv[6]);out=sys.argv[7]
D='/home/claude/ff29/data/'
m=json.load(open(D+f'maps/map{n:02d}.json'))
try: e=json.load(open(D+f'terrain_auto/edges{n:02d}.json'))
except Exception: e={}
im=Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB');d=ImageDraw.Draw(im)
col={'bocage':(255,0,0),'wall':(0,0,255),'stream':(255,0,255)}
if '--noedges' not in sys.argv:
  for k,v in e.items():
    a,b=k.split('|');pa=m['hexes'][a];pb=m['hexes'][b]
    mx,my=(pa['x']+pb['x'])/2,(pa['y']+pb['y'])/2;dx,dy=pb['x']-pa['x'],pb['y']-pa['y'];L=math.hypot(dx,dy);ux,uy=-dy/L,dx/L
    d.line([(mx-ux*37,my-uy*37),(mx+ux*37,my+uy*37)],fill=col.get(v['type'],(0,0,0)),width=6)
for k,v in m['hexes'].items(): d.text((v['x']-10,v['y']-16),k,fill=(0,0,0)); d.ellipse((v['x']-3,v['y']-3,v['x']+3,v['y']+3),outline=(0,0,0))
im=im.crop((x0,y0,x1,y1));im.resize((int(im.width*sc),int(im.height*sc))).save(out)
