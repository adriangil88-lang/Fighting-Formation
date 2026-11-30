import sys,math,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from roadmask import mask
def analyze(n,verbose=True):
    m,t=load(n);mk=mask(n);H,Wd=mk.shape;nb=neighbors(m);res={}
    yy,xx=np.mgrid[0:H,0:Wd] if False else (None,None)
    for k,v in m['hexes'].items():
        cx,cy=v['x'],v['y'];x0,x1,y0,y1=int(cx-80),int(cx+80),int(cy-80),int(cy+80)
        x0=max(x0,0);y0=max(y0,0);x1=min(x1,Wd);y1=min(y1,H)
        sub=mk[y0:y1,x0:x1];ys,xs=np.nonzero(sub);xs=xs+x0-cx;ys=ys+y0-cy
        # dentro del hexagono pointy-top (apotema 65): |y|<=75, |x|*? 
        inside=(np.abs(xs)<=65.1)&(np.abs(ys)*0.5+np.abs(xs)*(math.sqrt(3)/2)<=65.1)
        xs,ys=xs[inside],ys[inside];tot=len(xs)
        sides={}
        for name,dq,dr in DIRS:
            ang=math.atan2(DY*dr,W*(dq+dr/2));ux,uy=math.cos(ang),math.sin(ang)
            # distancia al lado = proyeccion sobre normal (apotema 65): cuenta pixeles a <=14 del borde
            proj=xs*ux+ys*uy
            sel=proj>=65-14
            sides[name]=int(sel.sum())
        res[k]=(tot,sides)
    return m,t,res,nb
if __name__=='__main__':
    n=int(sys.argv[1]);m,t,res,nb=analyze(n);hx=t['hexes']
    for k,(tot,sd) in sorted(res.items()):
        h=hx[k];decl=set(h.get('roadSides',[]))
        det={s for s,c in sd.items() if c>=25 and nb[k].get(s)}
        flag=[]
        if tot>=150 and not h['road']: flag.append('ROAD?')
        if h['road'] and tot<60 and h['type']!='building': flag.append('noroad?')
        if det-decl: flag.append('add '+','.join(sorted(det-decl)))
        if decl-det: flag.append('rem '+','.join(sorted(decl-det)))
        if flag: print(k,h['type'],'tot',tot,{s:c for s,c in sd.items() if c},'decl',sorted(decl),'|',' ; '.join(flag))
