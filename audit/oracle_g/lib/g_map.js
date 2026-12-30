'use strict';
// Mapeo unidad -> fila/columna de las tablas de melé y barrage (lectura propia de las imágenes).
const G = require('./g_core');
const geRow = (k) => ({ GE_Crew: 'Crew', GE_MG34: 'MG', GE_MG42: 'MG', GE_Conscripts: 'Conscripts', GE_Rifle: 'Rifle', GE_VG: 'Rifle', GE_Para: 'Para', GE_Pz_IV_H: 'PzIV', GE_Mark_V_Panther: 'Panther', GE_Mark_VI_Tiger: 'TigerI', GE_Marder_II: 'Marder', GE_Stug_III: 'StuG', GE_JagdPz_IV: 'JgdPzIV' }[k] || (G.UNITS[k] && G.UNITS[k].kind === 'gun' && k.startsWith('GE') ? 'gun' : null));
const usCol = (k) => ({ US_Crew: 'Crew', US_M1917_MG: 'MG', US_M1919_MG: 'MG', 'US_.50cal_MG': 'MG', US_Green: 'Green', US_Rifle: 'Rifle', US_Veteran: 'Veteran', US_Engineer: 'Engineer', US_M5A1: 'M5', US_M4A1: 'M4', US_M4A3: 'M4', US_M4A3_105: 'M4', US_M4A3_E8: 'M4', US_M10_GMC: 'M10', US_M8_Armored_Car: 'M8', BR_Churchill_VII: 'British', BR_Churchill_Croc: 'British' }[k] || (G.UNITS[k] && G.UNITS[k].kind === 'gun' && k.startsWith('US') ? 'gun' : null));
const usRow = (k) => ({ US_Crew: 'Crew', US_M1917_MG: 'MG', US_M1919_MG: 'MG', 'US_.50cal_MG': 'MG', US_Green: 'Green', US_Rifle: 'Rifle', US_Veteran: 'Rifle', US_Engineer: 'Engineer', US_M5A1: 'M8M5', US_M8_Armored_Car: 'M8M5', US_M4A1: 'M4', US_M4A3: 'M4', US_M4A3_105: 'M4', US_M4A3_E8: 'M4', BR_Churchill_VII: 'M4', US_M10_GMC: 'M10', BR_Churchill_Croc: 'Crocodile' }[k] || (G.UNITS[k] && G.UNITS[k].kind === 'gun' && k.startsWith('US') ? 'gun' : null));
const geCol = (k) => ({ GE_Crew: 'Crew', GE_MG34: 'MG', GE_MG42: 'MG', GE_Conscripts: 'Conscripts', GE_Rifle: 'Rifle', GE_VG: 'Rifle', GE_Para: 'Para', GE_Pz_IV_H: 'PzIV', GE_Mark_V_Panther: 'Panther', GE_Mark_VI_Tiger: 'TigerI', GE_Marder_II: 'Marder', GE_Stug_III: 'StuG', GE_JagdPz_IV: 'StuG' }[k] || (G.UNITS[k] && G.UNITS[k].kind === 'gun' && k.startsWith('GE') ? 'gun' : null));
const sq = (k) => k.replace(/_PL$/, '');
// tn de melé: atacante -> objetivo; null = sin dato en la tabla (límite documentado)
function meleeTN(aKey, tKey) {
  aKey = sq(aKey); tKey = sq(tKey); const aGE = aKey.startsWith('GE'), tGE = tKey.startsWith('GE');
  if (aGE === tGE) return undefined;
  if (aGE) { const r = geRow(aKey), c = usCol(tKey); if (!r || !c) return null; const i = G.GE_COLS.indexOf(c); if (c === 'Veteran') { return G.GE_MELEE[r][4]; } return i < 0 ? null : G.GE_MELEE[r][i]; }
  const r = usRow(aKey), c = geCol(tKey); if (!r || !c) return null; const i = G.US_COLS.indexOf(c); const v = G.US_MELEE[r][i]; return v == null ? null : v;
}
function mineTN(tKey) { tKey = sq(tKey); if (tKey.startsWith('GE')) { const c = geCol(tKey); if (!c) return null; return G.US_MELEE.Mines[G.US_COLS.indexOf(c)]; } const c = usCol(tKey); if (!c) return null; return G.GE_MELEE.Mines[G.GE_COLS.indexOf(c)]; }
// columna de barrage
const VEHCOL = { GE_Marder_II: 'Nashorn / Marder', GE_Pz_IV_H: 'Pz III & Pz IV', GE_Stug_III: 'StuG / JgdPz / Hetzer', GE_JagdPz_IV: 'StuG / JgdPz / Hetzer', GE_Mark_V_Panther: 'Panther', GE_Mark_VI_Tiger: 'Tiger / Jagdtiger', US_M8_Armored_Car: 'M8 Armored Car', US_M10_GMC: 'M10 GMC', US_M4A1: 'M4', US_M4A3: 'M4', US_M4A3_105: 'M4', US_M4A3_E8: 'M4', US_M5A1: 'M5', BR_Churchill_VII: 'British tank', BR_Churchill_Croc: 'British tank' };
function barrageCol(u, face) {
  const k = sq(u.key), d = G.UNITS[u.key];
  if (VEHCOL[k]) return G.BCOLS.indexOf(VEHCOL[k]);
  const m = Array.isArray(face.morale) ? face.morale[0] : face.morale; if (m == null) return -1;
  const i = G.BCOLS.indexOf(m + ' Morale'); return i; // 9..13; fuera = sin columna impresa (límite 26.T-d)
}
module.exports = { geRow, usCol, usRow, geCol, meleeTN, mineTN, barrageCol, sq };
