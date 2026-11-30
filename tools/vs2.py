import re,zipfile,sys,json
def dec(path):
    d=zipfile.ZipFile(path).read('savedGame');key=int(d[5:7],16);h=d[7:].decode()
    return bytes(int(h[i:i+2],16)^key for i in range(0,len(h),2)).decode('latin1')
def pieces(path):
    out=[]
    for c in dec(path).split('\x1b'):
        if not c.startswith('+/'):continue
        m=re.match(r'\+/(\d+)/',c)
        rest=c[m.end():]
        # separar tipo/estado: primer '/' sin escapar
        i=0
        while True:
            j=rest.find('/',i)
            if j<0:break
            if j>0 and rest[j-1]=='\\': i=j+1;continue
            break
        typ,state=rest[:j],rest[j+1:]
        pm=re.search(r'piece;;;([^;\\\t]*);([^;\\\t]*)',typ)
        parts=state.split('\t')
        bs=parts[-1] if parts else ''
        sm=re.match(r'([^;]*);(-?\d+);(-?\d+);',bs)
        out.append(dict(name=pm.group(2) if pm else None,img=pm.group(1) if pm else None,map=sm.group(1) if sm else None,x=int(sm.group(2)) if sm else None,y=int(sm.group(3)) if sm else None,nparts=len(parts)))
    return out
if __name__=='__main__':
    ps=pieces(sys.argv[1])
    import collections
    print(collections.Counter(p['map'] for p in ps))
    for p in ps:
        if p['map']=='Main Map':print(p['x'],p['y'],p['name'])
