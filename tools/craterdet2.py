import sys,numpy as np,json
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS=None
def run(n,minsz=60):
    m,t=load(n);a=np.array(Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(int)
    R,G,B=a[...,0],a[...,1],a[...,2]
    mk=(a.sum(2)<=480)&(abs(R-G)<=16)&(R-B>=14)&(R-B<=60)&(R>=70)
    mk=ndimage.binary_opening(mk,iterations=1);mk=ndimage.binary_closing(mk,iterations=2)
    lab,nl=ndimage.label(mk,structure=np.ones((3,3)))
    objs=ndimage.find_objects(lab);sizes=ndimage.sum(mk,lab,range(1,nl+1))
    keys=list(m['hexes']);X=np.array([m['hexes'][k]['x'] for k in keys]);Y=np.array([m['hexes'][k]['y'] for k in keys])
    out=[]
    for i,(sl,sz) in enumerate(zip(objs,sizes)):
        if sz<minsz: continue
        h=sl[0].stop-sl[0].start;w=sl[1].stop-sl[1].start
        if max(h,w)>110 or max(h,w)/max(1,min(h,w))>3.2: continue   # carreteras/vias/edificios alargados
        ys,xs=np.nonzero(lab[sl]==i+1);ys=ys+sl[0].start;xs=xs+sl[1].start
        # pixeles por hex (vecino mas cercano)
        d=(xs[:,None]-X[None,:])**2+(ys[:,None]-Y[None,:])**2;idx=d.argmin(1)
        cnt={}
        for j in idx: cnt[keys[j]]=cnt.get(keys[j],0)+1
        out.append((int(xs.mean()),int(ys.mean()),int(sz),cnt))
    return m,t,out
if __name__=='__main__':
    n=int(sys.argv[1]);m,t,o=run(n)
    byhex={}
    for x,y,sz,c in o:
        for k,v in c.items(): byhex[k]=byhex.get(k,0)+v
    flagged={k for k,h in t['hexes'].items() if h['craters']}
    det={k for k,v in byhex.items() if v>=40}
    print('map',n,'blobs',len(o),'flagged',len(flagged),'detected',len(det))
    print('flagged no det',sorted(flagged-det,key=lambda k:byhex.get(k,0)),[byhex.get(k,0) for k in sorted(flagged-det)])
    print('det not flagged',sorted([(k,byhex[k],t['hexes'][k]['type']) for k in det-flagged]))
