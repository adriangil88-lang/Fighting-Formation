import re,sys,zipfile,json
def load(path):
    z=zipfile.ZipFile(path);d=z.read('savedGame')
    key=int(d[5:7],16);h=d[7:].decode()
    b=bytes(int(h[i:i+2],16)^key for i in range(0,len(h),2)).decode('latin1')
    return b
def pieces(b):
    out=[]
    for c in b.split('\x1b'):
        if not c.startswith('+/'):continue
        m=re.search(r'\t([^\t]*?)\\*\t\\*(?:[^\t]*)$',c)
        # buscar patrón estado: <mapa>;x;y;id;...
        mm=re.search(r'(Main Map|[A-Za-z ]+);(-?\d+);(-?\d+);(\d+);(?:\d+;)?OldZone',c)
        if not mm: 
            mm=re.search(r'\t(Main Map|[A-Za-z ]+);(-?\d+);(-?\d+);(\d+);',c)
        nm=re.search(r'OldLocationName;([^;\\]*)',c)
        out.append((mm.group(1) if mm else None,int(mm.group(2)) if mm else None,int(mm.group(3)) if mm else None,nm.group(1) if nm else None,c))
    return out
if __name__=='__main__':
    b=load(sys.argv[1]);ps=pieces(b)
    import collections
    print(collections.Counter(p[0] for p in ps))
    for p in ps:
        if p[0]=='Main Map':print(p[1],p[2],p[3])
