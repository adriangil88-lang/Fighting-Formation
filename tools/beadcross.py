import sys,math,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image
from scipy import ndimage
from skimage.morphology import skeletonize
Image.MAX_IMAGE_PIXELS=None
def run(n,boxes):
    m,t=load(n);a=np.array(Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(int)
    R,G,B=a[...,0],a[...,1],a[...,2]
    mk=(abs(R-G)<=9)&(B>=G-6)&(R>=135)&(R<=210)&(B<=215)
    mk=ndimage.binary_opening(mk,iterations=1)
    box=np.zeros_like(mk)
    for (x0,y0,x1,y1) in boxes: box[y0:y1,x0:x1]=True
    mk&=box
    cl=ndimage.binary_closing(mk,structure=np.ones((3,3)),iterations=4)
    lab,nl=ndimage.label(cl,structure=np.ones((3,3)));sz=ndimage.sum(cl,lab,range(1,nl+1))
    keep=np.isin(lab,[i+1 for i,s in enumerate(sz) if s>1500])
    sk=ndimage.binary_dilation(skeletonize(keep),iterations=1)
    nb=neighbors(m);cent={k:(v['x'],v['y']) for k,v in m['hexes'].items()};seen=set();cr=[]
    for k in m['hexes']:
        for d,k2 in nb[k].items():
            e=edgekey(k,k2)
            if e in seen: continue
            seen.add(e);(x1,y1),(x2,y2)=cent[e.split('|')[0]],cent[e.split('|')[1]]
            if any(sk[int(y1+(y2-y1)*s/60),int(x1+(x2-x1)*s/60)] for s in range(61)): cr.append(e)
    ob={e for e,v in t['edges'].items() if v=='tankObstacle'}
    return cr,ob,keep
if __name__=='__main__':
    n=int(sys.argv[1]);b=[tuple(map(int,s.split(','))) for s in sys.argv[2:]]
    cr,ob,keep=run(n,b);print(len(cr),len(ob),len(set(cr)&ob));print('data-only',sorted(ob-set(cr)));print('cross-only',sorted(set(cr)-ob))
    open(f'/tmp/cr{n}.txt','w').write(','.join(cr))
