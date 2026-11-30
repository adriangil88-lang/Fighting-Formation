import numpy as np,json,collections
from PIL import Image
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS=None
def dots(n):
    im=np.array(Image.open(f'ff/images/FF-29_Map-{n:02d}.jpg').convert('L')).astype(int)
    lab,k=ndi.label(im>=250);objs=ndi.find_objects(lab);out=[]
    for i,sl in enumerate(objs):
        h=sl[0].stop-sl[0].start;w=sl[1].stop-sl[1].start;a=(lab[sl]==i+1).sum()
        if 3<=a<=60 and h<=9 and w<=9: out.append(((sl[1].start+sl[1].stop-1)/2,(sl[0].start+sl[0].stop-1)/2))
    return im.shape,out
def rows(ds):
    # agrupar por y
    ds=sorted(ds,key=lambda p:p[1]);R=[];
    for p in ds:
        if R and abs(R[-1][-1][1]-p[1])<20: R[-1].append(p)
        else: R.append([p])
    return [sorted(r) for r in R]
if __name__=='__main__':
    for n in range(14):
        shape,ds=dots(n);R=rows(ds)
        print(n,shape,len(ds),'rows',len(R),[len(r) for r in R][:6],'y0',round(R[0][0][1],1),'x first',[round(r[0][0]) for r in R[:3]])
