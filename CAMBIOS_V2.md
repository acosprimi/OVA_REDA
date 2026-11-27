# CAMBIOS V2 — Sinú Quest: La ruta de los datos

Rama de trabajo: `develop-v2` (commits locales; no se modificó `main` y no se hizo *push*: el entorno no tiene credenciales).
Todo lo que figura como «verificado» fue **ejecutado en este entorno** (Node + jsdom, sin navegador ni GPU). Lo demás se declara como pendiente en la sección 6.

## 1. Archivos

**Nuevos**
`src/world/hero.ts` (personaje) · `src/world/companion.ts` (SINU-01) · `src/audio/voice.ts` (voz/cola/subtítulos) · `src/engine/nav.ts` (A*) · `src/world/route.ts` (ruta luminosa) · `src/core/adaptive.ts` (asistencia adaptativa) · `src/core/narration.ts` (guion y tutorial) · `src/data/assessment.ts` (diagnóstico/verificación derivados de los datos) · `src/data/selfcheck.ts` (autoverificación matemática) · `src/ui/Voice.tsx` · `src/ui/activities/Diag.tsx` · `src/ui/activities/S6x.tsx` · `tests/v2.test.ts` · `tests/ui.test.tsx` · `public/metadata.json` · `CAMBIOS_V2.md`

**Modificados**
`src/world/models.ts` (solo vagoneta + reexportaciones) · `src/game/game.ts` (introducción, ruta, tutorial, dron contextual, animación de subida) · `src/game/hud.ts` · `src/core/state.ts` (voz, campos nuevos, evaluación, migración V1, diario derivado) · `src/data/riverData.ts` (derivados y referencias) · `src/world/layout.ts` · `src/world/stations/s1.ts` y `s6.ts` (nuevos instrumentos) · `src/engine/input.ts` · `src/ui/Hud.tsx`, `Screens.tsx`, `components.tsx`, `activities/S4.tsx`, `activities/S6.tsx`, `App.tsx` · `public/sw.js` · `index.html` · `tests/game.test.ts`, `tests/world.test.ts` (adaptados al nuevo flujo) · `README.md`, `.github/workflows/deploy.yml`, `.gitignore`. Dependencia de desarrollo añadida: `jsdom` (solo pruebas).

## 2. Funcionalidades añadidas

