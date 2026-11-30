"""snapchain.py MAP COMP_BBOX...: ajusta una linea de arte (mascara marron) a la cadena de hexsides (Dijkstra sobre vertices)"""
import sys,math,heapq,numpy as np,json
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
from obsdet import mask
from scipy import ndimage
from skimage.morphology import skeletonize
R=75.2
def graph(m):
    V={};E={}
    def vk(x,y): return (round(x/4),round(y/4))
    for k,v in m['hexes'].items():
        cs=[(v['x']+R*math.cos(math.radians(60*i-30)),v['y']+R*math.sin(math.radians(60*i-30))) for i in range(6)]
        for i in range(6):
            a,b=cs[i],cs[(i+1)%6];ka,kb=vk(*a),vk(*b)
            V.setdefault(ka,a);V.setdefault(kb,b)
            E.setdefault((min(ka,kb),max(ka,kb)),set()).add(k)
    return V,E
def run(n,comp_slices):
    m,t=load(n);a,mk=mask(n);V,E=graph(m)
    out=[]
    for (x0,x1,y0,y1) in comp_slices:
        sub=np.zeros_like(mk);sub[y0:y1,x0:x1]=mk[y0:y1,x0:x1]
        lab,nl=ndimage.label(sub,structure=np.ones((3,3)));sz=ndimage.sum(sub,lab,range(1,nl+1));big=lab==(1+int(np.argmax(sz)))
        dist=ndimage.distance_transform_edt(~big)
        sk=skeletonize(big);ys,xs=np.nonzero(sk)
        # extremos del esqueleto: pixeles con 1 vecino
        nbc=ndimage.convolve(sk.astype(int),np.ones((3,3)),mode='constant')-1
        ends=[(x,y) for x,y in zip(xs,ys) if nbc[y,x]==1]
        # eje principal: extremos mas separados
        best=None
        for i in range(len(ends)):
            for j in range(i+1,len(ends)):
                d=math.hypot(ends[i][0]-ends[j][0],ends[i][1]-ends[j][1])
                if best is None or d>best[0]: best=(d,ends[i],ends[j])
        # coste de aristas
        def cost(ka,kb):
            (x1_,y1_),(x2_,y2_)=V[ka],V[kb];ds=[dist[int(y1_+(y2_-y1_)*s/8),int(x1_+(x2_-x1_)*s/8)] for s in range(9) if 0<=int(y1_+(y2_-y1_)*s/8)<dist.shape[0] and 0<=int(x1_+(x2_-x1_)*s/8)<dist.shape[1]]
            return sum(min(d,30) for d in ds)/9+1.0
        adj={}
        for (ka,kb) in E:
            c=cost(ka,kb);adj.setdefault(ka,[]).append((kb,c));adj.setdefault(kb,[]).append((ka,c))
        def near(p): return min(V,key=lambda k:(V[k][0]-p[0])**2+(V[k][1]-p[1])**2)
        s,e=near(best[1]),near(best[2])
        dd={s:0};prev={};pq=[(0,s)]
        while pq:
            d,u=heapq.heappop(pq)
            if d>dd.get(u,1e9): continue
            if u==e: break
            for v,c in adj.get(u,[]):
                nd=d+c
                if nd<dd.get(v,1e9): dd[v]=nd;prev[v]=u;heapq.heappush(pq,(nd,v))
        path=[e]
        while path[-1]!=s: path.append(prev[path[-1]])
        edges=[]
        for u,v in zip(path,path[1:]):
            hs=sorted(E[(min(u,v),max(u,v))])
            edges.append(('|'.join(hs) if len(hs)==2 else None,hs,cost(u,v)))
        out.append((best[1:],edges))
    return out
if __name__=='__main__':
    n=int(sys.argv[1]);sl=[tuple(map(int,s.split(','))) for s in sys.argv[2:]]
    for ends,ed in run(n,sl):
        print('ends',ends,'len',len(ed));print([ (e if e else str(h),round(c,1)) for e,h,c in ed])
