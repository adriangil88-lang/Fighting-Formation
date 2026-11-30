AUTO_ROAD_MAPS=[0,1,2,3,4,5,6,7,8,9,10,11,12,13]
def run(setf,road,edge,art,data):
    # Mapa 1: los 16 'bocage' auto-detectados son tiras de arbolado (woods) partidas por la rejilla, no setos de arista
    for k in list(data[1]['edges']):
        a,b=k.split('|')
        ta,tb=data[1]['hexes'][a]['type'],data[1]['hexes'][b]['type']
        edge(1,a,b,None,'falso bocage: borde entre hexes de bosque/edificio con tiras de arbolado (arte de arbolado partido por la rejilla, no seto)' if 'woods' in (ta,tb) else 'falso bocage junto a tira de arbolado')
    # Mapa 2: la gran region verde (depresion, Terrain Chart: Depression = verde) estaba clasificada 'rough' nivel 0.
    import sys;sys.path.insert(0,'/home/claude/ff29/tools')
    from lvl2 import gr
    m,t,g=gr(2)
    for k,v in g.items():
        if v is not None and v>=9:
            h=data[2]['hexes'][k]
            if h['type']=='rough': setf(2,k,'type','open','region verde lisa sin textura de rough = depresion (nivel -1) de suelo abierto')
            setf(2,k,'level',-1,'color verde de depresion (Terrain Chart/Reglamento 24.5), g-r>=9 en el punto central')
    from terrlib import load as _load, neighbors as _nbf
    def depress_by_neighbors(n,why):
        m=_load(n)[0];nb=_nbf(m);hx=data[n]['hexes']
        for _ in range(2):
            for k,h in hx.items():
                if h['level']==0 and h['type'] in('building','rough','woods'):
                    c=sum(1 for v in nb[k].values() if hx[v]['level']==-1)
                    if c>=4: setf(n,k,'level',-1,why)
    depress_by_neighbors(2,'hex con arte (edificio/rough) cuyo suelo es depresion: >=4 de 6 vecinos en nivel -1 (el arte oculta el color del punto central)')
    # ---- Mapa 3: carreteras (verificado con mascara de color + zoom)
    road(3,'G8',['NE','SE','E'],'la carretera N-S cruza NE/SE (junto al vertice superior) y el ramal este sale por E; SW no existe (H8 sin carretera)')
    road(3,'H4',['SE','W'],'la carretera entra por W (desde H5) y sale por SE (a I4); NE y SW eran falsos (no hay carretera hacia G4 ni I5)')
    road(3,'J7',['NW','SW'],'la carretera discurre dentro de J7 (junto al seto J8|J7) sin cruzar el lado W')
    for _n in (3,4,5,6,8):
        depress_by_neighbors(_n,'hex con arte (edificio/rough/woods) en zona de depresion: >=4 de 6 vecinos en nivel -1')
    # ---- Mapa 4
    road(4,'C4',['SE','NE'],'sin carretera hacia B4: la via N-S bordea el lado este de C4; el tramo horizontal de B4 no entra en C4')
    road(4,'L10',['SW','NW'],'la via discurre dentro de L10 (junto al limite L10|L11) sin cruzar el lado W')
    road(4,'N11',['SW','NE','E'],'objetivo N11: el ramal este cruza el lado E hacia N10 (N10 ya tenia W)')
    # ---- Mapa 6
    road(6,'D9',['SE','NE'],'ramal falso hacia D8: la carretera N-S atraviesa D9 sin ramal este')
    road(6,'D8',[],'sin carretera (espolon falso desde D9)')
    road(6,'H9',['SE','NE'],'ramal falso hacia H8: la carretera N-S atraviesa H9 sin ramal este')
    road(6,'H8',[],'sin carretera (espolon falso desde H9)')
    # ---- Mapa 7 carreteras
    road(7,'B5',['SW','NW','NE'],'segunda carretera: de B5 sube al NE hacia A5 (A5 SW)')
    road(7,'A5',['SW','NE'],'la carretera NE entra por SW (desde B5) y sale por el borde superior del mapa (NE sin vecino)')
    road(7,'A4',[],'A4 marcado road sin lados: la carretera no entra en A4')
    road(7,'Q6',['SW'],'la pista llega por SW (desde R6) y termina en el edificio de Q6')
    # ---- todos los mapas: fullArtworkSides sobre un lado de borde de mapa (sin vecino) no tiene sentido
    for _n in range(14):
        _m=_load(_n)[0];_nb_all=_nbf(_m)
        for _k,_s in list(data[_n].get('fullArtworkSides',{}).items()):
            _new=[d for d in _s if d in _nb_all[_k]]
            if _new!=_s: art(_n,_k,_new,'lado de arte en el borde del mapa (sin hex vecino): no es cruzable de todos modos')
    road(7,'J4',['NW','E'],'la carretera E-O (hacia Guilleville) continua por J4 hacia J3 (cruza el lado E)')
    road(7,'J3',['W','E'],'carretera E-O atraviesa J3 (antes solo E)')

    # ---- Carreteras: reconstruccion por arista a partir de la mascara de color del arte de carretera (tools/autoroad.py)
    #  Una arista es de carretera si la mascara cruza el hexside (>=6 px continuos) o si AMBOS hexes la declaraban.
    #  Las declaradas por un solo hex y sin evidencia de color se eliminan (inconsistentes). Los ajustes manuales posteriores prevalecen.
    from autoroad import auto_sides
    from terrlib import OPP, edgekey
    for n in AUTO_ROAD_MAPS:
        m,t,auto,hc=auto_sides(n);nb=_nbf(m);hx=data[n]['hexes']
        edges=set()
        for k,v in hx.items():
            for sd in v.get('roadSides',[]):
                o=nb[k].get(sd)
                if o and OPP[sd] in hx[o].get('roadSides',[]): edges.add(edgekey(k,o))
        for k,l in auto.items():
            for sd in l: edges.add(edgekey(k,nb[k][sd]))
        for k,v in hx.items():
            new=[d for d,_,_ in [(sd,0,0) for sd in ['E','SE','SW','W','NW','NE']] if nb[k].get(d) and edgekey(k,nb[k][d]) in edges]
            # lados sin vecino (borde de mapa): conservar los declarados
            new+= [sd for sd in v.get('roadSides',[]) if not nb[k].get(sd)]
            order=['E','SE','SW','W','NW','NE']
            new=sorted(set(new),key=order.index)
            if new!=v.get('roadSides',[]): road(n,k,new,'carretera reconstruida por arista (mascara de color del arte + consenso de hexes vecinos)')
    for _n in range(14):
        for _k,_h in data[_n]['hexes'].items():
            if bool(_h['road'])!=bool(_h.get('roadSides')): setf(_n,_k,'road',bool(_h.get('roadSides')),'road coherente con roadSides')
