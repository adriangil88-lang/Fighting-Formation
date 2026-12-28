# Marcadores "B" (Bridgehead, regla especial 9.B) del mapa 9: discos grises con una B sobre el arroyo. Devuelve los hexsides (pares de hexes adyacentes) más cercanos a cada disco.
import json,math
from PIL import Image
import numpy as np
from scipy import ndimage as ndi
im=np.array(Image.open('/home/claude/fighting-formation/data/FF-29_Map-09.jpg').convert('RGB')).astype(int)
R,G,B=im[...,0],im[...,1],im[...,2]
disc=(R>55)&(R<150)&(abs(R-G)<20)&(abs(G-B)<24)
disc=ndi.binary_fill_holes(ndi.binary_closing(disc,iterations=3))
lab,k=ndi.label(disc)
hx=json.load(open('/home/claude/fighting-formation/data/maps/map09.json'))['hexes']
pts={q:(v['x'],v['y']) for q,v in hx.items()}
res=[]
for i in range(1,k+1):
    ys,xs=np.nonzero(lab==i); n=len(xs)
    if not (350<n<1400): continue
    w=xs.max()-xs.min()+1; h=ys.max()-ys.min()+1
    if not (0.8<w/h<1.25) or not (22<w<40): continue
    cx,cy=xs.mean(),ys.mean()
    # par de hexes adyacentes cuyo punto medio de arista está más cerca
    best=None
    for a,(ax,ay) in pts.items():
        for b,(bx,by) in pts.items():
            if a<b and math.hypot(ax-bx,ay-by)<140:
                dd=math.hypot((ax+bx)/2-cx,(ay+by)/2-cy)
                if best is None or dd<best[0]: best=(dd,a,b)
    res.append({'x':round(cx),'y':round(cy),'n':int(n),'edge':best[1]+'|'+best[2],'d':round(best[0])})
print(json.dumps(sorted(res,key=lambda r:r['y'])))
