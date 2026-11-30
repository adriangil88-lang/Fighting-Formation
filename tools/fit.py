import numpy as np,json,lattice
res={}
for n in range(14):
    shape,ds=lattice.dots(n);H,W=shape
    ds=np.array(ds)
    best=None
    for dyy in [112.65,112.75,112.8]:
        ang=2*np.pi*ds[:,1]/dyy;c=np.cos(ang).mean();s=np.sin(ang).mean();R=np.hypot(c,s)
        if best is None or R>best[0]: best=(R,dyy,(np.arctan2(s,c)%(2*np.pi))/(2*np.pi)*dyy)
    R,dyy,y0=best
    k=np.round((ds[:,1]-y0)/dyy);ok=np.abs(ds[:,1]-(y0+k*dyy))<4
    d=ds[ok];kk=k[ok].astype(int)
    out={}
    for par in (0,1):
        xs=d[kk%2==par][:,0];bestx=None
        for dx in [129.7,129.9,130.1,130.2]:
            ang=2*np.pi*xs/dx;c=np.cos(ang).mean();s=np.sin(ang).mean();Rx=np.hypot(c,s)
            if bestx is None or Rx>bestx[0]:bestx=(Rx,dx,(np.arctan2(s,c)%(2*np.pi))/(2*np.pi)*dx)
        out[par]=bestx
    print(n,(W,H),'y0',round(y0,1),'dy',dyy,'Rrow',round(R,2),'x par0',round(out[0][2],1),round(out[0][0],2),'par1',round(out[1][2],1),round(out[1][0],2),'dx',out[0][1])
    res[n]=dict(W=W,H=H,y0=float(y0),dy=dyy,dx=out[0][1],x0=float(out[0][2]),x1=float(out[1][2]))
json.dump(res,open('lat.json','w'))
