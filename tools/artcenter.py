import sys,math,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
_c={}
def arr(n):
    if n not in _c: _c[n]=np.array(Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(int)
    return _c[n]
def woodmask(a):
    R,G,B=a[...,0],a[...,1],a[...,2]
    return (G-R>=6)&(G-B>=14)&(R<=150)&(G<=175)
def bldmask(a):
    R,G,B=a[...,0],a[...,1],a[...,2]
    brown=(R-B>=45)&(R-G>=18)&(R>=100)&(R<=240)&(G>=60)
    gray=(abs(R-G)<=10)&(abs(G-B)<=14)&(R<=175)&(R>=70)   # tejados grises oscuros (mapas 10/11)
    return brown,gray
def centerfrac(mk,x,y,r=7):
    ys,xs=np.mgrid[int(y)-r:int(y)+r+1,int(x)-r:int(x)+r+1]
    sel=(xs-x)**2+(ys-y)**2<=r*r
    return float(mk[ys[sel],xs[sel]].mean())
if __name__=='__main__':
    for n in range(14):
        m,t=load(n);a=arr(n);wm=woodmask(a);bb,bg=bldmask(a)
        out=[]
        for k,h in t['hexes'].items():
            v=m['hexes'][k];x,y=v['x'],v['y']
            if h['type']=='woods':
                f=centerfrac(wm,x,y)
                if (f>=0.5)!=bool(h.get('centerOnArtwork')): out.append((k,'woods',round(f,2),h.get('centerOnArtwork')))
            elif h['type']=='building':
                f=centerfrac(bb,x,y);g=centerfrac(bg,x,y)
                if ((f>=0.5) or (g>=0.5))!=bool(h.get('centerOnArtwork')): out.append((k,'bld',round(f,2),round(g,2),h.get('centerOnArtwork')))
            elif h.get('centerOnArtwork'): out.append((k,h['type'],'cOA en tipo '+h['type']))
        print(n,len(out),out[:40])
