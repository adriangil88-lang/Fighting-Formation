#!/usr/bin/env python3
# Detección sobre las IMÁGENES de los mapas (nunca sobre data/*.json de reglas) de los datos geométricos del bloque S3 -> lib/s3_img.json
#  mapa 8: campo de minas anti-vehículo (polígono de la línea roja discontinua rellenado), 10 hexes del Fuerte (muro gris del dibujo), portal este (contorno naranja);
#  mapa 8: hexsides de la frontera este del campo de minas (=> obstáculos anticarro, contraste con data/terrain);
#  mapa 9: hexsides con disco "B" (Bridgehead) de los 37 hexsides de arroyo (densidad de gris en un círculo de radio 14);
#  mapa 11: franjas verdes de entrada del borde (cada una con su rótulo por orden de izquierda a derecha), área circunscrita por la Trinchera de Comunicación, objetivos (contorno naranja).
# Uso: python3 -I audit/oracle/lib/detect_s3.py   (escribe lib/s3_img.json)
import json, math, os
from PIL import Image
import numpy as np
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', '..', '..', 'data')
def img(n): return np.array(Image.open(os.path.join(D, 'FF-29_Map-%02d.jpg' % n)).convert('RGB')).astype(int)
def hexes(n): return json.load(open(os.path.join(D, 'maps', 'map%02d.json' % n)))['hexes']
out = {}
# ---------------- mapa 8
im = img(8); R, G, B = im[..., 0], im[..., 1], im[..., 2]; hx = hexes(8)
red = (R > 170) & (G < 115) & (B < 115) & (R - G > 70); red[:, 1700:] = False; red[:, :380] = False
f = ndi.binary_fill_holes(ndi.binary_dilation(red, iterations=18))
out['minefield8'] = sorted(k for k, v in hx.items() if f[int(v['y']), int(v['x'])])
sub = im[600:1300, 1800:2600]; r, g, b = sub[..., 0], sub[..., 1], sub[..., 2]
gray = ndi.binary_opening((abs(r - g) < 14) & (abs(g - b) < 20) & (r > 120) & (r < 215), iterations=2)
lab, n = ndi.label(gray); sizes = ndi.sum(gray, lab, range(1, n + 1)); wall = lab == (np.argmax(sizes) + 1)
fill = ndi.binary_fill_holes(ndi.binary_closing(wall, iterations=6))
out['fort8'] = sorted(k for k, v in hx.items() if 0 <= int(v['x']) - 1800 < 800 and 0 <= int(v['y']) - 600 < 700 and fill[int(v['y']) - 600, int(v['x']) - 1800])
best = []
for k, v in hx.items():
    c = 0
    for a in range(0, 360, 3):
        for rr in (60, 63, 66, 69, 72):
            x = int(v['x'] + rr * math.cos(math.radians(a))); y = int(v['y'] + rr * math.sin(math.radians(a)))
            if 0 <= x < im.shape[1] and 0 <= y < im.shape[0]:
                R_, G_, B_ = im[y, x]
                if R_ > 150 and R_ - G_ > 30 and R_ - B_ > 30 and G_ < 190: c += 1
    best.append((c, k))
best.sort(reverse=True); out['eastPortal8'] = best[0][1]; out['eastPortal8_score'] = [best[0][0], best[1][0]]
# ---------------- mapa 9: discos B
im = img(9); R, G, B = im[..., 0], im[..., 1], im[..., 2]; hx = hexes(9)
gray = (R > 55) & (R < 150) & (abs(R - G) < 20) & (abs(G - B) < 24)
E = json.load(open(os.path.join(D, 'terrain', 'map09.json')))['edges']   # SÓLO para saber qué hexsides son arroyo (entrada de terreno)
sc = []
for e, t in E.items():
    a, b_ = e.split('|'); mx, my = (hx[a]['x'] + hx[b_]['x']) / 2, (hx[a]['y'] + hx[b_]['y']) / 2; bst = 0
    for dx in range(-22, 23, 4):
        for dy in range(-22, 23, 4):
            cx, cy = int(mx + dx), int(my + dy); yy, xx = np.ogrid[cy - 14:cy + 15, cx - 14:cx + 15]; m = ((xx - cx) ** 2 + (yy - cy) ** 2) <= 196
            bst = max(bst, gray[cy - 14:cy + 15, cx - 14:cx + 15][m].mean())
    sc.append((round(float(bst), 2), e))
sc.sort(reverse=True); out['b9_scores'] = sc[:10]; out['b9'] = sorted(e for s, e in sc if s > 0.2)
# ---------------- mapa 11
im = img(11); R, G, B = im[..., 0], im[..., 1], im[..., 2]; hx = hexes(11)
br = (R > 95) & (R < 200) & (G > 70) & (G < 165) & (B < 110) & (R - B > 60) & (R - G > 12) & (R - G < 45); br[:, 2800:] = False; br[:300, :] = False
lab, n = ndi.label(ndi.binary_dilation(br, iterations=4)); sizes = ndi.sum(br, lab, range(1, n + 1)); order = sorted(range(n), key=lambda i: -sizes[i])
line = br & np.isin(lab, [i + 1 for i in order[:8]]); fl = ndi.binary_fill_holes(ndi.binary_dilation(line, iterations=70))
out['trench11'] = sorted(k for k, v in hx.items() if fl[int(v['y']), int(v['x'])])
# franjas verdes del borde superior (Oeste): hexes cuyo hexside exterior superior está pintado de verde (185,200,133)
def isG(c): return abs(c[0] - 185) < 10 and abs(c[1] - 200) < 10 and abs(c[2] - 133) < 14
bands = []; d = 130.0
for k, v in hx.items():
    c = 0
    for a in (240, 300):
        for rr in (62, 66, 70, 74, 78):
            x = int(v['x'] + rr * math.cos(math.radians(a))); y = int(v['y'] + rr * math.sin(math.radians(a)))
            if 0 <= x < im.shape[1] and 0 <= y < im.shape[0] and isG(im[y, x]): c += 1
    if c >= 6: bands.append(k)
bands.sort(key=lambda k: hx[k]['x']); groups = []
for k in bands:
    if groups and hx[k]['x'] - hx[groups[-1][-1]]['x'] < 200: groups[-1].append(k)
    else: groups.append([k])
out['entry11_bands_left_to_right'] = groups
best = []
for k, v in hx.items():
    c = 0
    for a in range(0, 360, 3):
        for rr in (60, 63, 66, 69, 72):
            x = int(v['x'] + rr * math.cos(math.radians(a))); y = int(v['y'] + rr * math.sin(math.radians(a)))
            if 0 <= x < im.shape[1] and 0 <= y < im.shape[0]:
                R_, G_, B_ = im[y, x]
                if R_ > 150 and R_ - G_ > 30 and R_ - B_ > 30 and G_ < 190: c += 1
    best.append((c, k))
best.sort(reverse=True); out['obj11'] = sorted(k for c, k in best[:6]); out['obj11_scores'] = best[:8]
json.dump(out, open(os.path.join(HERE, 's3_img.json'), 'w'), indent=1)
print({k: (v if not isinstance(v, list) or len(v) < 12 else str(len(v)) + ' items') for k, v in out.items()})
