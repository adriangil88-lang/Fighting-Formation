"""obscross.py MAP : aristas cuyo segmento centro-centro corta la linea de arte (marron) -> candidatas por 'separacion'"""
import sys,math,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from obsdet import mask
from scipy import ndimage
def cross(n,region=None):
    m,t=load(n);a,mk=mask(n);nb=neighbors(m);seen=set();out={}
    lab,nl=ndimage.label(mk,structure=np.ones((3,3)));sz=ndimage.sum(mk,lab,range(1,nl+1))
    keep=np.isin(lab,[i+1 for i,s in enumerate(sz) if s>400]);
    cent={k:(v['x'],v['y']) for k,v in m['hexes'].items()}
    on={k:bool(keep[int(y),int(x)]) for k,(x,y) in cent.items() if 0<=int(y)<keep.shape[0] and 0<=int(x)<keep.shape[1]}
    for k in m['hexes']:
        for d,k2 in nb[k].items():
            e=edgekey(k,k2)
            if e in seen: continue
            seen.add(e);(x1,y1),(x2,y2)=cent[e.split('|')[0]],cent[e.split('|')[1]]
            hits=[keep[int(y1+(y2-y1)*s/30),int(x1+(x2-x1)*s/30)] for s in range(31) if 0<=int(y1+(y2-y1)*s/30)<keep.shape[0] and 0<=int(x1+(x2-x1)*s/30)<keep.shape[1]]
            if any(hits): out[e]=sum(hits)
    return m,t,out,on,keep
if __name__=='__main__':
    n=int(sys.argv[1]);m,t,o,on,keep=cross(n)
    ob={e for e,v in t['edges'].items() if v=='tankObstacle'}
    print('cross',len(o),'data',len(ob),'ambos',len(ob&set(o)))
    print('data sin cruce',sorted(ob-set(o)));print('cruce no data',sorted(set(o)-ob))
    print('centros sobre linea',sorted(k for k,v in on.items() if v))
