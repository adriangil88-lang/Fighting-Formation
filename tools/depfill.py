import sys,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS=None
def depression_hexes(n,close=6):
    m,t=load(n);a=np.array(Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(int)
    g=(a[...,1]-a[...,0]>=10)&(a.sum(2)>=560)
    g=ndimage.binary_closing(g,structure=np.ones((3,3)),iterations=close)
    g=ndimage.binary_fill_holes(g)
    g=ndimage.binary_opening(g,iterations=10)
    out={}
    for k,v in m['hexes'].items():
        x,y=int(v['x']),int(v['y']);out[k]=bool(g[y,x])
    return out
if __name__=='__main__':
    n=int(sys.argv[1]);m,t=load(n);o=depression_hexes(n)
    for k,v in sorted(o.items()):
        l=t['hexes'][k]['level']
        if v!=(l==-1): print(k,t['hexes'][k]['type'],'level',l,'fill',v)
