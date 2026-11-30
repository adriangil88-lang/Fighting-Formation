import sys,numpy as np,collections
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
for n in map(int,sys.argv[1:]):
    m,t=load(n);im=np.array(Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(float)
    stats={}
    for k,v in m['hexes'].items():
        cx,cy=int(v['x']),int(v['y'])
        # parche 16x16 justo debajo del punto central (evita punto blanco y etiqueta)
        p=im[cy+14:cy+30,cx-12:cx+12].reshape(-1,3)
        stats[k]=np.median(p,axis=0)
    g=collections.defaultdict(list)
    for k,c in stats.items(): g[t['hexes'][k]['level']].append(c)
    print('map',n,{l:(len(c),np.round(np.mean(c,axis=0)).tolist()) for l,c in g.items()})
    # grünheit: g - (r+b)/2 ; buff: r>g
    out=[]
    for k,c in stats.items():
        gr=c[1]-c[0]; out.append((k,t['hexes'][k]['level'],round(gr,1),c.round().tolist()))
    import json;json.dump(out,open(f'/tmp/lvl{n}.json','w'))
