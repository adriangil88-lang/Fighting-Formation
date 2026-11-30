#!/usr/bin/env python3
"""coasheet.py OUT.png MAP:HEX ... : mosaico de recortes ampliados (x3.2) del centro de cada hex con circulo en el punto central; etiqueta: map:hex tipo flag actual / fraccion arte"""
import sys,math,json
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from artcenter2 import center_flags
from PIL import Image,ImageDraw,ImageFont
Image.MAX_IMAGE_PIXELS=None
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',15)
out=sys.argv[1];items=[s.split(':') for s in sys.argv[2:]];half=50;sc=3.2;cols=5
cache={};tiles=[]
for n,h in items:
    n=int(n)
    if n not in cache: cache[n]=(load(n),Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB'),center_flags(n)[2])
    (m,t),im,fr=cache[n];v=m['hexes'][h];x,y=int(v['x']),int(v['y'])
    c=im.crop((x-half,y-half,x+half,y+half)).resize((int(2*half*sc),int(2*half*sc)),Image.LANCZOS)
    d=ImageDraw.Draw(c);r=7*sc;cx=half*sc
    d.ellipse((cx-r,cx-r,cx+r,cx+r),outline=(255,0,0),width=2)
    hh=t['hexes'][h];T=Image.new('RGB',(c.width,c.height+22),(255,255,255));T.paste(c,(0,22))
    ImageDraw.Draw(T).text((3,2),f"{n}:{h} {hh['type'][:3]} cur={'T' if hh.get('centerOnArtwork') else 'F'} f={fr[h]:.2f}",fill=(0,0,0),font=F)
    tiles.append(T)
tw,th=tiles[0].size;rows=(len(tiles)+cols-1)//cols
S=Image.new('RGB',(tw*cols,th*rows),(255,255,255))
for i,tl in enumerate(tiles): S.paste(tl,((i%cols)*tw,(i//cols)*th))
S.save(out);print(S.size)
