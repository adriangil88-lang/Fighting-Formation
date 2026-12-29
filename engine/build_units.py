import json
# Transcrito de los contadores (frente = sin activar; dorso = activado, raya blanca). ap/he = [FP, rango]; armor/morale = valor o [frente, flanco]
U={}
def u(key,side,kind,arc,front,back,**kw):
    d=dict(side=side,kind=kind,arc=arc,front=front,back=back);d.update(kw);U[key]=d
def F(ap=None,he=None,rof=None,armor=None,morale=None,sp=''):
    return dict(ap=ap,he=he,rof=rof,armor=armor,morale=morale,sp=sp)
def B(ap=None,he=None,speed=None,mode='leg',armor=None,morale=None,sp=''):
    return dict(ap=ap,he=he,speed=speed,mode=mode,armor=armor,morale=morale,sp=sp)
# ---- Británicos (EE.UU. los controla)
u('BR_Churchill_Croc','US','veh','loose',F([16,8],[13,6],4,[30,24],None,'F'),B([16,8],[13,6],6,'track',[28,22],None,'FS'))
u('BR_Churchill_VII','US','veh','loose',F([16,8],[14,6],4,[30,24]),B([16,8],[14,6],7,'track',[28,22],None,'S'))
# ---- Alemanes
u('GE_15cm_IG33','GE','gun','strict',F([17,7],[15,7],5,None,12,'H'),B([19,7],[17,7],1,'leg',None,11,'HS'))
u('GE_2cm_FlaK38','GE','gun','loose',F([3,5],[12,5],3,None,12),B([3,5],[12,5],2,'leg',None,11))
u('GE_2cm_FlaKvierling','GE','gun','loose',F([6,5],[16,5],3,None,12),B([6,5],[16,5],2,'leg',None,11))
u('GE_5cm_PaK38','GE','gun','strict',F([12,7],[6,6],2,None,12,'A'),B([14,7],[8,6],2,'leg',None,11,'A'))
u('GE_7.5cm_IG18','GE','gun','strict',F([3,7],[10,7],3,None,12,'H'),B([5,7],[12,7],2,'leg',None,11,'H'))
u('GE_7.5cm_PaK40','GE','gun','strict',F([19,9],[10,7],3,None,12,'A'),B([21,9],[12,7],2,'leg',None,11,'AS'))
u('GE_8.8cm_PaK43','GE','gun','strict',F([34,10],[11,7],3,None,12),B([36,10],[13,7],1,'leg',None,11))
u('GE_Conscripts','GE','inf',None,F(None,[8,2],5,None,8,'L'),B(None,[8,1],5,'leg',None,8,'L'))
u('GE_Crew','GE','inf',None,F(None,[4,1],6,None,11),B(None,[4,1],5,'leg',None,10))
u('GE_JagdPz_IV','GE','veh','strict',F([19,9],[11,3],4,[25,13],None,'A'),B([21,9],[13,3],12,'track',[26,14],None,'AS'))
u('GE_MG34','GE','inf',None,F(None,[9,6],3,None,12),B(None,[9,6],5,'leg',None,11))
u('GE_MG42','GE','inf',None,F(None,[11,8],2,None,12),B(None,[11,8],5,'leg',None,11))
u('GE_Marder_II','GE','veh','strict',F([19,9],[10,3],4,[10,6],[15,12],'A'),B([21,9],[12,3],12,'track',[10,6],[15,12],'AS'))
u('GE_Mark_VI_Tiger','GE','veh','loose',F([24,9],[14,6],4,[29,21]),B([25,9],[15,6],10,'track',[27,19]))
u('GE_Mark_V_Panther','GE','veh','loose',F([29,10],[13,6],4,[33,16]),B([30,10],[14,6],13,'track',[32,15]))
u('GE_Para','GE','inf',None,F(None,[9,2],4,None,12,'L'),B(None,[9,2],6,'leg',None,12,'L'))
u('GE_Pz_IV_H','GE','veh','loose',F([21,9],[14,6],4,[18,12],None,'A'),B([21,9],[14,6],12,'track',[18,12],None,'AS'))
u('GE_Rifle','GE','inf',None,F(None,[8,3],5,None,11,'L'),B(None,[8,3],6,'leg',None,10,'L'))
u('GE_SdKfz_124_Wespe','GE','veh','strict',F([8,7],[13,6],6,[10,6],[15,12],'H'),B([10,7],[15,6],12,'track',[10,6],[15,12],'HS'))
u('GE_Stug_III','GE','veh','strict',F([19,9],[10,7],4,[21,12],None,'A'),B([21,9],[12,7],12,'track',[22,13],None,'AS'))
u('GE_VG','GE','inf',None,F(None,[8,2],5,None,11,'L'),B(None,[8,2],6,'leg',None,10,'L'))
u('GE_Veteran','GE','inf',None,F(None,[8,3],5,None,12,'L'),B(None,[8,3],6,'leg',None,12,'L'))
# ---- EE.UU.
u('US_.50cal_MG','US','inf',None,F([2,3],[12,8],2,None,12),B([2,3],[12,8],5,'leg',None,9))
u('US_AA_Jeep','US','veh','loose',F(None,[8,4],3,None,9),B(None,[8,4],20,'wheel',None,9))  # sin símbolo de arco en el contador; loose por ser montaje AA (decisión de diseño)
u('US_Crew','US','inf',None,F(None,[4,1],6,None,10),B(None,[4,1],5,'leg',None,9))
u('US_Engineer','US','inf',None,F(None,[10,2],5,None,12),B(None,[12,2],6,'leg',None,11,'S'))  # dorso moral 11: contador impreso del Playbook p.9 (44.5); la imagen del vmod dice 10 (ver DATA_VERIFY.md)
u('US_Green','US','inf',None,F(None,[9,2],5,None,11),B(None,[9,2],6,'leg',None,8))
u('US_M10_GMC','US','veh','loose',F([20,9],[12,6],3,[21,12],15,'A'),B([21,9],[13,6],14,'track',[22,13],13,'A'))
u('US_M1917_MG','US','inf',None,F(None,[10,6],2,None,12),B(None,[10,6],5,'leg',None,9))
u('US_M1919_MG','US','inf',None,F(None,[8,5],3,None,12),B(None,[8,5],6,'leg',None,9))
u('US_M1_155mm_Howitzer','US','gun','strict',F([17,8],[15,7],5,None,12),B([19,8],[17,7],0,'leg',None,9,'S'))
u('US_M1_57mm_AT_Gun','US','gun','strict',F([16,7],[7,6],2,None,12,'A'),B([18,7],[9,6],2,'leg',None,9,'A'))
u('US_M3_105mm_Howitzer','US','gun','strict',F([8,7],[13,7],4,None,12,'H'),B([10,7],[15,7],2,'leg',None,9,'HS'))
u('US_M4A1','US','veh','loose',F([16,8],[14,6],3,[22,14]),B([16,8],[14,6],12,'track',[21,13],None,'S'))
u('US_M4A3_105','US','veh','loose',F([9,8],[16,6],5,[23,15],None,'H'),B([10,8],[17,6],14,'track',[22,14],None,'HS'))
u('US_M4A3_E8','US','veh','loose',F([21,9],[14,6],4,[23,15],None,'A'),B([21,9],[14,6],14,'track',[22,14],None,'AS'))
u('US_M4A3','US','veh','loose',F([16,8],[14,6],3,[20,14]),B([16,8],[14,6],14,'track',[19,13],None,'S'))
u('US_M5A1','US','veh','loose',F([10,7],[10,4],4,[17,13]),B([11,7],[11,4],16,'track',[19,15]))
u('US_M5_3-inch_Gun','US','gun','strict',F([19,9],[10,7],4,None,12,'A'),B([21,9],[12,7],1,'leg',None,9,'AS'))
u('US_M8_Armored_Car','US','veh','loose',F([10,7],[12,4],3,[11,10],15),B([11,7],[13,4],19,'wheel',[13,12],13))
u('US_Mack_Truck','US','veh','strict',F(None,None,None,None,9),B(None,None,10,'wheel',None,9,'U'),unhook='US_M1_155mm_Howitzer')
u('US_Recon','US','inf',None,F(None,[7,2],5,None,11),B(None,[7,2],6,'leg',None,10))
u('US_Rifle','US','inf',None,F(None,[10,3],5,None,12),B(None,[10,3],6,'leg',None,9))
u('US_Veteran','US','inf',None,F(None,[10,3],5,None,12),B(None,[10,3],6,'leg',None,10))
json.dump(U,open('units.json','w'),indent=1)
print(len(U))

