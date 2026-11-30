#!/usr/bin/env python3
"""qa2_apply.py : aplica la 2a QA de terreno sobre data/terrain/mapNN.json (copia previa en data/terrain_qa1/ solo si no existe)
y escribe data/TERRAIN_QA2_LOG.md (cambio a cambio). Idempotente respecto a data/terrain_qa1 (siempre parte de esa copia)."""
import sys,json,os,shutil
sys.path.insert(0,'/home/claude/ff29/tools')
from terrlib import *
import qa2_fixes as F
from fullart import cover
T=D+'terrain/';B=D+'terrain_qa1/'
if not os.path.isdir(B):
    os.makedirs(B)
    for f in sorted(os.listdir(T)):
        if f.endswith('.json'): shutil.copy(T+f,B+f)
log=[]  # (mapa, objeto, campo, antes, despues, motivo)
summary={}
def L(n,obj,fld,a,b,why): log.append((n,obj,fld,a,b,why))
for n in range(14):
    t=json.load(open(B+f'map{n:02d}.json'));m=json.load(open(D+f'maps/map{n:02d}.json'));nb=neighbors(m);hx=t['hexes'];ed=t['edges']
    # (1) bocage con hueco
    for e in F.BOCAGE_GAPS.get(n,[]):
        assert ed.get(e)=='bocage',e
        del ed[e];L(n,e,'edge','bocage',None,'hueco (puerta) en el centro del hexside, sin carretera: no hay seto que cruzar')
    if n in F.BOCAGE_GAPS: t['bocageGaps']=sorted(F.BOCAGE_GAPS[n])
    # (3) cadena anticarro mapa 7
    if n==7:
        old={e for e,v in ed.items() if v=='tankObstacle'};new=set(F.TANK_OBSTACLE_7)
        for e in sorted(old-new): del ed[e];L(n,e,'edge','tankObstacle',None,'el segmento centro-centro no cruza ninguna zanja (desplazada)')
        for e in sorted(new-old):
            assert e not in ed,(e,ed.get(e))
            ed[e]='tankObstacle';L(n,e,'edge',None,'tankObstacle','el segmento centro-centro cruza la zanja (arte libre que atraviesa hexes)')
        t['edges']=dict(sorted(ed.items()))
    # (5) centerOnArtwork
    for k,h in hx.items():
        want=F.COA.get(n,{}).get(k)
        if h['type'] not in ('building','woods'):
            if h.get('centerOnArtwork'): L(n,k,'centerOnArtwork',True,False,'solo aplica a edificio/bosque (tipo %s)'%h['type']);h['centerOnArtwork']=False
            continue
        if want is not None and bool(h.get('centerOnArtwork'))!=want:
            L(n,k,'centerOnArtwork',bool(h.get('centerOnArtwork')),want,'punto central '+('sobre' if want else 'fuera de')+' el arte de '+('bosque' if h['type']=='woods' else 'edificio'));h['centerOnArtwork']=want
    # (5) fullArtworkSides
    _,_,cov=cover(n);newfa={}
    seen=set()
    for (k,d),f in cov.items():
        k2=nb[k][d];key=tuple(sorted((k,k2)))
        if key in seen: continue
        seen.add(key);d2=[dd for dd,v in nb[k2].items() if v==k][0];fm=max(f,cov.get((k2,d2),0))
        if fm>=F.FULLART_THRESHOLD and '|'.join(key) not in ed:
            newfa.setdefault(k,[]).append(d);newfa.setdefault(k2,[]).append(d2)
    cur=t.get('fullArtworkSides',{})
    order=[q[0] for q in DIRS]
    newfa={k:sorted(set(v),key=order.index) for k,v in sorted(newfa.items())}
    for k in sorted(set(cur)|set(newfa)):
        a=set(cur.get(k,[]));b=set(newfa.get(k,[]))
        for d in sorted(a-b,key=order.index): L(n,k,'fullArtworkSides','+'+d,None,'hexside no cubierto por entero (cobertura < %.2f) / lado con seto'%F.FULLART_THRESHOLD)
        for d in sorted(b-a,key=order.index): L(n,k,'fullArtworkSides',None,'+'+d,'hexside cubierto por entero por arte de bosque/edificio (cobertura >= %.2f)'%F.FULLART_THRESHOLD)
    t['fullArtworkSides']=newfa
    summary[n]=(len(newfa),sum(len(v) for v in newfa.values())//2)
    json.dump(t,open(T+f'map{n:02d}.json','w'),ensure_ascii=False,indent=1)
# (6) escenario 0
sp=D+'scenarios/s0.json';s=json.load(open(sp))
if s['victory'].get('objectives')!=F.S0_OBJECTIVES:
    if not os.path.exists(D+'scenarios/s0.qa1.json'): shutil.copy(sp,D+'scenarios/s0.qa1.json')
    L(0,'s0.json','victory.objectives',s['victory'].get('objectives'),F.S0_OBJECTIVES,'los 7 objetivos impresos en el mapa 0 (contorno rojo); el texto del PDF solo nombra A2 y R4')
    s['victory']['objectives']=F.S0_OBJECTIVES;json.dump(s,open(sp,'w'),ensure_ascii=False,indent=1)
with open(D+'TERRAIN_QA2_LOG.md','w') as f:
    f.write('# Registro de la 2a QA de terreno (generado por tools/qa2_apply.py)\n\n|mapa|objeto|campo|antes|despues|motivo|\n|--|--|--|--|--|--|\n')
    for r in log: f.write('|'+'|'.join(str(x) if x is not None else '-' for x in r)+'|\n')
print('cambios',len(log));print({n:summary[n] for n in summary})
