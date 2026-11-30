#!/usr/bin/env python3
"""qa_apply.py: parte de data/terrain_orig/mapNN.json, aplica tools/qa_fixes.py (lista FIXES) y escribe data/terrain/mapNN.json
y el registro data/TERRAIN_QA_LOG.md (antes->despues). Idempotente."""
import json,sys,copy,collections
sys.path.insert(0,'/home/claude/ff29/tools')
import qa_fixes as Q
from terrlib import D
log=collections.defaultdict(list)
data={n:json.load(open(D+f'terrain_orig/map{n:02d}.json')) for n in range(14)}
def setf(n,hexes,field,val,why):
    t=data[n]
    for h in ([hexes] if isinstance(hexes,str) else hexes):
        hx=t['hexes'][h];old=copy.deepcopy(hx.get(field))
        if old==val: continue
        hx[field]=copy.deepcopy(val);log[n].append((h,field,old,val,why))
def road(n,h,sides,why):
    setf(n,h,'roadSides',sides,why);setf(n,h,'road',bool(sides),why)
def edge(n,a,b,typ,why):
    k='|'.join(sorted([a,b]));e=data[n]['edges'];old=e.get(k)
    if old==typ: return
    if typ is None: del e[k]
    else: e[k]=typ
    log[n].append((k,'edge',old,typ,why))
def art(n,h,sides,why):
    f=data[n].setdefault('fullArtworkSides',{});old=f.get(h)
    if old==sides: return
    if sides: f[h]=sides
    else: f.pop(h,None)
    log[n].append((h,'fullArtworkSides',old,sides,why))
Q.run(setf,road,edge,art,data)
for n,t in data.items(): json.dump(t,open(D+f'terrain/map{n:02d}.json','w'),indent=1)
with open(D+'TERRAIN_QA_LOG.md','w') as f:
    f.write('# Registro automatico de cambios de terreno (generado por tools/qa_apply.py)\n\n')
    for n in sorted(log):
        f.write(f'## Mapa {n}\n\n|hex|campo|antes|despues|motivo|\n|--|--|--|--|--|\n')
        for h,fl,o,v,w in log[n]: f.write(f'|{h}|{fl}|{json.dumps(o)}|{json.dumps(v)}|{w}|\n')
        f.write('\n')
print({n:len(v) for n,v in log.items()})
