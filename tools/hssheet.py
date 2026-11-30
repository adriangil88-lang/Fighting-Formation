#!/usr/bin/env python3
"""hssheet.py OUT.png MAP:HEXA|HEXB ... : mosaico de hexsides (puntos cian en los vertices) a x2.4; etiqueta con tipos, estado actual y cobertura detectada"""
import sys,math,json
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from fullart import cover
from PIL import Image,ImageDraw,ImageFont
Image.MAX_IMAGE_PIXELS=None
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',14)
out=sys.argv[1];items=[s.split(':') for s in sys.argv[2:]];half=62;sc=2.5;cols=5;R=75.2
cache={};tiles=[]
for n,pair in items:
    n=int(n);a,b=pair.split('|')
    if n not in cache:
        m,t,o=cover(n);cache[n]=(m,t,o,Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB'))
    m,t,o,im=cache[n];pa=m['hexes'][a];pb=m['hexes'][b]
    mx,my=(pa['x']+pb['x'])/2,(pa['y']+pb['y'])/2;dx,dy=pb['x']-pa['x'],pb['y']-pa['y'];L=math.hypot(dx,dy);ux,uy=-dy/L,dx/L
    x0,y0=int(mx-half),int(my-half)
    c=im.crop((x0,y0,x0+2*half,y0+2*half)).resize((int(2*half*sc),int(2*half*sc)),Image.LANCZOS);d=ImageDraw.Draw(c)
    for sgn in(-1,1):
        px=(mx+ux*R/2*sgn-x0)*sc;py=(my+uy*R/2*sgn-y0)*sc;d.ellipse((px-5,py-5,px+5,py+5),fill=(0,255,255),outline=(0,0,0))
    cur=t.get('fullArtworkSides',{})
    dirs=[q[0] for q in DIRS]
    # direccion de a hacia b
    nb=neighbors(m);da=[k for k,v in nb[a].items() if v==b][0];db=[k for k,v in nb[b].items() if v==a][0]
    ca=da in cur.get(a,[]);cb=db in cur.get(b,[])
    T=Image.new('RGB',(c.width,c.height+20),(255,255,255));T.paste(c,(0,20))
    ImageDraw.Draw(T).text((3,2),f"{n}:{a}|{b} {t['hexes'][a]['type'][:2]}/{t['hexes'][b]['type'][:2]} cur={int(ca)}{int(cb)} f={o.get((a,da),0):.2f}/{o.get((b,db),0):.2f}",fill=(0,0,0),font=F)
    tiles.append(T)
tw,th=tiles[0].size;rows=(len(tiles)+cols-1)//cols
S=Image.new('RGB',(tw*cols,th*rows),(255,255,255))
for i,tl in enumerate(tiles): S.paste(tl,((i%cols)*tw,(i//cols)*th))
S.save(out);print(S.size)
