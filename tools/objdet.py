import sys,math,numpy as np,json
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from artcenter import arr
R=75.2
def detect(n,thr=0.45):
    m,t=load(n);a=arr(n);r,g,b=a[...,0],a[...,1],a[...,2]
    sal=(r-g>=26)&(r-b>=38)&(r>=165)&(r<=250)&(g>=70)
    res={}
    for k,v in m['hexes'].items():
        cs=[(v['x']+R*math.cos(math.radians(60*i-30)),v['y']+R*math.sin(math.radians(60*i-30))) for i in range(6)]
        hits=0;tot=0
        for i in range(6):
            (x1,y1),(x2,y2)=cs[i],cs[(i+1)%6]
            for s in range(1,15):
                f=s/15;x=x1+(x2-x1)*f;y=y1+(y2-y1)*f
                dx,dy=v['x']-x,v['y']-y;L=math.hypot(dx,dy)
                hit=False
                for off in (4,6,8,10):
                    xi,yi=int(x+dx/L*off),int(y+dy/L*off)
                    if 0<=yi<a.shape[0] and 0<=xi<a.shape[1] and sal[yi,xi]: hit=True
                tot+=1;hits+=hit
        res[k]=hits/max(1,tot)
    return m,t,res
if __name__=='__main__':
    for n in range(14):
        m,t,res=detect(n);d={k for k,f in res.items() if f>=0.5};o={k for k,h in t['hexes'].items() if h.get('objective')}
        print(n,'det',sorted(d),'data',sorted(o),'OK' if d==o else 'DIFF',sorted((k,round(res[k],2)) for k in (d^o)))
