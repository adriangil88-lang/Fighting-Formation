#!/usr/bin/env python3
# Detección sobre las IMÁGENES de los mapas 12 y 13 (nunca sobre data/*.json de reglas) de los datos geométricos del bloque S4 -> lib/s4_img.json
#  mapa 12: áreas de entrada alemanas A y B (contorno gris-azul (168,182,184) del borde: hexes de borde con algún hexside exterior contorneado),
#           carreteras mejoradas (grises, azul claro): hexsides cruzados por la carretera gris (muestreo del punto medio de cada hexside) -> 'strong' (certeza) y 'weak' (dudoso),
#           trazado de la carretera Aldenhoven-Jülich (camino B1 -> N22 por la red gris + O23, P24 en el borde Este) y clasificación Norte/Sur (norte = arriba de la imagen: la rosa de los vientos del mapa 12 apunta arriba);
#  mapa 13: hexes objetivo (contorno rojo): los 7 de mayor puntuación (el 8º queda lejos).
# Uso: python3 -I audit/oracle/lib/detect_s4.py   (escribe lib/s4_img.json)
import json, math, os, collections
from PIL import Image
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', '..', '..', 'data')
def img(n): return Image.open(os.path.join(D, 'FF-29_Map-%02d.jpg' % n)).convert('RGB')
def hexes(n): return json.load(open(os.path.join(D, 'maps', 'map%02d.json' % n)))['hexes']
out = {}
DIST = 130.0
def neighbours(pts):
    nb = {}
    for k, (x, y) in pts.items():
        for a in range(0, 360, 60):
            nx = x + DIST * math.cos(math.radians(a)); ny = y + DIST * math.sin(math.radians(a))
            for k2, (x2, y2) in pts.items():
                if k2 != k and abs(x2 - nx) < 20 and abs(y2 - ny) < 20: nb.setdefault(k, {})[a] = k2
    return nb
# ---------------- mapa 12
im = img(12); A = np.array(im).astype(int); H, W = A.shape[:2]; hx = hexes(12); pts = {k: (v['x'], v['y']) for k, v in hx.items()}
nb = neighbours(pts); px = im.load()
def isOutline(c): return abs(c[0] - 168) <= 12 and abs(c[1] - 182) <= 10 and abs(c[2] - 184) <= 12 and c[1] - c[0] >= 5
entry = {}
for k, (x, y) in pts.items():
    for a in range(0, 360, 60):
        if a in nb.get(k, {}): continue
        n = t = 0
        for da in (-12, -6, 0, 6, 12):
            for r in (62, 64, 66, 68, 70):
                sx = int(x + r * math.cos(math.radians(a + da))); sy = int(y + r * math.sin(math.radians(a + da)))
                if 0 <= sx < W and 0 <= sy < H:
                    t += 1; n += isOutline(px[sx, sy])
        if t and n / t >= 0.35: entry.setdefault(k, []).append(a)
out['outline12'] = {k: v for k, v in sorted(entry.items())}
# carretera gris (azul claro, R>=185)
def isroad(c):
    r, g, b = c
    return 185 <= r <= 235 and b >= r + 4 and b >= g - 3 and g >= r - 4 and (r + g + b) <= 700
def frac(x, y, rad=4):
    ys, xs = np.mgrid[int(y) - rad:int(y) + rad + 1, int(x) - rad:int(x) + rad + 1]; ok = t = 0
    for yy, xx in zip(ys.ravel(), xs.ravel()):
        if 0 <= xx < W and 0 <= yy < H: t += 1; ok += isroad(A[yy, xx])
    return ok / max(t, 1)
strong, weak = [], []
for k, m in nb.items():
    x, y = pts[k]
    for a, k2 in m.items():
        if k2 < k: continue
        mx = x + 65 * math.cos(math.radians(a)); my = y + 65 * math.sin(math.radians(a)); pa = math.radians(a + 90)
        fs = [frac(mx + t * math.cos(pa), my + t * math.sin(pa)) for t in (-30, -20, -10, 0, 10, 20, 30)]
        key = k + '|' + k2
        if sum(1 for f in fs[2:5] if f >= 0.5) >= 2: strong.append(key)
        elif max(fs) >= 0.25: weak.append(key)
# parche VISUAL (página rasterizada del mapa 12): la carretera gris pasa de N22 a O23 (la banda azul clara es continua) pero el vía férrea/rótulo «to Jülich» tapa el muestreo del punto medio de ese hexside
if 'N22|O23' not in strong: strong.append('N22|O23')
out['paved_strong12'] = sorted(strong); out['paved_weak12'] = sorted(weak)
g = collections.defaultdict(set)
for e in strong + weak:
    a, b = e.split('|'); g[a].add(b); g[b].add(a)
out['paved_hexes12'] = sorted(g)
def bfs(s, t):
    q = collections.deque([s]); p = {s: None}
    while q:
        a = q.popleft()
        if a == t: break
        for b in g[a]:
            if b not in p: p[b] = a; q.append(b)
    path = []; a = t
    while a: path.append(a); a = p.get(a)
    return path[::-1]
aj = bfs('B1', 'N22') + ['O23', 'O24', 'P24']   # tramo final no detectado (rótulo "to Jülich" sobre la carretera): se prolonga hasta el borde Este
out['ajPath12'] = aj
# Norte/Sur: norte = arriba. Para cada hex, y de la carretera (polilínea) en su misma x
poly = [pts[h] for h in aj]
def road_y(x):
    ys = []
    for (x1, y1), (x2, y2) in zip(poly, poly[1:]):
        if min(x1, x2) - 1e-6 <= x <= max(x1, x2) + 1e-6 and x1 != x2: ys.append(y1 + (y2 - y1) * (x - x1) / (x2 - x1))
    return ys
near = set(aj)
for h in list(aj) + list(g):
    near.add(h)
    for hh in nb.get(h, {}).values(): near.add(hh)
north, south, maybe = [], [], []
xs = [p[0] for p in poly]
for k, (x, y) in pts.items():
    if k in near: maybe.append(k); continue
    ys = road_y(x)
    if not ys:   # fuera del alcance en x de la carretera: por encima de la línea que une los extremos (SW->NE), prolongada
        (x1, y1), (x2, y2) = poly[0], poly[-1]; ys = [y1 + (y2 - y1) * (x - x1) / (x2 - x1)]
    if all(y < q - 40 for q in ys): north.append(k)
    elif all(y > q + 40 for q in ys): south.append(k)
    else: maybe.append(k)
out['north12'] = sorted(north); out['south12'] = sorted(south); out['maybe12'] = sorted(maybe)
# ---------------- mapa 13: objetivos (contorno rojo)
im = img(13); px = im.load(); W, H = im.size; hx = hexes(13); res = []
for k, v in hx.items():
    c = 0
    for a in range(0, 360, 3):
        for r in (60, 63, 66, 69, 72):
            x = int(v['x'] + r * math.cos(math.radians(a))); y = int(v['y'] + r * math.sin(math.radians(a)))
            if 0 <= x < W and 0 <= y < H:
                R_, G_, B_ = px[x, y]
                if R_ > 150 and R_ - G_ > 30 and R_ - B_ > 30 and G_ < 190: c += 1
    res.append((c, k))
res.sort(reverse=True); out['obj13'] = sorted(k for c, k in res[:7]); out['obj13_scores'] = res[:9]
json.dump(out, open(os.path.join(HERE, 's4_img.json'), 'w'), indent=0)
print({k: (len(v) if hasattr(v, '__len__') else v) for k, v in out.items()})
print('outline12', out['outline12']); print('obj13', out['obj13'], res[:9]); print('aj', aj)
