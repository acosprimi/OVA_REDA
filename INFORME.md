# Informe de funcionalidades y pruebas — Sinú Quest

## 1. Funcionalidades implementadas
- **Motor 3D real (three.js)**: terreno con río sinuoso (shader animado), sabana con ceibas, palmas, árboles, arbustos y pastos instanciados, chigüiros y aves, cielo atmosférico, niebla, sombras (modo alto).
- **Modelos procedurales**: investigador articulado (sombrero vueltiao estilizado; animaciones reposo/caminar/correr/sentado), vagoneta futurista con 4 ruedas giratorias, dron SINU-01 (rotores, escaneo, celebración, habla), brazos robóticos con cinemática inversa, grúa pórtico, pistones, depósitos, consolas, puentes con cerchas, paneles solares, sensores.
- **Sistema ferroviario**: trayectoria por longitud de arco, aceleración gradual, frenado, retroceso controlado (hasta la estación de origen), inclinación por pendiente y curvatura, frenado automático al llegar, bloqueo ante estaciones incompletas, indicadores de velocidad, distancia, progreso del tramo. Rieles **decorativos** (acero/cian) diferenciados de los **rieles de datos** (ámbar) con separación horizontal constante (9 u) y escala vertical uniforme (6 u/m), tramos rectos sin interpolación.
- **Exploración a pie**: movimiento omnidireccional, carrera, colisiones, límites, interacciones contextuales, subir/bajar de la vagoneta, cámaras 1ª/3ª con evasión de obstáculos.
- **Controles**: teclado/ratón y táctiles (joystick, deslizar, botones contextuales, acelerar/frenar/automático); las consolas abiertas bloquean el movimiento.
- **Seis estaciones** con actividades interactivas y consecuencias visibles (brazos que ensamblan, compuertas, escáner que resalta tramos, depósitos y circuito que cambian en vivo, 5 mecanismos de calibración, faro final).
- **Evaluación real**: exactitud por comprobación (aciertos/total), reintentos, pistas, primer intento, habilidades, aspectos por reforzar, 8 medallas, rango. Nada predeterminado ni aleatorio; no depende de tiempo ni velocidad.
- **Gamificación**: bloqueo/desbloqueo progresivo, misiones en HUD, diario científico, mapa de expedición (con viaje a estaciones completadas para repetirlas), guardado automático (LocalStorage), nueva expedición.
- **UI**: inicio, carga con progreso real, tutorial interactivo, HUD de conducción/exploración, pausa, ajustes (calidad, 3 buses de audio, sensibilidad, movimiento reducido, texto grande), créditos, informe, modo accesible 2D.
- **Audio sintetizado** (Web Audio) iniciado solo tras una interacción del usuario.
- **Rendimiento**: modo alto/ligero/automático, cambio en caliente, resolución dinámica, aviso/cambio automático ante FPS bajo, pausa al ocultar la pestaña, carga y liberación de zonas.
- **Offline/PWA**: sin dependencias remotas; `manifest.webmanifest` + `sw.js`.

## 2. Pruebas ejecutadas (en este entorno)
| Prueba | Resultado |
|---|---|
| `npm run build` y `tsc --noEmit` | Sin errores |
| `tests/math.test.ts` (10 pruebas): variaciones, máximo/mínimo, rango, neta, conteos, formato es-CO, parseo decimal, tasas (0,45 y −0,1 m/día), validadores de los 5 experimentos, inmutabilidad de datos oficiales | Superadas |
| `tests/world.test.ts`: terreno/río (2 calidades), vía (paradas alineadas con las estaciones, separación horizontal constante, escala vertical exacta, sin máximos/mínimos inventados), circuito dinámico, modelos, construcción-animación-liberación de las 6 estaciones y vegetación (2 calidades), brazos robóticos ensamblando solo los puntos correctos, evaluación, desbloqueo progresivo, guardado y reinicio | Superadas |
| `tests/game.test.ts` (lógica real del juego con renderer simulado): progreso de carga monótono, carga progresiva de zonas, caminar, límites, colisión con maquinaria, prompt contextual, panel bloquea movimiento, cambio de cámara, no subir con estación incompleta, aceleración con límite, frenado automático, retroceso controlado, nunca rebasa estación bloqueada, circuito recorrido con HUD sincronizado, descenso, cambio de calidad en caliente, viaje, pausa | Superadas |
| Navegador real (Chromium headless con SwiftShader): menú, carga, render 3D de las 6 estaciones, conducción con HUD, pausa, modo accesible 2D en 390×780 | Renderizado correcto, sin errores de consola |
| Corrección encontrada con las pruebas | Cámara sobre el techo de la vagoneta (ahora la vagoneta es obstáculo); materiales metálicos oscuros; brazos con coordenadas locales/globales mezcladas |

## 3. Pruebas NO realizadas / limitaciones reales
- **No se midieron FPS en celulares reales**: no se afirma el objetivo de 30 FPS; se incluyen modo ligero, resolución dinámica y detección de bajo rendimiento, pero no están validados en hardware móvil.
- **Audio**: no hay dispositivo de sonido en el entorno; la síntesis está implementada pero no se escuchó. Mezcla y volúmenes pueden requerir ajuste.
- **Controles táctiles y bloqueo de puntero** probados solo por revisión de código y en viewport móvil, no con dedos/ratón reales. Las actividades en modo accesible 2D se verificaron visualmente solo en parte (consola de coordenadas).
- **Service worker / instalación PWA offline**: implementado pero no verificado en un navegador con red desconectada. Requiere HTTPS o localhost.
- Las actividades de las estaciones 3–6 se probaron a nivel de lógica y construcción (módulos y tests), no se recorrió cada panel manualmente en el navegador.
- El 3D usa geometría low-poly procedural: no hay modelos glTF ni texturas fotográficas.
- La vagoneta de pruebas del laboratorio es a escala 0,35 y automáticamente limita su velocidad; la vagoneta principal no se controla con volante físico (control longitudinal).
- Las referencias educativas (MEN) se citan de forma general; verificar edición y URL oficial.
