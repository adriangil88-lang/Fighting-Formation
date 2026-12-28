import json, math, sys
from PIL import Image
n=int(sys.argv[1]); col=sys.argv[2] if len(sys.argv)>2 else 'G'
im=Image.open('/home/claude/fighting-formation/data/FF-29_Map-%02d.jpg'%n).convert('RGB'); px=im.load(); W,H=im.size
hx=json.load(open('/home/claude/fighting-formation/data/maps/map%02d.json'%n))['hexes']
pts={k:(v['x'],v['y']) for k,v in hx.items()}; d=130.0
def isG(c): return abs(c[0]-185)<10 and abs(c[1]-200)<10 and abs(c[2]-133)<14
def isGray(c): return abs(c[0]-int(sys.argv[3]))<8 and abs(c[1]-int(sys.argv[4]))<8 and abs(c[2]-int(sys.argv[5]))<8 if len(sys.argv)>5 else False
f=isG if col=='G' else isGray
res={}
for k,(x,y) in pts.items():
    for a in range(0,360,60):
        nx=x+d*math.cos(math.radians(a)); ny=y+d*math.sin(math.radians(a))
        if any(math.hypot(nx-px_,ny-py_)<d*0.3 for px_,py_ in pts.values()): continue
        c=0
        for r in (62,66,70,74,78):
            sx=int(x+r*math.cos(math.radians(a))); sy=int(y+r*math.sin(math.radians(a)))
            if 0<=sx<W and 0<=sy<H and f(px[sx,sy]): c+=1
        if c>=3: res.setdefault(k,[]).append(a)
print(n,col,sorted(res.items()))