1. **Personaje** procedural articulado (cadera, torso, cuello, hombro-codo-mano, cadera-rodilla-tobillo-pie): rostro con ojos que parpadean, cabello, sombrero vueltiao con bandas y rombos, camisa de exploración, chaleco con bolsillos, pañuelo, credencial, cinturón, mochila con antena/muestras/cantimplora, botas. Animaciones: reposo (respiración, cambio de apoyo, miradas), caminar, correr (contrarrotación de torso, pie plano/despegue), giro en el sitio, sentarse y **subir a la vagoneta** (paso alto + asiento). Compatible con 1ª/3ª persona; controles y colisiones sin cambios.
2. **SINU-01**: nueva carcasa, pantalla facial con 9 expresiones (neutra, feliz, hablar con boca animada, escanear, pensar, dormido, celebrar, mirar, asombro), anillo y antena de estado, turbinas, **señalador láser**. Estados: flotación, seguimiento con inclinación, guía (se adelanta por la ruta), señalar, escaneo, espera (mira alrededor/duerme), pensar con un panel abierto, celebrar. **No atraviesa** al personaje ni colliders (verificado en simulación).
3. **Voz** (Web Speech API): selección de voz es-CO > es-419 > es-MX > es-US…, preferencia por voces locales sin conexión, división en frases (evita el corte de Chrome), cola con prioridades 0–3, temas que cancelan lo obsoleto, antirrepetición con enfriamiento, omitir, repetir, silencio, volumen propio, **subtítulos sincronizados** (eventos `boundary` o reloj estimado), texto completo para lectores de pantalla y modo solo-subtítulos si no hay voz. Cubre bienvenida, intro, misión, tutorial, objetivos, llegada a estaciones, conceptos (al abrir cada panel), retroalimentación, pistas, errores, finalización y resultados.
4. **Rutas luminosas**: cuadrícula de navegación sobre los *mismos colliders* inflados + A* de 8 vecinos + cuerda tensada; cinta cian con flechas animadas, línea central, marcador (anillo, haz, cono, rótulo), nombre y **distancia por el camino**, recálculo al desviarse (>2,6 m), botón «Camino»/tecla R, desaparece o pasa al siguiente objetivo al completarse. En conducción: cinta sobre los rieles y baliza en la estación.
5. **Introducción cinematográfica** en el motor 3D (panorámica del río → base → registros → activación de SINU-01 → misión → control). Omitible (botón/Esc), no se repite al continuar partidas (incluidas las de la V1), cortes directos con «movimiento reducido».
6. **Tutorial** de 9 pasos reconocidos por acciones reales (caminar, correr, mirar, cámara, seguir la ruta, usar instrumento, diario, subir a la vagoneta, acelerar y frenar), textos distintos para teclado y táctil.
7. **Diagnóstico inicial** (Terminal de diagnóstico, Base Sinú): comparar dos depósitos con una marca de diferencia manipulable, ubicar un registro arrastrando un punto en la gráfica, tocar el tramo de mayor disminución, elegir evidencia en la gráfica y una conclusión. Primera respuesta registrada **antes** de mostrar explicaciones; no se califica; alternativas por teclado y botones.
8. **Asistencia adaptativa** local: niveles por 8 habilidades (coordenadas, comparación, extremos, aumentos/disminuciones, diferencias, tasas, tendencias, argumentación) a partir del diagnóstico y de errores/pistas; ejemplos y demostraciones extra si hace falta, ninguna explicación repetida si ya domina; sin lenguaje clínico.
9. **Verificación final equivalente** (Observatorio): mismos 4 retos con otra serie simulada; comparación pre/post por habilidad.
10. **Informe argumentado**: elige evidencias derivadas de los datos, redacta con sus palabras, autoevaluación con casillas y guía de revisión para el docente; copiar/descargar `.txt`. **El texto no se evalúa automáticamente.**
11. **Evaluación corregida**: separa diagnóstico, precisión al primer intento (actividades cerradas sin error previo), completadas, reintentos, pistas, verificación final y aspectos por reforzar. Se eliminaron el porcentaje de «desempeño» y los rangos predeterminados. No depende de tiempo ni de la conducción.
12. **Matemática reutilizable**: `weekSummary`, `claimRefutation`, diario derivado (entradas j6, j9, j10), tareas generadas de los datos; **autoverificación** (38 comprobaciones): extremos y empates, variaciones, rango, incremento neto, tasas, intervalos constantes, formatos, separación oficial/experimental, coherencia pregunta-respuesta, experimentos alcanzables y geometría del riel (se comprueba sobre los puntos reales de la vía principal).
13. **Misceláneo**: nuevos instrumentos 3D (terminal de diagnóstico con dos depósitos; mesa de informe y consola de verificación en el Observatorio), mapa/Hub/HUD actualizados, ajustes de voz, `metadata.json`, PWA `sinuquest-v2`.

## 3. Problemas corregidos

* El botón «Recorrer circuito modificado» del modo accesible 2D dependía de un motor 3D inexistente: ahora se sustituye por una explicación equivalente en texto.
* `user-scalable=no` en el *viewport* impedía el zoom (accesibilidad): eliminado.
* El HUD mostraba un «Desempeño %» que confundía aciertos con dominio: sustituido por indicadores separados.
* Cambiar de panel de diagnóstico a verificación conservaba estado de React entre fases: se añadieron `key`.
* Textos del diario con números fijos (+0,6 m, 1,2 m…) ahora derivan de los datos.

## 4. Recursos incorporados y licencias

Ningún recurso de terceros: todo se genera por código. Código y modelos procedurales: MIT. Contenidos educativos: CC BY-NC-SA 4.0. Tipografías: del sistema. Sonidos: síntesis Web Audio (sin archivos). La voz no se distribuye (voces del dispositivo). Detalle en `README.md` y `public/metadata.json`. Nueva dependencia de desarrollo: `jsdom` (MIT).