# ---- Pelotones: mismas defensas/velocidad/especiales que la escuadra; cambian FP (frente y dorso) y ROF. (ap,he,rof,back_ap,back_he) None = igual que squad
PL={
'BR_Churchill_Croc':([19,8],[16,6],3,[19,8],[16,6]),'BR_Churchill_VII':([19,8],[17,6],3,[19,8],[17,6]),
'GE_15cm_IG33':([20,7],[18,7],4,[22,7],[20,7]),'GE_2cm_FlaK38':([6,5],[15,5],2,[6,5],[15,5]),
'GE_2cm_FlaKvierling':([9,5],[19,5],2,[9,5],[19,5]),'GE_5cm_PaK38':([15,7],[9,6],1,[17,7],[11,6]),
'GE_7.5cm_IG18':([6,7],[13,7],2,[8,7],[15,7]),'GE_7.5cm_PaK40':([22,9],[13,7],2,[24,9],[15,7]),
'GE_8.8cm_PaK43':([37,10],[14,7],2,[39,10],[16,7]),'GE_Conscripts':(None,[13,2],4,None,[13,1]),
'GE_MG34':(None,[14,6],2,None,[14,6]),'GE_MG42':(None,[17,8],1,None,[17,8]),
'GE_Marder_II':([22,9],[13,3],3,[24,9],[15,3]),'GE_Mark_V_Panther':([32,10],[16,6],3,[33,10],[17,6]),
'GE_Para':(None,[15,2],3,None,[15,2]),'GE_Pz_IV_H':([24,9],[17,6],3,[24,9],[17,6]),
'GE_Rifle':(None,[13,3],4,None,[13,3]),'GE_SdKfz_124_Wespe':([11,7],[16,6],5,[13,7],[18,6]),
'GE_Stug_III':([22,9],[13,7],3,[24,9],[15,7]),'GE_VG':(None,[13,2],4,None,[13,2]),'GE_Veteran':(None,[13,3],4,None,[13,3]),
'US_.50cal_MG':([5,3],[18,8],1,[5,3],[18,8]),'US_Engineer':(None,[16,2],4,None,[18,2]),'US_Green':(None,[15,2],4,None,[15,2]),
'US_M10_GMC':([23,9],[15,6],2,[24,9],[16,6]),'US_M1917_MG':(None,[15,6],1,None,[15,6]),'US_M1919_MG':(None,[13,5],2,None,[13,5]),
'US_M1_155mm_Howitzer':([20,8],[18,7],4,[22,8],[20,7]),'US_M1_57mm_AT_Gun':([19,7],[10,6],1,[21,7],[12,6]),
'US_M3_105mm_Howitzer':([11,7],[16,7],3,[13,7],[18,7]),'US_M4A1':([19,8],[17,6],2,[19,8],[17,6]),
'US_M4A3_E8':([24,9],[17,6],3,[24,9],[17,6]),'US_M4A3':([19,8],[17,6],2,[19,8],[17,6]),
'US_M5A1':([13,7],[13,4],3,[14,7],[14,4]),'US_M5_3-inch_Gun':([22,9],[12,7],3,[24,9],[15,7]),
'US_M8_Armored_Car':([13,7],[15,4],2,[14,7],[16,4]),'US_Mack_Truck':(None,None,None,None,None),
'US_Recon':(None,[12,2],4,None,[12,2]),'US_Rifle':(None,[16,3],4,None,[16,3]),'US_Veteran':(None,[16,3],4,None,[16,3]),
}
# D-oráculo: US_M5A1_PL dorso = 14/14 (antes 11/11). La imagen US_M5A1_PL_back.png del vmod es una copia de la de ESCUADRA (1 barra, 11^7 11^4);
# ningún otro pelotón tiene menos FP activado que sin activar y el incremento pelotón-escuadra (+3) es el mismo en ambas caras en los otros 39 pelotones.
import copy
for k,(ap,he,rof,bap,bhe) in PL.items():
    d=copy.deepcopy(U[k]); d['size']='platoon'; d['front'].update(ap=ap,he=he,rof=rof); d['back'].update(ap=bap,he=bhe)
    U[k+'_PL']=d
for k in list(U):
    if not k.endswith('_PL'): U[k]['size']='squad'
json.dump(U,open('units.json','w'),indent=1)
print(len(U))
