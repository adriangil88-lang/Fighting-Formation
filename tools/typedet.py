import sys,math,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image,ImageFilter
Image.MAX_IMAGE_PIXELS=None
def feats(n):
    m,t=load(n);a=np.array(Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(int)
    R,G,B=a[...,0],a[...,1],a[...,2]
    bld=(R-B>=55)&(R-G>=22)&(R>=110)&(R<=235)&(G>=70)      # tejados marrones
    wood=(G-R>=6)&(G-B>=14)&(R<=150)&(G<=170)             # arbolado verde oscuro
    # rough: textura gris-verde claro: G>=R-3, B<=G-10 , R in 150-200? dificil -> aproximar por oscuro grisaceo
    rough=(abs(R-G)<=14)&(G-B>=4)&(R>=120)&(R<=185)&(G<=185)
    field=(R>=215)&(G>=215)&(B<=150)&(abs(R-G)<=18)
    H,Wd=R.shape;out={}
    for k,v in m['hexes'].items():
        cx,cy=int(v['x']),int(v['y'])
        x0,x1,y0,y1=max(cx-70,0),min(cx+71,Wd),max(cy-70,0),min(cy+71,H)
        yy,xx=np.mgrid[y0:y1,x0:x1];dx=np.abs(xx-cx);dy=np.abs(yy-cy)
        ins=(dx<=61)&(dy*0.5+dx*0.866<=61)
        out[k]={'bld':int((bld[y0:y1,x0:x1]&ins).sum()),'wood':int((wood[y0:y1,x0:x1]&ins).sum()),'rough':int((rough[y0:y1,x0:x1]&ins).sum()),'field':int((field[y0:y1,x0:x1]&ins).sum()),'area':int(ins.sum())}
    return m,t,out
if __name__=='__main__':
    n=int(sys.argv[1]);m,t,o=feats(n);import collections
    g=collections.defaultdict(list)
    for k,f in o.items(): g[t['hexes'][k]['type']].append(f)
    for ty,l in g.items():
        print(ty,len(l),{key:(int(np.percentile([f[key] for f in l],10)),int(np.median([f[key] for f in l])),int(np.percentile([f[key] for f in l],90))) for key in ('bld','wood','rough','field')})
