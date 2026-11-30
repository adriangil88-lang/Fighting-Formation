import sys,numpy as np
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from PIL import Image,ImageFilter
Image.MAX_IMAGE_PIXELS=None
def mask(n):
    im=Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB').filter(ImageFilter.MedianFilter(3))
    a=np.array(im).astype(int);R,G,B=a[...,0],a[...,1],a[...,2]
    dirt=(R-G>=3)&(R-G<=20)&(R-B>=46)&(R>=195)&(G>=180)
    if n==10 or True:
        asph=(B-R>=8)&(B-R<=30)&(G-R>=2)&(R>=185)&(B>=205)&(B-G>=2)
        return dirt|asph
    return dirt
if __name__=='__main__':
    n=int(sys.argv[1]);mk=mask(n)
    im=Image.open(D+f'FF-29_Map-{n:02d}.jpg').convert('RGB');a=np.array(im);a[mk]=(255,0,0)
    x0,y0,x1,y1=map(int,sys.argv[2:6]);Image.fromarray(a[y0:y1,x0:x1]).save(sys.argv[6])
