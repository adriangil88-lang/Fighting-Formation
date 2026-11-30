import json,hexlabel as H
pairs=json.load(open('pairs.json'))
def labels(n):
    rows,_=H.build(n);hd,vd=H.FLAGS[n];out={}
    R=len(rows)
    for k,(y,xs) in enumerate(rows):
        L=k if hd else R-1-k
        letter=chr(65+L)
        order=sorted(xs,reverse=not vd)  # vd False: n=1 en el mas a la derecha
        for i,x in enumerate(order): out[f'{letter}{i+1}']=(x,y)
    return out
if __name__=='__main__':
    for b,ps in sorted(pairs.items()):
        n=int(b.split()[1]);lab=labels(n)
        for (lbl,x,y) in ps:
            p=lab.get(lbl)
            print(n,lbl,(x,y),'pred',None if not p else (round(p[0]),round(p[1]+H.OY)),'d',None if not p else (round(x-p[0]),round(y-p[1]-H.OY)))
