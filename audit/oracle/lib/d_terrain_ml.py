#!/usr/bin/env python3
# Bloque D (parte T): contraste INDEPENDIENTE de data/terrain/mapNN.json con el arte de los mapas (data/FF-29_Map-NN.jpg). Código propio del oráculo (no usa tools/ ni engine/).
#  (1) Clasificador de color por hex (ExtraTrees sobre estadísticas de color del disco de 58 px alrededor del centro de data/maps/mapNN.json), validación cruzada
#      estratificada por mapa (5 pliegues): cada hex se predice SIN haber visto su propia etiqueta. Se marcan las discrepancias tipo/nivel.
#  (2) Detector de bosque por píxel (verdes oscuros, hex erosionado a apotema 58): marca hexes open/field con >= 600 px de bosque (la regla del tipo es "cualquier parte del hex").
# Salida: JSON {agreement:{type,level}, flagged:[[map,hex,json,pred,prob]], woods:[[map,hex,json,px]]}; uso: python3 d_terrain_ml.py [--out f.json]
import json, math, sys, collections
import numpy as np
from PIL import Image
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.model_selection import StratifiedKFold
import os
ROOT = '/home/claude/fighting-formation/data/'
TDIR = os.environ.get('D_TERRAIN_DIR', ROOT + 'terrain/')   # los mutantes apuntan a su copia de data/terrain
R = 58
def feats(px):
    px = px.astype(np.float32); mx = px.max(1); mn = px.min(1); sat = (mx - mn) / np.maximum(mx, 1); r, g, b = px[:, 0], px[:, 1], px[:, 2]
    f = list(px.mean(0)) + list(px.std(0))
    for c in range(3): f += list(np.percentile(px[:, c], [5, 25, 50, 75, 95]))
    f += [np.mean(g - r > 6), np.mean(g - r > 14), np.mean(g - r > 22), np.mean((g - b) > 40), np.mean(mx < 150), np.mean(mx < 120), np.mean(sat < 0.07), np.mean((sat < 0.07) & (mx < 200)), np.mean(r - b > 45), np.mean(r - g > 25)]
    f += [np.mean(mx < 100), np.mean((r - g > 10) & (mx < 190)), np.std(mx)]
    return f
def main():
    X = []; meta = []; woods = {}
    for n in range(14):
        m = json.load(open(ROOT + 'maps/map%02d.json' % n)); T = json.load(open(TDIR + 'map%02d.json' % n))['hexes']
        im = np.array(Image.open(ROOT + m['image']).convert('RGB')); H, W, _ = im.shape; I = im.astype(np.int16)
        r, g, b = I[..., 0], I[..., 1], I[..., 2]; mx = I.max(2)
        wmask = ((g - r) >= 7) & (mx <= 186) & ((g - b) >= 18)
        for l, h in m['hexes'].items():
            x, y = h['x'], h['y']; x0, x1, y0, y1 = int(x - R), int(x + R) + 1, int(y - R), int(y + R) + 1
            Y, Xg = np.mgrid[max(y0, 0):min(y1, H), max(x0, 0):min(x1, W)]
            mask = ((Xg - x) ** 2 + (Y - y) ** 2) <= R * R
            sub = im[max(y0, 0):min(y1, H), max(x0, 0):min(x1, W)]
            X.append(feats(sub[mask])); meta.append((n, l, T[l]['type'], T[l]['level']))
            dx = np.abs(Xg - x); dy = np.abs(Y - y); hm = (dx <= 58) & (dx * 0.5 + dy * (math.sqrt(3) / 2) <= 58)
            woods[(n, l)] = int(wmask[max(y0, 0):min(y1, H), max(x0, 0):min(x1, W)][hm].sum())
    X = np.array(X, dtype=np.float32); mp = np.array([m[0] for m in meta]); ty = np.array([m[2] for m in meta], dtype=object); lv = np.array([str(m[3]) for m in meta], dtype=object)
    def cv(lab):
        pred = np.empty(len(lab), dtype=object); prob = np.zeros(len(lab))
        for n in range(14):
            idx = np.where(mp == n)[0]; yy = lab[idx]; cnt = collections.Counter(yy)
            if len(cnt) == 1: pred[idx] = yy; prob[idx] = 1; continue
            k = max(2, min(5, min(cnt.values())))
            try:
                for tr, te in StratifiedKFold(n_splits=k, shuffle=True, random_state=1).split(idx, yy):
                    clf = ExtraTreesClassifier(300, random_state=1, n_jobs=2).fit(X[idx[tr]], yy[tr]); p = clf.predict_proba(X[idx[te]]); pred[idx[te]] = clf.classes_[p.argmax(1)]; prob[idx[te]] = p.max(1)
            except ValueError:
                clf = ExtraTreesClassifier(300, random_state=1, n_jobs=2).fit(X[idx], yy); p = clf.predict_proba(X[idx]); pred[idx] = clf.classes_[p.argmax(1)]; prob[idx] = p.max(1)
        return pred, prob
    pt, ppt = cv(ty); pl, ppl = cv(lv)
    flagged = [[int(meta[i][0]), meta[i][1], meta[i][2], pt[i], round(float(ppt[i]), 2)] for i in range(len(meta)) if pt[i] != ty[i]]
    flaggedL = [[int(meta[i][0]), meta[i][1], int(meta[i][3]), int(pl[i]), round(float(ppl[i]), 2)] for i in range(len(meta)) if pl[i] != lv[i]]
    wl = [[n, l, [m for m in meta if m[0] == n and m[1] == l][0][2], px] for (n, l), px in woods.items() if px >= 600 and [m for m in meta if m[0] == n and m[1] == l][0][2] in ('open', 'field')]
    out = {'hexes': len(meta), 'agreement': {'type': float((pt == ty).mean()), 'level': float((pl == lv).mean())}, 'flagged': sorted(flagged, key=lambda x: (x[0], x[1])), 'flaggedLevel': sorted(flaggedL, key=lambda x: (x[0], x[1])), 'woods': sorted(wl, key=lambda x: (x[0], x[1]))}
    o = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else None
    s = json.dumps(out); open(o, 'w').write(s) if o else print(s)
main()
