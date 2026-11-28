# CAMBIOS V4 · Sinú Quest: La ruta de los datos

Trabajo sobre `main` (commit base `fcae895`, «Configurar despliegue en Vercel»). Se conservaron React, TypeScript, Vite, Three.js, la arquitectura, las seis estaciones, el personaje, los escenarios, el motor, la voz/subtítulos de SINU-01, el informe descargable y todas las funcionalidades. Nada se reconstruyó.

> **Datos simulados.** Los siete registros del río (2,4; 2,8; 3,3; 3,0; 3,6; 3,2; 2,7 m) son simulados y se conservan en **centímetros enteros** (`OFFICIAL_CM`). Las funciones y los ajustes de la V4 son modelos matemáticos, no registros del río.

## 1. Vagoneta trazadora de funciones (estaciones 3 y 4, conducción real)

| Requisito | Dónde |
|---|---|
| Trazado progresivo sincronizado con la posición real | `game.ts → updateDriving`: `day = dayFromWorldX(x)` (circuito oficial) o `dayFromLocalX` (circuitos de pruebas). **No** usa la inclinación física ni la longitud de arco. |
| Gráfica 2D interactiva, coordenadas, tabla progresiva | `src/ui/Tracer.tsx` (`TraceGraph`, `TracerTabs`) |
| Intervalos crecientes/decrecientes/constantes (▲ verde · ▼ naranja · ＝ azul) | `src/data/tracer.ts` (`intervalsOf`, `trendSummary`) + color, símbolo y texto |
| Tasas medias, marcadores A/B | pestaña **A/B**; `abAnalysis` |
| Puntos de control con predicciones y desafíos | `buildCheckpoints` (dirección del siguiente tramo y tasa media con distractores didácticos: variación sin dividir) |
| Avance por días y recorrido automático opcional | `game.tracerStep()`, `game.tracerAuto()`; meta de posición `Drv.goalS` reutilizando el frenado automático existente. El automático se detiene en cada punto de control hasta registrar la predicción; frenar lo cancela. Teclas **N** (día), **T** (automático), **G** (ocultar). |
| Conducción manual normal | Intacta: el trazador no limita ni sustituye W/S, auto ni los bloqueos de estación. |
| Distancia física ≠ velocidad ≠ tiempo matemático | El HUD muestra por separado **⏱ día**, **🚃 km/h** y **📏 m recorridos por el riel**; `TIME_NOTE` lo explica. |
| Rieles diferenciados | decorativo (vía principal) · **de datos** ámbar con nodos · **de modelo** violeta con marcas de día (`src/world/fnrail.ts`). |
| Memoria | El plan del trazador (`mech 'tracer'`) existe solo mientras se está en el circuito o en un recorrido de pruebas; se libera al salir. |

## 2. Estación 7 opcional · Centro de modelación matemática

3D (`src/world/stations/s7.ts`), plataforma elevada al este del Observatorio con portal de ida y vuelta (aparece al completar las seis estaciones; también desde el Mapa y el modo accesible). **No** forma parte de `ST`, de `STATION_ITEMS`, de `GRADED` ni de las medallas: la vía principal, las paradas y la evaluación original no cambian (`ST7`, `stDef`, `ST_ALL` en `layout.ts`).

Desafíos (`src/data/station7.ts`, `src/ui/activities/S7.tsx`), todos con **Predecir → Observar → Explicar → Aplicar**:

1. **Constante**: altura inicial modificable; explicar por qué la tasa es 0; construir un riel a 3,20 m.
2. **Lineal** `h(x) = 0,30x + 2,00` (días 0–6; 2,00; 2,30; 2,60; 2,90; 3,20; 3,50; 3,80): pendiente y altura inicial con reguladores; riel, gráfica, tabla y fórmula cambian juntos; **desafíos inversos** desde descripciones verbales (sube 0,40 desde 1,50; baja 0,30 desde 4,20).
3. **Por tramos** con los siete registros: segmentos lineales, los valores intermedios se rotulan **INTERPOLACIÓN** (no registro), selección de intervalos y tasas.
4. **Cuadrática** `h(x) = −0,10x² + 0,60x + 2,00` (2,00; 2,50; 2,80; 2,90; 2,80; 2,50; 2,00; tasas +0,50…−0,50; vértice (3; 2,90)): a, b, c **independientes**; concavidad, máximos/mínimos en el dominio, vértice, simetría, intervalos y variación de pendientes. **Tasa media (secante) ≠ pendiente instantánea (tangente)**: en el vértice h′ = 0 pero los intervalos vecinos valen +0,10 y −0,10.
5. **Modelación crítica**: superposición de datos simulados, rectas y parábolas; error por día y **error absoluto medio**; ajustes de referencia por mínimos cuadrados **calculados por código** y verificados (ecuaciones normales, optimalidad, valores exactos 1/14 y 39/14; −3/35, 41/70 y 33/14); clasificación descripción/interpolación/extrapolación; información adicional necesaria para predecir el río real. El texto no sugiere que la cuadrática sea mejor por tener más parámetros (hay una prueba con una parábola peor que la recta).

Instrumentos 3D que responden a las decisiones: mandos a, b, c (giran y muestran su valor; pastillas +/− manipulables con el panel abierto), riel violeta que se redibuja, barras de error por día, vértice y eje de simetría, secante entre A y B, vagoneta trazadora de la mesa. **La geometría del riel no cambia mientras la vagoneta circula** (`mech s7.riding` bloquea los mandos y el escenario no reescribe el riel; el recorrido usa una instantánea).

