import sys,math,numpy as np,json
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS=None
def mask(n):
    a=np.array(Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(int)
    R,G,B=a[...,0],a[...,1],a[...,2]
    mk=(R>=100)&(R<=205)&(G>=80)&(G<=170)&(B>=25)&(B<=115)&(R-B>=60)&(R-G>=10)&(R-G<=50)
    return a,ndimage.binary_opening(mk,iterations=1)
def edgefrac(n,thr=9):
    m,t=load(n);a,mk=mask(n);dist=ndimage.distance_transform_edt(~mk);nb=neighbors(m);seen=set();out={}
    for k in m['hexes']:
        for d,k2 in nb[k].items():
            e=edgekey(k,k2)
            if e in seen: continue
            seen.add(e);pa=m['hexes'][e.split('|')[0]];pb=m['hexes'][e.split('|')[1]]
            mx,my=(pa['x']+pb['x'])/2,(pa['y']+pb['y'])/2;dx,dy=pb['x']-pa['x'],pb['y']-pa['y'];L=math.hypot(dx,dy);ux,uy=-dy/L,dx/L
            ds=[dist[int(my+uy*s),int(mx+ux*s)] for s in range(-34,35,4) if 0<=int(my+uy*s)<dist.shape[0] and 0<=int(mx+ux*s)<dist.shape[1]]
            out[e]=(float(np.mean([x<=thr for x in ds])),float(np.mean(ds)))
    return m,t,mk,out
if __name__=='__main__':
    n=int(sys.argv[1]);m,t,mk,o=edgefrac(n)
    print('mask px',int(mk.sum()))
    ob={e for e,v in t['edges'].items() if v=='tankObstacle'}
    det={e for e,(f,md) in o.items() if f>=0.7}
    print('data',len(ob),'detected',len(det))
    print('data not det',sorted([(e,round(o[e][0],2),round(o[e][1],1)) for e in ob-det]))
    print('det not data',sorted([(e,round(o[e][0],2)) for e in det-ob]))
