import sys,math,numpy as np,json
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
_cache={}
def img(n):
    if n not in _cache: _cache[n]=np.array(Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(int)
    return _cache[n]
def edge_pts(m,a,b,half=30,step=2):
    pa=m['hexes'][a];pb=m['hexes'][b]
    mx,my=(pa['x']+pb['x'])/2,(pa['y']+pb['y'])/2;dx,dy=pb['x']-pa['x'],pb['y']-pa['y'];L=math.hypot(dx,dy);ux,uy=-dy/L,dx/L
    return [(mx+ux*s,my+uy*s) for s in range(-half,half+1,step)],(dx/L,dy/L)
def band_pixels(a,pts,nrm,w=5):
    H,Wd,_=a.shape;out=[]
    for (x,y) in pts:
        best=None
        for o in range(-w,w+1):
            xi=int(round(x+nrm[0]*o));yi=int(round(y+nrm[1]*o))
            if 0<=xi<Wd and 0<=yi<H:
                p=a[yi,xi]
                # hedge score: dark green
                sc=(p[1]-p[0])+(p[1]-p[2])  - 0  
                if best is None or p[0]+p[1]+p[2]<best[0]: best=(p[0]+p[1]+p[2],p)
        if best: out.append(best[1])
    return out
MASKS={0:lambda R,G,B: R<=66 and G>=88 and G-R>=36 and G-B>=18}
CUR=[None]
def hedge_mask(p):
    R,G,B=p
    f=MASKS.get(CUR[0])
    if f: return f(R,G,B)
    return R<=58 and G>=85 and G-R>=50 and G-B>=30
_m={}
def score(n,a,b,half=30,mid=None):
    CUR[0]=n
    if n not in _m: _m[n]=load(n)[0]
    m=_m[n];A=img(n);pts,nrm=edge_pts(m,a,b,half=half if mid is None else mid)
    ps=band_pixels(A,pts,nrm)
    return sum(hedge_mask(p) for p in ps)/max(1,len(ps))
def score2(n,a,b): return score(n,a,b),score(n,a,b,mid=12)
if __name__=='__main__':
    n=int(sys.argv[1]);m,t=load(n);nb=neighbors(m)
    seen=set();pos=[];neg=[]
    for k in m['hexes']:
        for d,k2 in nb[k].items():
            e=edgekey(k,k2)
            if e in seen: continue
            seen.add(e);s=score(n,*e.split('|'))
            (pos if t['edges'].get(e)=='bocage' else neg).append((s,e))
    import numpy as np
    print('pos',len(pos),np.percentile([s for s,_ in pos],[5,25,50]) if pos else '')
    print('neg',len(neg),np.percentile([s for s,_ in neg],[50,75,90,95,99]))
    print('pos<0.5',sorted(pos)[:15]);print('neg>0.5',sorted(neg,reverse=True)[:15])
