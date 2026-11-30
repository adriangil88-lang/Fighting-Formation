import sys,math,numpy as np,json
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from artcenter import arr
from scipy import ndimage
R=75.2
OFF=7
OLIVE=lambda R,G,B:(R>=95)&(R<=185)&(G>=85)&(G<=175)&(B>=50)&(B<=135)&(R-B>=22)&(R-G<=22)&(G-B>=10)
def masks(n):
    a=arr(n);r,g,b=a[...,0],a[...,1],a[...,2]
    w=(g-r>=9)&(g-b>=30)&(r<=182)&(g<=210);w=ndimage.binary_closing(w,structure=np.ones((3,3)),iterations=2)
    brown=(r-b>=40)&(r-g>=14)&(r<=226)&(g>=40)&~((r>=214)&(g>=185))
    gray=(abs(r-g)<=11)&(abs(g-b)<=16)&(r<=214)&(r>=55)
    if n in (10,12): gray=(abs(r-g)<=14)&(abs(g-b)<=22)&(r<=140)&(r>=45); brown=brown|OLIVE(r,g,b) if n==10 else brown
    bl=ndimage.binary_closing(brown|gray,structure=np.ones((3,3)),iterations=1)
    return w,bl
DIRS=[('E',1,0),('SE',0,1),('SW',-1,1),('W',-1,0),('NW',0,-1),('NE',1,-1)]
def cover(n,tol=3):
    m,t=load(n);w,bl=masks(n);nb=neighbors(m);hx=t['hexes'];out={}
    wd=ndimage.binary_dilation(w,iterations=tol);bd=ndimage.binary_dilation(bl,iterations=tol)
    for k,v in m['hexes'].items():
        ty=hx[k]['type']
        if ty not in('woods','building'): continue
        for d,k2 in nb[k].items():
            ty2=hx[k2]['type']
            if ty2 not in ('woods','building'): continue
            # lado: vertices
            dq=[q for q in DIRS if q[0]==d][0]
            ang=math.atan2(DY*dq[2],W*(dq[1]+dq[2]/2))
            # vertices del hex en el lado d: centro + R*(cos,sin) de angulos ang±30
            pts=[];offs=[]
            a1=ang-math.radians(30);a2=ang+math.radians(30)
            x1,y1=v['x']+R*math.cos(a1),v['y']+R*math.sin(a1);x2,y2=v['x']+R*math.cos(a2),v['y']+R*math.sin(a2)
            ex,ey=x2-x1,y2-y1;el=math.hypot(ex,ey);nx,ny=-ey/el,ex/el
            for s_ in range(1,30):
                f=s_/30;px,py=x1+ex*f,y1+ey*f
                for o in (-OFF,OFF): pts.append((px+nx*o,py+ny*o))
            mk=wd if 'woods' in (ty,ty2) else bd
            hits=[bool(mk[int(round(y)),int(round(x))]) for x,y in pts if 0<=int(round(y))<mk.shape[0] and 0<=int(round(x))<mk.shape[1]]
            out[(k,d)]=sum(hits)/max(1,len(hits))
    return m,t,out
if __name__=='__main__':
    for n in range(14):
        m,t,o=cover(n);cur=t.get('fullArtworkSides',{})
        cs={(k,d) for k,s in cur.items() for d in s}
        det={kd for kd,f in o.items() if f>=0.97}
        print(n,'pairs',len(o),'cur',len(cs),'det',len(det),'cur-notdet',len(cs-det),'det-notcur',len(det-cs))
