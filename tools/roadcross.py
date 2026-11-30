import sys,math,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from roadmask import mask
from scipy import ndimage
AP=58.0  # apotema interior
def crossings(n,mk=None,m=None):
    m=m or load(n)[0];mk=mk if mk is not None else mask(n)
    mk=ndimage.binary_opening(mk,iterations=1)
    H,Wd=mk.shape;res={}
    for k,v in m['hexes'].items():
        cx,cy=v['x'],v['y'];per=[]  # puntos del perimetro interior: (side,t)
        for si,(name,dq,dr) in enumerate(DIRS):
            ang=math.atan2(DY*dr,W*(dq+dr/2));ux,uy=math.cos(ang),math.sin(ang);tx,ty=-uy,ux
            half=AP/math.sqrt(3)  # semilongitud del lado interior
            for j in range(61):
                tt=-half+2*half*j/60
                x=int(round(cx+ux*AP+tx*tt));y=int(round(cy+uy*AP+ty*tt))
                ok=0<=x<Wd and 0<=y<H and mk[max(y-1,0):y+2,max(x-1,0):x+2].any()
                per.append((name,tt/half,ok))
        # clusters circulares
        N=len(per);flags=[p[2] for p in per];cl=[];i=0
        start=next((i for i in range(N) if not flags[i]),None)
        if start is None: res[k]=[];continue
        i=start;cur=[]
        for s in range(1,N+1):
            j=(start+s)%N
            if flags[j]: cur.append(j)
            else:
                if cur: cl.append(cur);cur=[]
        out=[]
        for c in cl:
            if len(c)<5: continue
            mid=per[c[len(c)//2]];a=per[c[0]];b=per[c[-1]]
            out.append({'side':mid[0],'t':round(mid[1],2),'w':len(c),'from':(a[0],round(a[1],2)),'to':(b[0],round(b[1],2))})
        res[k]=out
    return res
def cands(c):
    st={c['side']}
    if c['from'][0]!=c['to'][0]: st|={c['from'][0],c['to'][0]}
    elif abs(c['t'])>0.8:
        j=[d[0] for d in DIRS];i=j.index(c['side']);st.add(j[(i+(1 if c['t']>0 else -1))%6])
    return st
def compare(n):
    m,t=load(n);nb=neighbors(m);cr=crossings(n);hx=t['hexes'];out=[]
    for k in sorted(cr):
        h=hx[k];decl=set(h.get('roadSides',[]));cl=[(c,{s for s in cands(c) if nb[k].get(s)}) for c in cr[k]]
        cl=[(c,s) for c,s in cl if s]
        used=set()
        miss=[]
        for c,s in cl:
            if s&decl: used|=s&decl
            else: miss.append((c['side'],c['t'],c['w']))
        # lados declarados que ningun cluster explica
        spur=[d for d in decl if nb[k].get(d) and not any(d in s for c,s in cl)]
        if miss or spur: out.append((k,h['type'],sorted(decl),'FALTA' ,miss,'SOBRA',spur))
    return out
if __name__=="__main__":
    for n in map(int,sys.argv[1:]):
        o=compare(n);print('map',n,len(o))
        for x in o: print('  ',*x)
