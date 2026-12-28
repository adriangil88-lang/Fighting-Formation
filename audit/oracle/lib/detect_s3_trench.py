# Hexes del área circunscrita por la Trinchera de Comunicación del mapa 11 (línea marrón cerrada de la imagen). Salida: JSON con 'inside' (centro dentro del polígono relleno).
import json,sys
from PIL import Image
import numpy as np
from scipy import ndimage as ndi
im=np.array(Image.open('/home/claude/fighting-formation/data/FF-29_Map-11.jpg').convert('RGB')).astype(int)
R,G,B=im[...,0],im[...,1],im[...,2]
br=(R>95)&(R<200)&(G>70)&(G<165)&(B<110)&(R-B>60)&(R-G>12)&(R-G<45)
br[:, 2800:]=False; br[:300,:]=False
lab,n=ndi.label(ndi.binary_dilation(br,iterations=4)); sizes=ndi.sum(br,lab,range(1,n+1))
order=sorted(range(n),key=lambda i:-sizes[i])
keep=np.isin(lab,[i+1 for i in order[:8]]); line=br&keep
d=ndi.binary_dilation(line,iterations=70); f=ndi.binary_fill_holes(d)
hx=json.load(open('/home/claude/fighting-formation/data/maps/map11.json'))['hexes']
dist=ndi.distance_transform_edt(~line)
inside=sorted(k for k,v in hx.items() if f[int(v['y']),int(v['x'])])
print(json.dumps({'inside':inside,'sizes':[int(sizes[i]) for i in order[:6]]}))
