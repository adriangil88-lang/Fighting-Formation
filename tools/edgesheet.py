#!/usr/bin/env python3
"""edgesheet.py MAP OUT.png EDGE[:label] ... [--hexes H1,H2] : tiles (raw | arista geometrica en cian + aristas de datos) a escala 2"""
import sys,math
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image,ImageDraw,ImageFont
Image.MAX_IMAGE_PIXELS=None
FONT=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',16)
EC={'bocage':(255,0,0),'wall':(0,0,255),'stream':(255,0,255),'tankObstacle':(255,128,0),'trench':(0,0,0)}
def sheet(n,items,out,half=110,sc=2.0,cols=1,hexmode=False):
    m,t=load(n);base=Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')
    tiles=[]
    for it in items:
        if hexmode:
            c=m['hexes'][it];mx,my=c['x'],c['y'];lab=it;e=None
        else:
            a,b=it.split('|');pa=m['hexes'][a];pb=m['hexes'][b];mx,my=(pa['x']+pb['x'])/2,(pa['y']+pb['y'])/2;lab=it;e=(pa,pb)
        x0,y0=int(mx-half),int(my-half)
        raw=base.crop((x0,y0,x0+2*half,y0+2*half));ov=raw.copy().convert('RGBA');L=Image.new('RGBA',ov.size,(0,0,0,0));d=ImageDraw.Draw(L)
        for k,v in m['hexes'].items():
            if abs(v['x']-mx)>half+80 or abs(v['y']-my)>half+80: continue
            d.text((v['x']-x0-14,v['y']-y0-8),k,fill=(0,0,0,255),font=FONT)
            if k in t['hexes']:
                h=t['hexes'][k];fl=('R' if h['road'] else '')+('C' if h.get('craters') else '')+('A' if h.get('centerOnArtwork') else '')+('*' if h.get('objective') else '')
                d.text((v['x']-x0-22,v['y']-y0+8),h['type'][:3]+fl,fill=(200,0,0,255),font=FONT)
        for ek,ty in t['edges'].items():
            p,q=ek.split('|');pa=m['hexes'][p];pb=m['hexes'][q]
            ex,ey=(pa['x']+pb['x'])/2,(pa['y']+pb['y'])/2
            if abs(ex-mx)>half+40 or abs(ey-my)>half+40: continue
            dx,dy=pb['x']-pa['x'],pb['y']-pa['y'];Ln=math.hypot(dx,dy);ux,uy=-dy/Ln,dx/Ln
            d.line([(ex-ux*35-x0,ey-uy*35-y0),(ex+ux*35-x0,ey+uy*35-y0)],fill=EC[ty]+(255,),width=3)
        if e:
            pa,pb=e;ex,ey=(pa['x']+pb['x'])/2,(pa['y']+pb['y'])/2;dx,dy=pb['x']-pa['x'],pb['y']-pa['y'];Ln=math.hypot(dx,dy);ux,uy=-dy/Ln,dx/Ln
            d.line([(ex-ux*38-x0,ey-uy*38-y0),(ex+ux*38-x0,ey+uy*38-y0)],fill=(0,255,255,255),width=1)
            d.ellipse((ex-x0-3,ey-y0-3,ex-x0+3,ey-y0+3),fill=(0,255,255,255))
        o=Image.alpha_composite(ov,L).convert('RGB')
        W2=int(2*half*sc);tile=Image.new('RGB',(W2*2,W2+20),(255,255,255))
        tile.paste(raw.resize((W2,W2),Image.LANCZOS),(0,20));tile.paste(o.resize((W2,W2),Image.LANCZOS),(W2,20))
        ImageDraw.Draw(tile).text((4,2),f'{n}: {lab} '+(t['edges'].get(it,'-') if not hexmode else ''),fill=(0,0,0),font=FONT)
        tiles.append(tile)
    tw,th=tiles[0].size;rows=(len(tiles)+cols-1)//cols
    S=Image.new('RGB',(tw*cols,th*rows),(255,255,255))
    for i,tl in enumerate(tiles): S.paste(tl,((i%cols)*tw,(i//cols)*th))
    S.save(out)
if __name__=='__main__':
    a=sys.argv[1:];hexmode='--hexes' in a
    if hexmode: a.remove('--hexes')
    n=int(a[0]);sheet(n,a[2:],a[1],hexmode=hexmode,cols=1)
