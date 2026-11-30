# Auditoría de UI — Fighting Formations: 29th ID (v9)

Fecha: 14-11-2026. Alcance: toda la interfaz (menú, partida, panel, HUD, modales, cartas, repetición, ajustes, guardar, FAQ, reglas, tutorial) en iPhone (393×852), iPad (820×1180) y PC (1440×900).

## Método y límites (leer primero)

- Chromium emulado con Playwright (táctil, CPU ×4 más lenta para rendimiento). **No** he probado en Safari de iOS real, ni con VoiceOver, ni con Dynamic Type, ni con conexión lenta real.
- Mediciones automáticas por pantalla: objetivos táctiles, tamaño de letra, contraste (aprox.), botones sin nombre accesible, desbordes, errores de consola, carga.
- Revisión visual de capturas de cada pantalla. **No** he jugado una partida entera por la UI, así que la precisión al tocar fichas en pilas densas es una hipótesis, no una medición.
- Las puntuaciones son juicio mío, no una métrica estándar.

## Resumen

La interfaz ya tiene una identidad clara y coherente (tema oscuro, acento latón, jerarquía de tarjetas), carga rápido (≈0,6–0,8 s hasta DOM listo en local), no tiene scroll horizontal en ningún tamaño y no da errores de JavaScript. Lo que la separa de un nivel «tienda de aplicaciones» son cuatro cosas: **el panel abierto tapa el mapa**, **objetivos táctiles por debajo de 44 pt**, **accesibilidad casi inexistente** y **un menú de inicio con la acción principal enterrada**.

| Prioridad | Nº | Significado |
|---|---|---|
| P0 | 1 | Rompe el uso normal en móvil |
| P1 | 5 | Se nota en cada sesión / bloquea publicar en tienda |
| P2 | 6 | Pulido de calidad |
| P3 | 3 | Mejoras opcionales |

---

## P0

### 1. Con el panel abierto, el mapa desaparece (móvil vertical)
- **Evidencia:** en iPhone con la pestaña Unidad abierta, el panel ocupa el 58 % de la altura y el aviso de acción se coloca justo encima; del mapa sólo queda una franja de ~180 px. Se ve en la captura `aud/iphone_tab_unit.png`.
- **Por qué importa:** consultar una unidad o el registro y ver el mapa a la vez es la acción más frecuente en un juego de tablero.
- **Propuesta:** tres alturas (asomado 52 px / media 35 % / completa), por defecto media al seleccionar una unidad. Al abrir, el mapa se reencuadra al espacio libre y el aviso de acción pasa **dentro** de la cabecera del panel en vez de flotar encima. En «media», el mapa debe conservar al menos el 45 % de la pantalla.
- **Esfuerzo:** medio.

## P1

### 2. Menú de inicio: la acción principal está enterrada
- **Evidencia:** el menú mide 1830 px en un móvil de 852. «Empezar partida» está al final, tras 14 tarjetas de escenario y cuatro grupos de opciones. No hay barra fija.
- **Propuesta:** barra inferior fija con el resumen de la selección («Esc. 0 · EE. UU. · Media») y el botón «Empezar». Escenarios en una lista compacta con la tarjeta de detalle plegable. «Aprender a jugar» como primera tarjeta si no hay partidas previas.
- **Esfuerzo:** pequeño–medio.

### 3. Objetivos táctiles por debajo de 44 pt (guía de Apple)
| Elemento | Tamaño actual |
|---|---|
| «⟲ Repetir» y «✕» de Actividad del rival | **71×18 y 24×18** (el peor caso) |
| Cabecera y botones del mapa (deshacer, rehacer, repetir, más, cartas, zoom, capas) | 40×40 |
| Guardar / Cargar / ✕ de ranuras, Exportar / Importar | 36 de alto |
| Reglamento / Playbook, ◀ ▶ ⟳, buscador | 36 / 36 / 33 de alto |
| «Primera vez» del menú | 36 de alto |
- **Propuesta:** mínimo 44×44 en todo lo táctil (se puede mantener el aspecto y ampliar la zona de toque con `::before`). La tarjeta de Actividad del rival necesita una reescritura de tamaños.
- **Esfuerzo:** pequeño.

