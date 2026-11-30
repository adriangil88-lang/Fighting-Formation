import sys,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
def gr(n):
    m,t=load(n);im=np.array(Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(float);o={}
    for k,v in m['hexes'].items():
        cx,cy=int(v['x']),int(v['y'])
        p=im[cy-14:cy+15,cx-14:cx+15].reshape(-1,3)
        # excluir oscuros/saturados (arte): quedarse con pixeles claros
        p=p[(p.sum(1)>560)]
        o[k]=float(np.median(p[:,1]-p[:,0])) if len(p)>100 else None
    return m,t,o
if __name__=='__main__':
    n=int(sys.argv[1]);m,t,o=gr(n)
    for k,g in sorted(o.items()):
        h=t['hexes'][k];l=h['level']
        if g is None: continue
        if (l==-1 and g<5) or (l==0 and g>=5): print(k,h['type'],l,round(g,1))