Escala coherente: 9 u/día y 6 u/m en **todos** los rieles (`RAIL`; una prueba la compara con `CIRCUIT`). Como a, b y c son independientes, la maqueta se reescala **uniformemente** (`fitScale`) para que quepa cualquier combinación sin recortar la curva. Las curvas salen de **evaluación directa** de la función (se incluye el vértice exacto); no hay interpolaciones arbitrarias.

## 3. SINU-01 como mediador (`src/core/mediator.ts`)

Ayuda escalonada: **preguntas → pista conceptual → ejemplo guiado distinto** del ejercicio actual. El ejemplo no se ofrece mientras no haya un intento; la pregunta inicial y el refuerzo se adaptan a la etiqueta de dificultad más frecuente (signo, tiempo, tasa vs. valor, pendiente instantánea, interpolación, extrapolación…). Explica relaciones tabla–gráfica–fórmula–pendiente–parámetro. Usa el sistema de voz/subtítulos existente (`say`).

## 4. Estaciones 1–6

Sin eliminar actividades: etiquetas de tipo (**diagnóstico, enseñanza, práctica, aplicación, evaluación, profundización**) en cada panel y en el HUD (`src/data/pedagogy.ts`); en la Estación 4, **bitácora del laboratorio** (predicción, valores modificados, resultado, explicación del estudiante; `progress.s4Log`); en el Hub/Mapa, «✓» (primer intento, sin ayuda) distinto de «✓↻» (tras reintentos o pistas). Estación 3: trazador en la conducción real y, en el panel del escáner, tabla/tramos/retos. Estación 6: rúbrica.

## 5. Rúbrica (0 · 1 · 2) y estación 7 formativa

Cuatro criterios: exactitud de la afirmación, pertinencia de la evidencia, coherencia de la explicación y reconocimiento de límites. Se completa a mano (docente o autoevaluación); **no** se calcula por longitud ni palabras (hay una prueba). Está en la Mesa de informe (`progress.report.rubric`), en el nivel 5 (`progress.s7.rubric`) y en el informe descargable, que no reescribe el texto del estudiante.

## 6. Estado y migración

`Progress` incorpora `schema` (4), `s7`, `tracer`, `s4Log` y `report.rubric`; `mergeProgress` completa lo que falte y valida la rúbrica sin perder nada de partidas V1–V3 (clave `sinuquest.v1` y `version: 1` sin cambios). La estación 7 usa `patchS7`, que solo toca `progress.s7`.

## 7. Accesibilidad y rendimiento

Todo está en el modo accesible 2D (Hub con la estación 7, paneles con tablas, gráfica con `aria-label`, representación textual, controles deslizantes y botones con etiqueta, objetivos táctiles ≥ 40 px). El trazador sin vehículo (`TracerSim`) funciona con teclado y táctil. El panel del HUD se pliega y en móviles ocupa ≤ 66 % del ancho en la parte superior derecha, sin cubrir la conducción ni los controles. La zona 7 se carga solo cuando está disponible; se conservan la carga progresiva y los modos gráficos. Sin dependencias nuevas.

## 8. Correcciones técnicas

- **`public/sw.js`**: red primero para navegación, respaldo sin conexión (copia, `index.html` o página de aviso), caché `sinuquest-<huella>` versionada **por compilación** (`scripts/stamp-sw.mjs`, script `postbuild`), limpieza de cachés anteriores.
- **Registro del SW** (`App.tsx`): solo en producción; en desarrollo se desregistra y se borran las cachés `sinuquest*`. Declaración `src/vite-env.d.ts`.
- **Vercel / GitHub Pages**: el SW se registra con ruta relativa (`sw.js`); CI compila con `--base=./`; `vercel.json` ya excluye `sw.js` de la caché del navegador.
- **LocalStorage** conservado (claves y versión sin cambios).
- **`metadata.json`** 4.0.0 con funcionalidades; **`package.json`**: nombre `sinu-quest-la-ruta-de-los-datos`, versión 4.0.0 y scripts `typecheck`, `test`, `check`, `postbuild`.
- **GitHub Actions**: `deploy.yml` ejecuta tipos, **todas** las pruebas y compila; `ci.yml` para ramas y PR.
- **README** actualizado.

## 9. Pruebas

`npm test` encadena: `math`, `world`, `game`, `v2`, `v3`, `ui` (existentes) y las nuevas `functions` (constantes, lineales, cuadráticas, tasas medias, vértices, simetría, a = 0, extremos en el dominio, errores de modelación, mínimos cuadrados, escala), `tracer` (sincronización día–posición real a alta velocidad, parada exacta en cada día, recorrido automático con puntos de control, circuito experimental con riel inmutable y plan liberado) y `station7` (progreso independiente, inmutabilidad de datos, migración de partidas anteriores, ciclo predecir→aplicar sin respuestas anticipadas, ayuda escalonada, rúbrica no automática, modo accesible y trazador sin vehículo).

Resultados obtenidos en el entorno de entrega: ver el informe de la entrega (se ejecutaron `npm run typecheck`, `npm test` y `npm run build`).

## 10. Limitaciones conocidas (sin inventar resultados)

- Las pruebas 3D se ejecutan **sin GPU** (renderizador simulado): validan lógica, geometría y sincronización, no el aspecto visual ni el rendimiento en dispositivos reales. La apariencia de la estación 7 (rieles violeta, mandos, barras de error) y el panel en móviles **no se revisaron visualmente en un navegador**.
- La voz usa las voces del dispositivo; no se probó con voces reales.
- El push a GitHub no se realizó desde el entorno de trabajo: el código está en el ZIP entregado.
- Los textos de ayuda y los umbrales del nivel 5 (EAM ≤ 0,30 m con recta; < 0,20 m con parábola) son decisiones didácticas: la recta de referencia tiene EAM ≈ 0,27 m y la parábola de referencia ≈ 0,14 m (calculados por código).
