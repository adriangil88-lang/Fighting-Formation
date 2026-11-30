import sys
sys.path.insert(0,'/home/claude/ff29/tools')
from typedet import *
n=int(sys.argv[1]);m,t,o=feats(n);hx=t['hexes']
for k,f in sorted(o.items()):
    h=hx[k];ty=h['type'];fl=[]
    if ty in('open','field','rough') and f['bld']>=120: fl.append(f"bld{f['bld']}")
    if ty in('open','field') and f['wood']>=250: fl.append(f"wood{f['wood']}")
    if ty=='open' and f['field']>=400: fl.append(f"field{f['field']}")
    if ty=='woods' and f['wood']<800: fl.append(f"woods?{f['wood']}")
    if ty=='building' and f['bld']<100: fl.append(f"bld?{f['bld']}")
    if fl: print(k,ty,fl)
