"""Mapa 7: separa del arte marrón el foso antitanque (arco liso F7-H3) de las trincheras de comunicación (3 trazos en zigzag)
y calcula: hexes commTrench, hexsides 'trench' (el arte cruza el hexside entre dos hexes de trinchera) y hexsides
tankObstacle del foso (el segmento centro-centro cruza el arte del foso). Uso: python3 tools/trench7.py [--apply]"""
import json, sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
im = np.array(Image.open('data/FF-29_Map-07.jpg').convert('RGB')).astype(np.int32)
R, G, B = im[..., 0], im[..., 1], im[..., 2]
m = (R > 95) & (R < 190) & (R - B > 55) & (R - G > 12) & (R - G < 60) & (G - B > 30)
m = ndi.binary_closing(ndi.binary_opening(m, iterations=1), iterations=3)
lab, k = ndi.label(m); sz = ndi.sum(m, lab, range(1, k + 1))
mp = json.load(open('data/maps/map07.json'))['hexes']; keys = list(mp); C = np.array([[mp[h]['x'], mp[h]['y']] for h in keys], float)
D = np.sqrt(((C[:, None] - C[None]) ** 2).sum(2)); step = np.sort(D[D > 0])[0]
adj = {(keys[i], keys[j]) for i in range(len(keys)) for j in range(len(keys)) if i < j and D[i, j] < step * 1.15}
comps = [i + 1 for i, a in enumerate(sz) if a >= 400]
info = []
for c in comps:
    ys, xs = np.nonzero(lab == c); P = np.stack([xs, ys], 1).astype(float)
    d = np.sqrt(((P[:, None] - C[None]) ** 2).sum(2)); o = np.argsort(d, 1)[:, :2]
    d1 = d[np.arange(len(P)), o[:, 0]]; d2 = d[np.arange(len(P)), o[:, 1]]
    cnt = {}
    for i in o[:, 0]: cnt[keys[i]] = cnt.get(keys[i], 0) + 1
    side = {}
    for a, b in o[(d2 - d1) < 6]:
        e = tuple(sorted((keys[a], keys[b]))); side[e] = side.get(e, 0) + 1
    info.append({'c': c, 'n': len(P), 'hex': cnt, 'side': side, 'has': lambda x, y, c=c: lab[int(round(y)), int(round(x))] == c})
info.sort(key=lambda r: -r['n'])
# el foso es el trazo que pasa por F7 y H3 (texto del escenario: "F7-H3 antitank ditch")
ditch = next(r for r in info if 'F7' in r['hex'] and 'H3' in r['hex']); tr = [r for r in info if r is not ditch]
T0 = json.load(open('data/terrain/map07.json'))['hexes']
ct = sorted({h for r in tr for h, n in r['hex'].items() if n >= 400 and T0[h]['type'] != 'building'})  # M9: granero marrón, no trinchera
te = sorted('|'.join(e) for r in tr for e, n in r['side'].items() if n >= 40 and e[0] in ct and e[1] in ct)
ob = []
for a, b in sorted(adj):
    pa, pb = C[keys.index(a)], C[keys.index(b)]
    if any(ditch['has'](*(pa + (pb - pa) * t)) for t in np.linspace(0, 1, 200)): ob.append(a + '|' + b)
print('foso', ditch['hex']); print('tankObstacle', len(ob), ob)
for r in tr: print('trinchera', r['n'], r['hex'], {'|'.join(e): n for e, n in r['side'].items()})
print('commTrench', ct); print('trench', te)
if '--apply' in sys.argv:
    p = 'data/terrain/map07.json'; t = json.load(open(p))
    t['edges'] = {k: v for k, v in t['edges'].items() if v not in ('tankObstacle', 'trench')}
    for e in ob + te:
        a, b = e.split('|'); k = e if e in t['edges'] or (b + '|' + a) not in t['edges'] else b + '|' + a
        t['edges'][k] = 'tankObstacle' if e in ob else 'trench'
    for h in ct: t['hexes'][h]['type'] = 'commTrench'
    t['notes'] = 'Map 7: el foso antitanque (arco liso F7-H3, rotulado "antitank ditch") son hexsides tankObstacle donde el segmento centro-centro cruza su arte; los tres trazos en zigzag son Communication Trench (42.3): hexes commTrench + hexsides trench donde el arte cruza el hexside (tools/trench7.py). ' + t.get('notes', '')
    json.dump(t, open(p, 'w'), indent=1, ensure_ascii=False); print('aplicado')
