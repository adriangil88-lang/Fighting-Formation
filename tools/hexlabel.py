import numpy as np,json,string
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
LAT=json.load(open('lat.json'))
FLAGS={}  # (hDescend, vDescend) por mapa, del buildFile
for n in [2,8,12,13]: FLAGS[n]=(False,True)
for n in [0,1,3,4,5,6,7,9,10,11]: FLAGS[n]=(True,False)
OY=838.5
def build(n):
    L=LAT[str(n)];W,H=L['W'],L['H'];dx=L['dx'];dy=L['dy']
    im=np.array(Image.open(f'ff/images/FF-29_Map-{n:02d}.jpg').convert('RGB')).astype(int)
    corners=[im[5,5],im[H//2,W-8],im[H//2,6],im[H-6,W//2]];
    def margin(x,y):
        x=int(round(x));y=int(round(y))
        if x<20 or y<20 or x>W-20 or y>H-20:return True
        pts=[(x+dxx,y+dyy) for dxx in (-45,0,45) for dyy in (-30,0,30)]
        m=0
        for px,py in pts:
            if 0<=px<W and 0<=py<H and min(np.abs(im[py,px]-c).sum() for c in corners)<18:m+=1
        return m>=3
    rows=[]
    k=1
    while True:
        y=L['y0']+dy*k
        if y>H-70:break
        x0=L['x0'] if k%2==0 else L['x1']
        xs=[x0+dx*c for c in range(-1,int(W/dx)+2)]
        xs=[x for x in xs if 60<x<W-60 and not margin(x,y)]
        rows.append((y,xs));k+=1
    return rows,corners
if __name__=='__main__':
    for n in range(14):
        rows,corner=build(n)
        print(n,corner,len(rows),[len(r[1]) for r in rows][:8])
