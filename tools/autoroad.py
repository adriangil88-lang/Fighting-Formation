import sys,math,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from roadmask import mask
from scipy import ndimage
R6=W/math.sqrt(3)  # radio ~75.17
def hexside_crossings(n,mk=None,m=None,minov=7):
    """devuelve {edgekey: overlap_px} para cada hexside compartido, midiendo mascara de carretera en una franja de +-4..11 px a cada lado de la arista,
    a lo largo del segmento (excluye los 8 px cercanos a cada vertice)"""
    m=m or load(n)[0];mk=mk if mk is not None else mask(n)
    mk=ndimage.binary_opening(mk,iterations=3)
    H,Wd=mk.shape;nb=neighbors(m);out={}
    for k,v in m['hexes'].items():
        cx,cy=v['x'],v['y']
        for name,dq,dr in DIRS:
            o=nb[k].get(name)
            if not o or edgekey(k,o)!=edgekey(k,o) : continue
            key=edgekey(k,o)
            if key in out: continue
            # geometria del lado: normal (ux,uy) hacia el vecino, tangente (tx,ty)
            ang=math.atan2(DY*dr,W*(dq+dr/2));ux,uy=math.cos(ang),math.sin(ang);tx,ty=-uy,ux
            ap=W/2  # apotema ~65.1
            half=R6/2 # semilongitud del lado ~37.6
            cnt=[]
            for j in range(-int(half)+4,int(half)-3):
                hit=0
                for off in (-11,-8,-5,5,8,11):
                    x=int(round(cx+ux*(ap+off)+tx*j));y=int(round(cy+uy*(ap+off)+ty*j))
                    if 0<=x<Wd and 0<=y<H and mk[y,x]: hit+=1
                cnt.append(hit>=2)  # ambos lados o al menos 2 muestras
            out[key]=(sum(cnt),max(_runs(cnt)) if any(cnt) else 0)
    return out
def _runs(c):
    r=[];n=0
    for x in c:
        if x:n+=1
        else:
            if n:r.append(n)
            n=0
    if n:r.append(n)
    return r
def auto_sides(n,minrun=13):
    m,t=load(n);hc=hexside_crossings(n,m=m);nb=neighbors(m);res={k:[] for k in m['hexes']}
    for k in m['hexes']:
        for name,o in nb[k].items():
            c=hc.get(edgekey(k,o))
            if c and c[1]>=minrun: res[k].append(name)
    return m,t,res,hc
if __name__=='__main__':
    n=int(sys.argv[1]);m,t,res,hc=auto_sides(n);hx=t['hexes'];d=0;tot=0
    for k in sorted(res):
        a=set(res[k]);b=set(hx[k].get('roadSides',[]));tot+=len(b)
        if a!=b:
            d+=1
            if '-v' in sys.argv: print(k,hx[k]['type'],'decl',sorted(b),'auto',sorted(a))
    print('map',n,'hexes distintos',d,'de',len(res),'lados decl',tot)
