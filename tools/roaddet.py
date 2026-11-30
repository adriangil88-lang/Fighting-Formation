import sys,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
def sidefeat(n,m=None,t=None):
    m=m or load(n)[0]
    im=np.array(Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(float)
    out={}
    for k,v in m['hexes'].items():
        for name,dq,dr in DIRS:
            mx=v['x']+W*(dq+dr/2)/2;my=v['y']+DY*dr/2
            x,y=int(mx),int(my)
            if x<12 or y<12 or y>im.shape[0]-12 or x>im.shape[1]-12: continue
            p=im[y-8:y+9,x-8:x+9].reshape(-1,3)
            out[(k,name)]=p
    return out
if __name__=='__main__':
    n=int(sys.argv[1]);m,t=load(n);f=sidefeat(n)
    pos=[];neg=[]
    for (k,s),p in f.items():
        c=np.median(p,axis=0);rb=c[0]-c[2]
        (pos if s in t['hexes'][k].get('roadSides',[]) else neg).append(rb)
    print(n,len(pos),np.percentile(pos,[5,25,50,75,95]).round(),len(neg),np.percentile(neg,[5,25,50,75,95,99]).round())
