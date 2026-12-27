# Progreso del oráculo independiente
- R1: HECHO (commit af40a05). 212 frases, 13 mutantes detectados, 2 bugs reales corregidos (4.33 Command en brecha/bog), 8 límites en limits.json.
  Pendiente de R1 (llevar a bloque L/R1b): 9.1-g (fateReroll de tiradas previas de la misma acción), 3.25-c (barrage vs vehículo Moral doble), 8.2-a en melé, Smoke "through" (→R2), imagen FF-29_Track.jpg (Order Matrix / hit markers) no disponible.
- R2: HECHO. 77 frases, 2 bugs reales (Command Pending en colocación de refuerzos; gameOver tras Fate), 22 mutantes detectados, 3 límites. Pendiente: UI sin herramienta LOS (23.1-d); fallback 5.A sin Move (→S2); s8/s12 exactos y s9 final (→S3/S4).
- R3: HECHO. 98 frases, 0 bugs reales, 29 mutantes detectados, 10 límites (limits.json con -WEAK). Pendiente: hexsides/forts/cráter interior (P1/P2); crestas 2-4 inexistentes en datos.
- R4: HECHO. 109 frases, 3 bugs reales (Pre-Registered aéreo, empate aéreo 26.6 sin elección del jugador → ventana airImpact, Moral flanco 3.25-c), 17 mutantes detectados, 6 límites. Cierra R1 3.25-c y 1.12-b (imágenes Track/Barrage en el vmod). Pendiente: directo de 26.2-f.
- R5: HECHO. 109 frases, 1 bug real (unidad sin FP —Mack Truck— ofrecida en Return/Op Fire de melé), 30 mutantes detectados, 10 límites (34.T-* de tabla de melé, 34.1-f, 34.121-e, 34.13-n, 34.16-f). Tabla de melé transcrita de FF-29_Melee.jpg. Pendiente: Op Fire sólo en directed D9.
- R6: HECHO. 103 frases, 1 bug real (Combined Arms 35.3: cobertura 0 aplicada a toda la infantería del hex en vez de por unidad marcada), 40 mutantes detectados, 4 límites (35.3-d elección de escuadra, 36-j números de rally en imagen, 37-b3 y 38-e posición en Matrix). Pendiente: UI de elección 35.3-d; hexside/wire P1/P2.
- Siguiente: P1.
