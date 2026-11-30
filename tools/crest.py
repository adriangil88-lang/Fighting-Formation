"""Extrae del arte del mapa un raster de niveles (-1 depresión, 0 suelo, 1 colina) a 1/4 de resolución.
Las crest lines (24.511) son las fronteras entre regiones del raster. Uso: python3 tools/crest.py N [preview.png]"""
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS = None
SC = 4
REF = {-1: (206, 219, 169), 0: (227, 229, 200), 1: (211, 213, 173)}
def raster(n):
    t = json.load(open('data/terrain/map%02d.json' % n)); lv = {h['level'] for h in t['hexes'].values()}
    ref = {l: c for l, c in REF.items() if l in lv}
    im = np.array(Image.open('data/FF-29_Map-%02d.jpg' % n).convert('RGB')).astype(np.int32)
    im = ndi.median_filter(im, size=(5, 5, 1))
    H, W, _ = im.shape
    best = np.full((H, W), 99, np.int8); bd = np.full((H, W), 1e9)
    for l, c in ref.items():
        d = np.abs(im - np.array(c)).max(2)
        # G-R separa depresión (≈13) de suelo/colina (≈2); el brillo separa suelo de colina
        gr = im[:, :, 1] - im[:, :, 0]
        ok = (d <= 9) & ((gr >= 8) if l == -1 else (gr <= 6))
        upd = ok & (d < bd); best[upd] = l; bd[upd] = d[upd]
    known = best != 99
    # limpia motas: un píxel conocido debe estar rodeado de mayoría conocida de su mismo nivel
    lab = np.where(known, best, 0)
    for l in ref:
        m = (best == l); f = ndi.uniform_filter(m.astype(np.float32), 21)
        best[m & (f < 0.5)] = 99
    known = best != 99
    # ancla: el nivel del punto central de cada hex es el de data/terrain (24.5), aunque esté bajo arte (bosque, campo...)
    mp = json.load(open('data/maps/map%02d.json' % n)); yy, xx = np.ogrid[-14:15, -14:15]; disk = (xx * xx + yy * yy) <= 14 * 14
    for k, h in t['hexes'].items():
        cx, cy = int(round(mp['hexes'][k]['x'])), int(round(mp['hexes'][k]['y']))
        sub = best[cy - 14:cy + 15, cx - 14:cx + 15]
        if sub.shape == disk.shape: sub[disk & (sub == 99)] = h['level']; sub[disk & (sub != h['level']) & (np.hypot(xx, yy) <= 6)] = h['level']
    known = best != 99
    idx = ndi.distance_transform_edt(~known, return_distances=False, return_indices=True)
    full = best[idx[0], idx[1]]
    small = full[SC // 2::SC, SC // 2::SC].copy()
    # suavizado por mayoría
    out = small.copy(); votes = np.stack([ndi.uniform_filter((small == l).astype(np.float32), 9) for l in (-1, 0, 1)])
    out = (np.argmax(votes, 0) - 1).astype(np.int8)
    # quita motas: componentes pequeñas (< 1/3 de hex) toman el nivel que las rodea
    for l in (-1, 0, 1):
        lab, k = ndi.label(out == l)
        if not k: continue
        sz = ndi.sum(np.ones_like(out), lab, range(1, k + 1))
        for i, a in enumerate(sz):
            if a < 300:
                m = lab == i + 1; ring = ndi.binary_dilation(m, iterations=2) & ~m
                vals = out[ring]; out[m] = np.bincount(vals + 1).argmax() - 1
    return out, known
if __name__ == '__main__':
    n = int(sys.argv[1]); r, known = raster(n)
    print(n, r.shape, {int(l): int((r == l).sum()) for l in np.unique(r)}, 'known %.2f' % known.mean())
    np.save('/tmp/claude-0/-home-claude/07baac3e-fae5-5ecf-a7e1-0548108240a2/scratchpad/cr/r%02d.npy' % n, r)
    rows = []
    for y in range(r.shape[0]):
        row = r[y]; ch = np.flatnonzero(np.diff(row)) + 1; st = np.concatenate([[0], ch]); en = np.concatenate([ch, [len(row)]])
        rows.append([v for a, b in zip(st, en) for v in (int(b - a), int(row[a]))])
    import os; os.makedirs('data/crest', exist_ok=True)
    json.dump({'map': n, 'scale': SC, 'w': int(r.shape[1]), 'h': int(r.shape[0]), 'rows': rows}, open('data/crest/map%02d.json' % n, 'w'), separators=(',', ':'))
    if len(sys.argv) > 2:
        im = Image.open('data/FF-29_Map-%02d.jpg' % n).convert('RGB'); im = im.resize((r.shape[1], r.shape[0]))
        a = np.array(im).astype(np.float32)
        col = {-1: (0, 90, 255), 1: (255, 0, 0)}
        for l, c in col.items(): a[r == l] = a[r == l] * 0.55 + np.array(c) * 0.45
        e = (ndi.maximum_filter(r, 3) != ndi.minimum_filter(r, 3)); a[e] = (0, 0, 0)
        Image.fromarray(a.astype(np.uint8)).save(sys.argv[2])
