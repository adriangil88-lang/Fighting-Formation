import json,math
D='/home/claude/ff29/data/'
DIRS=[('E',1,0),('SE',0,1),('SW',-1,1),('W',-1,0),('NW',0,-1),('NE',1,-1)]
OPP={'E':'W','W':'E','SE':'NW','NW':'SE','SW':'NE','NE':'SW'}
W=130.2;DY=112.8
def load(n):
    m=json.load(open(D+f'maps/map{n:02d}.json'));t=json.load(open(D+f'terrain/map{n:02d}.json'))
    return m,t
def neighbors(m):
    """label->{dir:label} por posicion de pixel"""
    h=m['hexes'];out={k:{} for k in h}
    items=list(h.items())
    # grid index by rounded coords
    for k,v in items:
        for name,dq,dr in DIRS:
            ex=v['x']+W*(dq+dr/2);ey=v['y']+DY*dr
            best=None
            for k2,v2 in items:
                if abs(v2['x']-ex)<20 and abs(v2['y']-ey)<20: best=k2;break
            if best: out[k][name]=best
    return out
def edgekey(a,b): return '|'.join(sorted([a,b]))
def check_roads(m,t):
    """devuelve lista de avisos de consistencia de carreteras y aristas"""
    nb=neighbors(m);hx=t['hexes'];w=[]
    for k,v in hx.items():
        rs=v.get('roadSides',[])
        if bool(v['road'])!=bool(rs): w.append((k,'road/roadSides incoherentes',v['road'],rs))
        if len(set(rs))!=len(rs): w.append((k,'roadSides duplicados',rs))
        if v['road'] and len(rs)==1 and len(nb[k])==6: w.append((k,'carretera con un solo lado (callejon/fin)',rs))
        for s in rs:
            n=nb[k].get(s)
            if n is None: continue  # borde de mapa
            vn=hx.get(n)
            if not vn or not vn['road'] or OPP[s] not in vn.get('roadSides',[]):
                w.append((k,f'lado {s} -> {n} sin lado opuesto {OPP[s]}',vn and vn.get('roadSides')))
    for e in t['edges']:
        a,b=e.split('|')
        if a not in hx or b not in hx or b not in nb[a].values(): w.append((e,'arista entre no vecinos'))
        if e!=edgekey(a,b): w.append((e,'clave no ordenada'))
    for k,s in t.get('fullArtworkSides',{}).items():
        for d in s:
            if d not in nb[k]: w.append((k,'fullArtworkSide '+d+' en borde'))
    return w
if __name__=='__main__':
    import sys
    tot=0
    for n in (map(int,sys.argv[1:]) if len(sys.argv)>1 else range(14)):
        m,t=load(n);missing=set(m['hexes'])-set(t['hexes']);extra=set(t['hexes'])-set(m['hexes'])
        w=check_roads(m,t);tot+=len(w)
        print(f'map{n:02d}: {len(w)} avisos; faltan {sorted(missing)} sobran {sorted(extra)}')
        for x in w[:int(10**6)]: print('   ',x)
    print('total',tot)
