import sys,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
def frac(n):
    m,t=load(n);im=np.array(Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(int);o={}
    for k,v in m['hexes'].items():
        cx,cy=int(v['x']),int(v['y']);p=im[cy-45:cy+46,cx-45:cx+46].reshape(-1,3)
        yy,xx=np.mgrid[-45:46,-45:46];ins=((xx**2+yy**2)<=45**2).reshape(-1)
        p=p[ins];p=p[p.sum(1)>=600]
        if len(p)<150: o[k]=(None,len(p));continue
        d=p[:,1]-p[:,0];o[k]=(float(((d>=8).sum())/len(p)),len(p))
    return m,t,o
if __name__=='__main__':
    n=int(sys.argv[1]);m,t,o=frac(n)
    for k,(f,c) in sorted(o.items()):
        h=t['hexes'][k]
        if h['type'] in('open','field'):continue
        print(k,h['type'],h['level'],None if f is None else round(f,2),c)
