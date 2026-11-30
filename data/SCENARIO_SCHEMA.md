# Esquema de data/scenarios/sN.json  (N = 0..13)
Fuente: PDF de escenarios (/mnt/user-data/attachments/07baac3e-fae5-5ecf-a7e1-0548108240a2/ed075a42-FF-29_Scenarios_2025.pdf, 32 págs; usar Read con `pages` para ver las páginas del escenario como imagen: los recuentos de unidades y los hexes están en imágenes; el texto de pdftotext sale desordenado), texto en /home/claude/ff29/data/sc_full.txt y sc_compact.txt, y las reglas 60.x del propio PDF (pág. 2). Referencia de unidades: /home/claude/ff29/engine/units.json (claves tipo "US_Rifle", "GE_Stug_III", sufijo _PL = pelotón). Posiciones guardadas de ejemplo (VASSAL, una disposición posible): /home/claude/ff29/data/scenarios_raw.json (clave "N": lista de {name,x,y,hex}). Mapa: /home/claude/ff29/data/maps/mapNN.json (hexes etiquetados).
```
{
 "id": N, "title": "...", "location": "...", "date": "...", "map": N,   // algunos escenarios usan más de un mapa: lista en "maps"
 "turn": T, "suddenDeath": S,
 "sniper": "US"|"GE", "initiative": {"side":"US"|"GE"|"0", "pos": k},   // pos = espacio de la pista, lado del peón
 "vpMarker": null | {"side":..,"pos":..},
 "orderCubes": [10 valores 1..10 o "R"],
 "commandRadius": {"US":x,"GE":y}, "airSupport":"US"|"GE",
 "assets": {"US":{"cards":[nums],"random":n}, "GE":{...}},   // "random" = nº de cartas aleatorias extra
 "fate": "US"|"GE",
 "setupOrder": ["GE","US"],   // orden en que despliegan los bandos con grupos S (caja Deployment del PDF, de arriba abajo; 60.5)
 "victory": {"text":"...literal...", "rules": { ...estructura legible por máquina: p.ej. {"type":"objectives","side":"US","needAll":true} ...}, "elimVP":{"unitKey":vp,...}|null, "exitVP":...|null, "objectives":[hexes]|null},
 "forces": [ // en el orden del PDF
   {"side":"US"|"GE", "group":"nombre literal del grupo", "start":true|false, "arrivalTurn":null|n,  // arrivalTurn = turno ABSOLUTO (60.53); "circle" = nº impreso en el círculo; "circleRelativeTo": T0 sólo si el círculo es relativo al inicio (s11: arrivalTurn = circle + 5)
    "circle":n,
    "units":[{"key":"US_Rifle_PL","count":1,"hex":"A4"|null,"facing":null}], // hex solo si el PDF lo fija; count = nº indicado bajo la ficha
    "markers":[{"type":"Command|Sighting|Bunker|Pillbox|Entrenchments|Hidden|...","count":n}],
    "setup": {"type":"fixedHexes|zone","zone":{...}|null,"text":"literal"}}],
 "zones": estructuras de zona usadas: {"type":"hexList","hexes":[...]} | {"type":"mapEdge","edge":"N|S|E|W"} | {"type":"withinOf","dist":5,"of":"objectives"} | {"type":"roadHexes","hexes":[..]} | {"type":"text","text":"..."} (si no es codificable),
 "specialRules": [{"letter":"A","title":"...","text":"literal","machine":{...opcional, lo que se pueda codificar...}}],
 "notes": "dudas/ambigüedades"
}
```
Reglas: transcribir EXACTO (sin inventar). Si algo es ambiguo, copiar el texto literal y anotar en "notes". Los números pequeños bajo una ficha (p.ej. "2") = cantidad. Marcadores "S" = fuerzas iniciales; un número en círculo = refuerzo que llega en ese turno. Superíndices A, B... = regla especial.

victory.rules.initialControl: "GE"|"US" = Control marker que se coloca en cada objetivo al empezar (s1 GE, s2 US, s3 GE, s13 GE; s4-s7 y s11 lo dan los grupos de marcadores "Control (...)").
