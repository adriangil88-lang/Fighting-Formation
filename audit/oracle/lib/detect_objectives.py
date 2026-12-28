#!/usr/bin/env python3
# Detección (una sola vez, ya volcada en lib/s1_tables.js) de los hexes objetivo (contorno rojo, 22.3) y de las franjas verdes "US Entry" (mapa 3)
# sobre las imágenes data/FF-29_Map-0N.jpg. Uso: python3 -I audit/oracle/lib/detect_objectives.py [n...]
import json, math, sys, os
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'data')
for n in [int(a) for a in sys.argv[1:]] or [0, 1, 2, 3]:
    im = Image.open(os.path.join(root, 'FF-29_Map-%02d.jpg' % n)).convert('RGB'); px = im.load(); W, H = im.size
    hx = json.load(open(os.path.join(root, 'maps', 'map%02d.json' % n)))['hexes']
    res = []
    for k, v in hx.items():
        c = 0
        for a in range(0, 360, 3):
            for r in (60, 63, 66, 69, 72):
                x = int(v['x'] + r * math.cos(math.radians(a))); y = int(v['y'] + r * math.sin(math.radians(a)))
                if 0 <= x < W and 0 <= y < H:
                    R, G, B = px[x, y]
                    if R > 150 and R - G > 30 and R - B > 30 and G < 190: c += 1
        res.append((c, k))
    res.sort(reverse=True); print('mapa', n, 'candidatos a objetivo (puntos de contorno rojo):', res[:9])
    if n == 3:  # franjas verdes (185,200,133)
        cnt = {}
        for k, v in hx.items():
            m = 0
            for x in range(int(v['x'] - 95), int(v['x'] + 95), 2):
                for y in range(int(v['y'] - 95), int(v['y'] + 95), 2):
                    if 0 <= x < W and 0 <= y < H and (x - v['x']) ** 2 + (y - v['y']) ** 2 <= 90 ** 2:
                        R, G, B = px[x, y]
                        if abs(R - 185) < 9 and abs(G - 200) < 9 and abs(B - 134) < 12: m += 1
            if m > 300: cnt[k] = m
        print('mapa 3 franja verde (umbral 300):', sorted(cnt.items(), key=lambda t: -t[1]))
