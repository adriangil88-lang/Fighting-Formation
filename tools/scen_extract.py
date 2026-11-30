import json,collections,vs2,validate,hexlabel as H,re
def hexof(lab,x,y):
    best=None
    for l,(hx,hy) in lab.items():
        d=(hx-x)**2+(hy+H.OY-y)**2
        if best is None or d<best[0]:best=(d,l)
    return best[1] if best and best[0]<60**2 else None
def extract(n):
    lab=validate.labels(n);out=[]
    for p in vs2.pieces(f'ff/Scenario {n}.vsav'):
        if p['map']!='Main Map' or p['name'] in (None,'None'):continue
        out.append(dict(name=p['name'],x=p['x'],y=p['y'],hex=hexof(lab,p['x'],p['y'])))
    return out
if __name__=='__main__':
    import sys
    n=int(sys.argv[1]);ps=extract(n)
    g=collections.defaultdict(list)
    for p in ps:
        g[p['hex'] or 'TRACK'].append(p['name'])
    for h,v in sorted(g.items()):print(h,v)
