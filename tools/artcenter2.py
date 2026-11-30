import sys,math,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from artcenter import arr
from scipy import ndimage
def bld_art(a):
    R,G,B=a[...,0],a[...,1],a[...,2]
    brown=(R-B>=40)&(R-G>=14)&(R<=226)&(G>=40)&~((R>=214)&(G>=185))
    gray=(abs(R-G)<=11)&(abs(G-B)<=16)&(R<=214)&(R>=55)
    return brown|gray
def wood_art(a):
    R,G,B=a[...,0],a[...,1],a[...,2]
    w=(G-R>=6)&(G-B>=14)&(R<=150)&(G<=175)
    return ndimage.binary_closing(w,structure=np.ones((3,3)),iterations=2)
def frac(mk,x,y,r=7,a=None):
    ys,xs=np.mgrid[int(y)-r:int(y)+r+1,int(x)-r:int(x)+r+1];sel=(xs-x)**2+(ys-y)**2<=r*r
    ok=sel
    if a is not None:
        px=a[ys,xs];ok=sel&~((px.min(axis=2)>=232)|(((px[...,0]+px[...,1]+px[...,2])>=690)))
    if ok.sum()<8: return 0.0
    return float(mk[ys[ok],xs[ok]].mean())
_cache={}
def center_flags(n):
    m,t=load(n);a=arr(n);b=bld_art(a);w=wood_art(a);out={}
    for k,h in t['hexes'].items():
        v=m['hexes'][k]
        if h['type']=='building': out[k]=frac(b,v['x'],v['y'],7,a)
        elif h['type']=='woods': out[k]=frac(w,v['x'],v['y'],9,a)
    return m,t,out
if __name__=='__main__':
    for n in range(14):
        m,t,o=center_flags(n)
        d={k:round(f,2) for k,f in o.items() if (f>=0.5)!=bool(t['hexes'][k].get('centerOnArtwork'))}
        amb=[k for k,f in o.items() if 0.25<f<0.75]
        print(n,len(o),'disagree',len(d),'ambiguous',len(amb),amb[:30])
    m,t,o=center_flags(11);print({k:round(o[k],2) for k in ('G22','O1','K8','N16')})
    m,t,o=center_flags(3);print({k:round(o[k],2) for k in ('B4','C4','D5','H4')})