### 4. Accesibilidad casi ausente
- Los botones de sólo icono (deshacer, zoom, cartas, capas…) se apoyan en `title`, que VoiceOver no lee de forma fiable: **8–22 botones sin nombre accesible por pantalla**.
- Sólo hay unos 3 atributos ARIA en todo el código. No hay `role="dialog"` ni control de foco en los modales, ni `aria-live` para el aviso de acción y las notificaciones, ni alternativa de texto para el mapa (canvas), ni navegación por teclado del tablero.
- **Propuesta:** `aria-label` en todos los iconos; modales con `role="dialog"`, `aria-modal`, foco atrapado y devuelto; `aria-live="polite"` en el aviso y los avisos; lista de unidades/hexágonos navegable como alternativa al canvas.
- **Esfuerzo:** medio. Es lo único aquí que puede bloquear una publicación en tienda.

### 5. Los botones del aviso de acción se cortan sin pista de que hay más
- **Evidencia:** en móvil las acciones van en una fila deslizable; «Colocar mando (40)» sale cortado como «Colocar mando (40» y «Pasar» cae a una segunda fila.
- **Riesgo:** una acción legal queda fuera de la vista y el jugador no sabe que existe.
- **Propuesta:** desvanecido en el borde y flecha, o cuadrícula de 2 columnas; cuando hay 4 o más acciones, un único botón «Acciones ▾» que abre una hoja.
- **Esfuerzo:** pequeño.

### 6. Tipografía fija en px, con textos por debajo de 12 px
- **Evidencia:** 11,5 px en etiquetas auxiliares («1944» de las tarjetas, «Turno», cabeceras de tabla, extremos de la barra de iniciativa) y 10 px en el subtítulo de marca (PC). El texto usa px, así que **no respeta el tamaño de texto del sistema**.
- **Propuesta:** mínimo 12–13 px, tamaños en `rem` y escala tipográfica definida. En iOS, probar con «Texto más grande».
- **Esfuerzo:** pequeño–medio.

## P2

7. **Densidad y toque de fichas.** En el encuadre completo, las fichas miden ~26–34 px en pantalla y se apilan. Hay que validar en dispositivo la precisión de toque. Propuestas: acercar automáticamente al seleccionar, selector de pila cuando hay varias unidades en un hexágono, zona de toque ampliada para el hexágono.
8. **Pestaña Partida demasiado larga** (~1500 px): turno, iniciativa, matriz, victoria, cartas y unidades. Plegar la matriz y la victoria por defecto, con resumen de una línea.
9. **Información de escenario inaccesible de un vistazo en móvil.** La cabecera oculta «muerte súbita» y el nombre del escenario. Un botón «Objetivos» o una línea en el panel.
10. **Marca y manifiesto sin coherencia.** `theme-color` del manifiesto `#181d22` frente a `#11141a` de la página; falta `apple-touch-icon` y las etiquetas `apple-mobile-web-app-*`. Instalada en iPhone puede salir con icono genérico y barra de estado desajustada.
11. **Fuentes desde Google.** Offline o con red lenta cae a fuentes del sistema y el aspecto cambia (parpadeo de texto). Alojarlas en el paquete (WOFF2 con subconjunto, ~60–100 KB).
12. **Peso de la caché inicial: ≈21 MB** (mapas 8,5 MB, reglamento y playbook 9,3 MB, fichas 3,9 MB). El service worker lo descarga entero en la primera visita, también con datos móviles. Propuestas: mapas a WebP (≈-35 %), reglamento y playbook bajo demanda con caché posterior, aviso antes de descargar en datos móviles.

## P3

13. **Ajustes largos** en una sola ventana (12 casillas más IA). Agrupar en «Partida», «Pantalla» e «IA».
14. **Sin respuesta háptica ni sonido** verificados en esta auditoría (no los he probado; en iOS la vibración web no está disponible). Un sonido opcional de turno, tirada y baja subiría la sensación de calidad.
15. **Rendimiento con CPU ×4 más lenta** (aproxima un móvil de gama media): 6 bloqueos de hilo de 50–232 ms durante el arranque y el primer turno de la IA. En iPhone 14 Pro no debería notarse; en gama baja la IA sin Web Worker puede dar tirones. Comprobar en dispositivo antes de actuar.

---

## Lo que ya está bien (no tocar)
- Jerarquía visual y paleta coherentes entre menú, partida y ventanas; tarjetas claras; buena lectura de tablas de reglas.
- Sin scroll horizontal en 11 tamaños de móvil/iPad y 6 de PC; cabecera en una sola fila en todos.
- Gestos del mapa (arrastrar, pellizcar, doble toque) funcionan con `touch-action: none`, verificado con toques sintéticos.
- Repetición del rival, botón de cartas y panel plegable resuelven los tres huecos de uso más claros.
- Ayuda contextual (FAQ de la acción en curso con enlace a la regla) es un acierto poco habitual.
- Guardado con ranuras, exportar/importar y autoguardado.

## Orden de trabajo recomendado
1. **Panel con tres alturas + aviso integrado** (P0, punto 1).
2. **Objetivos de 44 pt** y reescritura de la tarjeta de Actividad del rival (3).
3. **Barra fija de «Empezar» en el menú** (2) y cuadrícula/hoja de acciones (5).
4. **Accesibilidad** (4) y **tipografía en rem** (6).
5. Pulido: iconos de instalación, fuentes alojadas, WebP, caché por demanda (10–12).

## Fuera de alcance de esta auditoría
Reglas del juego (cubiertas en `RULES_DOUBTS.md` y `PENDIENTES.md`), calidad de la IA, y pruebas con usuarios reales. Las capturas y mediciones brutas están en `/home/claude/cyr_ff/aud/` (`res.json` y PNG).

---

## Estado tras la implementación (14-11-2026, sin publicar)

| # | Hallazgo | Estado |
|---|---|---|
| 1 | Panel tapa el mapa | **Hecho**: hoja de 3 alturas (asomada / media 36 % / completa), botón ⌃/⌄ y deslizar; el aviso sube con la hoja y en «completa» se pliega a una línea («▾ Acciones»); la tarjeta de actividad del rival se oculta en «completa». |
| 2 | Menú sin CTA | **Hecho**: barra fija inferior con el resumen (escenario · modo · bando · IA) y «Empezar partida»; escenarios en tira horizontal en móvil. |
| 3 | Objetivos < 44 pt | **Hecho** en táctil y ≤ 900 px: 0 elementos por debajo de 44 en el menú y 0 en la partida (iPhone). En PC con ratón se mantienen compactos a propósito. |
| 4 | Accesibilidad | **Hecho en gran parte**: nombre accesible automático para todos los botones de icono, `aria-pressed` en interruptores, pestañas con `role=tab`, diálogos con `aria-labelledby`, foco atrapado y devuelto, `aria-live` en aviso/avisos/repetición, mapa con etiqueta y lista de unidades navegable por teclado/lector. **Sin probar con VoiceOver real.** |
| 5 | Botones cortados | **Hecho**: cuadrícula de 2 columnas con salto de línea. |
| 6 | Tipografía | **Hecho**: todo en rem, mínimo 12 px, raíz en 100 % (respeta el tamaño de texto del navegador; no usa Dynamic Type de iOS). Contraste de «Reagrupar» corregido (2,46 → >4,5). |
| 7 | Toque de fichas | **Hecho en parte**: en táctil, al seleccionar una ficha el mapa se acerca hasta que el hexágono mide ≥ 46 px (medido: 29 → 46) y la deja fuera de la hoja. El selector de pila ya existía. Falta probar la precisión real en iPhone. |
| 8 | Pestaña Partida larga | **Hecho**: la matriz de órdenes va plegada en móvil (se abre sola si puedes dar una orden). |
| 9 | Objetivos del escenario en móvil | **Hecho**: «🎯 Objetivos del escenario» en el menú ⋯. |
| 10 | Meta de instalación | **Hecho**: `apple-touch-icon`, `apple-mobile-web-app-*`, `theme-color` y manifiesto unificados (#11141a). |
| 11 | Fuentes en el paquete | **No hecho**: desde aquí no hay acceso a npm/Google para descargarlas. Siguen cargándose de Google con alternativa del sistema. |
| 12 | Peso | **Hecho**: mapas y reglas en WebP (dist 27 → 18 MB) y el reglamento/playbook ya no se precachea: se guarda al abrirlo. |
| 13 | Ajustes largos | **Hecho**: agrupados en Pantalla / Partida / Inteligencia artificial. |
| 14 | Sonido / háptica | **Hecho** el sonido: Ajustes → Partida → «Sonidos (tiradas)», desactivado por defecto. La vibración no existe en iOS web. |
| 15 | IA en hilo principal | Pendiente de medir en dispositivo. |