## 5. Pruebas ejecutadas (resultados reales de este entorno)

| Comando | Resultado |
|---|---|
| `npm ci` | Correcto, 0 vulnerabilidades (antes de añadir `jsdom`) |
| `npx tsc --noEmit` | Sin errores |
| `npm run build` | Correcto: `dist/index.html` autocontenido (~1,05 MB, ~297 kB gzip) + `sw.js`, `manifest.webmanifest`, `icon.svg`, `metadata.json` |
| `npx tsx tests/math.test.ts` | 10 pruebas superadas |
| `npx tsx tests/world.test.ts` | Superada (terreno, vía, circuito, modelos, 6 estaciones en alto/ligero, brazos, evaluación) |
| `npx tsx tests/game.test.ts` | Superada (adaptada: ahora empieza en `intro`) |
| `npx tsx tests/v2.test.ts` | Superada (15 bloques): autoverificación matemática (38 comprobaciones, geometría del riel real y rechazo de un riel con sobreimpulso); voz (cola, prioridades, antirrepetición, temas, omitir, repetir, silencio, selección de voz, sin `speechSynthesis`); A* (rodeo de un muro, ruta imposible); diagnóstico y adaptación; evaluación pre/post; persistencia y migración V1; intro; tutorial completo; ruta (objetivo, distancia, obstáculos, recálculo, actualización); dron (distancia y sólidos); alcance A* a todos los instrumentos de las 6 estaciones; modos alto/ligero |
| `npx tsx tests/ui.test.tsx` (jsdom) | Superada: diagnóstico interactivo, verificación final, informe argumentado, informe/ajustes/Hub, subtítulos/omitir/intro/HUD |

## 6. Limitaciones reales pendientes

* **Sin verificación visual ni en dispositivos**: no hay navegador ni GPU en este entorno. El personaje, SINU-01, la cinta luminosa, la cinemática y el diseño de los paneles **no se inspeccionaron visualmente**; los colores, proporciones y legibilidad pueden requerir ajustes. No se midieron FPS, ni orientación vertical/horizontal, ni controles táctiles con dedos reales (los botones nuevos usan ≥44 px).
* **Voz**: solo Web Speech API (no hay herramienta de TTS local para pregenerar audios). La calidad y existencia de voces en español dependen del dispositivo; **no se probó con audio real** en Chrome/Firefox/Safari/Android/iOS. Sin voces hay subtítulos (comportamiento probado en Node).
* **Personaje en GLB/glTF**: no se integró un GLB externo (no se pudo verificar una licencia compatible desde aquí); se implementó el modelo procedural articulado descrito arriba.
* **Rediseño de actividades de las estaciones 2–5**: **no se rehicieron** en profundidad. Se mantuvieron sus mecánicas (brazos IK, escáner, laboratorio, 5 mecanismos) y se les añadieron voz, presentación contextual, pistas adaptativas, retroalimentación hablada y ruta; **pendientes**: construir la gráfica del taller por interacción directa 3D, comparación de pendientes y ejemplos «variación total vs. tasa media» dentro del escáner, mejora visual de depósitos/válvulas, rediseño diferenciado de los 5 desafíos y mejora del modelo de la vagoneta.
* La estación 6 sí incorpora selección de evidencias, redacción propia, autoevaluación y verificación final.
* **PWA/offline**: `sw.js` actualizado (`sinuquest-v2`, incluye `metadata.json`) pero **no probado** con red desconectada en un navegador. `file://` **no está comprobado** ni garantizado; usar HTTP(S)/localhost.
* **Referencias curriculares**: la de los Estándares (MEN, 2006) se comprobó (URL oficial, PDF con el título correcto). La de los DBA v2 apunta a un PDF oficial del MEN, pero **no se verificó qué DBA de grado décimo contiene**; confirmar manualmente.
* La asistencia adaptativa es heurística (reglas), con dos tareas por habilidad como máximo: no es una medición psicométrica.
* Texto del informe: la calidad no se evalúa (decisión pedagógica); se entrega al docente como evidencia.
* Git: commits locales en `develop-v2`; no se hizo `push`.
