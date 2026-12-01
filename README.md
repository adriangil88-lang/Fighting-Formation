# Fighting Formations: 29th ID — edición digital

Versión digital jugable de *Fighting Formations: 29th ID* (GMT Games), con las reglas del libro y las FAQ, partida contra una IA con autoaprendizaje, tutoriales y los PDF originales consultables dentro del juego.

## ▶️ Jugar ahora (iPhone, iPad u ordenador)

**<https://adriangil88-lang.github.io/Fighting-Formation/jugar/>**

Ábrelo con Safari/Chrome **una vez con internet**: el navegador guarda todo el juego. Después:
- **iPhone / iPad:** botón Compartir → **Añadir a pantalla de inicio**. Se abre como una app y **funciona sin conexión**.
- **Ordenador:** icono «Instalar» de la barra de direcciones (Chrome/Edge).

Los PDF (reglamento, playbook, escenarios y hoja de ayuda) se guardan en el dispositivo la primera vez que los abres desde 📖 Reglas.

## ✅ Jugar sin conexión (todo descargado en tu escritorio)

El juego **ya incluye todo lo necesario** (motor, mapas, fichas, cartas, IA, reglamento, playbook, escenarios y hoja de ayuda). Una vez descargado **no necesita internet**.

1. Descarga **[`descargas/FF29-offline.zip`](descargas/FF29-offline.zip)** (pulsa el botón *Download raw file* ⬇ en GitHub).
2. Descomprímelo en tu escritorio (carpeta `FF29`).
3. Haz **doble clic en `index.html`** (Chrome, Edge, Firefox o Safari). Ya puedes jugar, sin internet.

### Recomendado: instalarlo como app (mejor rendimiento)
Dentro de la carpeta descomprimida, en una terminal:

```
python3 -m http.server 8000
```

y abre `http://localhost:8000`. La primera vez el navegador guarda todo y puedes **instalarlo como app**; a partir de ahí funciona sin conexión y sin servidor. Con este modo la IA «Difícil» piensa a pleno rendimiento en segundo plano y aprende de tus partidas.

### Diferencias entre los dos modos

| | Doble clic en `index.html` | Servidor local / app instalada |
|---|---|---|
| Sin internet | ✅ | ✅ |
| IA | ✅ (en el hilo principal, «Difícil» piensa menos) | ✅ completa, en segundo plano |
| Autoentrenamiento de la IA | ❌ | ✅ |
| Reglas en PDF | visor PDF del navegador (Ctrl+F para buscar) | visor propio con desplegable y buscador |
| Partidas guardadas | ✅ (en el navegador) | ✅ (en el navegador) |

## Qué incluye
- Reglas del libro frase a frase, con las FAQ por encima del libro.
- IA con tres niveles y aprendizaje; decisiones opcionales con variedad (no repite siempre lo mismo).
- Botón de **repetir el turno del rival** a velocidad normal o ×½, cámara que sigue las acciones de la IA y **deshacer hasta el azar del rival**.
- Botón 📖 **Reglas**: desplegable con Reglamento, Playbook, Escenarios y Hoja de ayuda, y buscador de palabras.
- Partida local contra IA, partida en línea sin servidor (códigos WebRTC) y tutoriales.

## Para desarrolladores
- `engine/`: motor de reglas · `ai/`: IA y entrenamiento · `web/src/`: interfaz · `web/build.js`: genera `web/dist` (`cd web && node build.js`) · `rules/`: PDF · `data/`: datos extraídos del módulo VASSAL · `NOTES.md`: notas de desarrollo.

> Material de GMT Games (mapas, fichas, textos) usado con fines personales de digitalización; todos los derechos pertenecen a sus propietarios.
