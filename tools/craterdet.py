import sys,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS=None
n=int(sys.argv[1]) if len(sys.argv)>1 else 8
m,t=load(n);a=np.array(Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(int)
R,G,B=a[...,0],a[...,1],a[...,2]
mk=(a.sum(2)<=470)&(abs(R-G)<=14)&(R-B>=18)&(R-B<=50)&(R>=75)
mk=ndimage.binary_opening(mk,iterations=1)
lab,nl=ndimage.label(mk,structure=np.ones((3,3)))
sizes=ndimage.sum(mk,lab,range(1,nl+1))
H,Wd=mk.shape;res={}
for k,v in m['hexes'].items():
    cx,cy=int(v['x']),int(v['y']);sub=mk[max(cy-70,0):cy+71,max(cx-70,0):cx+71]
    ys,xs=np.nonzero(sub);xs=xs+max(cx-70,0)-cx;ys=ys+max(cy-70,0)-cy
    ins=(np.abs(xs)<=63)&(np.abs(ys)*0.5+np.abs(xs)*0.866<=63)
    res[k]=int(ins.sum())
for k,c in sorted(res.items()):
    h=t['hexes'][k]
    if (c>=25)!=bool(h['craters']): print(k,h['type'],'craters',h['craters'],'px',c)
print('declared',sum(1 for h in t['hexes'].values() if h['craters']),'detected>=25',sum(1 for c in res.values() if c>=25))
