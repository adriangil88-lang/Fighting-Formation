import sys,json
sys.path.insert(0,'/home/claude/ff29/tools')
from bocdet import *
res={}
for n in range(14):
    m,t=load(n);nb=neighbors(m);seen=set();out={}
    for k in m['hexes']:
        for d,k2 in nb[k].items():
            e=edgekey(k,k2)
            if e in seen: continue
            seen.add(e);out[e]=score2(n,*e.split('|'))
    res[n]=out
    pos=[(s,e) for e,s in out.items() if t['edges'].get(e)=='bocage']
    neg=[(s,e) for e,s in out.items() if e not in t['edges']]
    print(n,'pos',len(pos),'mid<0.7:',sum(s[1]<0.7 for s,_ in pos),'mid<0.3:',sum(s[1]<0.3 for s,_ in pos),'| neg',len(neg),'full>0.15:',sum(s[0]>0.15 for s,_ in neg),'mid>0.5:',sum(s[1]>0.5 for s,_ in neg))
json.dump(res,open('/tmp/bocscores.json','w'))
