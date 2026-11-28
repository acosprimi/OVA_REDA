# Sinú Quest V4 — Cambios (fundamentación pedagógica + trazador + Estación 7)

Versión 4.0.0 · sobre `main` (commit `fcae895`) · sin reconstruir el proyecto: se conservan React,
TypeScript, Vite, Three.js, la arquitectura, las seis estaciones y todas las funcionalidades operativas.

## 1 · Vagoneta trazadora de funciones (conducción real)
- **Núcleo puro**: `src/core/tracer.ts` (sin three.js). Traduce la posición REAL de la vagoneta
  (`Drv.s` sobre `Track`) a tiempo matemático (días 0..6) y altura (m) en los dos circuitos educativos:
  - Tramo de datos del circuito oficial (aproximación a la Estación 3): días repartidos uniformemente
    (`mt.dataRange`), altura desde los nodos con la escala vertical uniforme (`circuitY` inversa).
  - Circuito experimental de la Estación 4 (`startRide`): tramo interior del riel del modelo
    (sin los accesos de 7 m) y altura desde la matriz mundial del `DataCircuit` (posición + escala).
- **Trazado progresivo sincronizado**: `tracerStep` (función pura, probada) agrega muestras según la
  posición real, llena la tabla con los valores EXACTOS de los nodos al pasar cada día, clasifica los
  intervalos (▲ creciente / ▼ decreciente / ■ constante) y resuelve las predicciones en los puntos de
  control (días 2 y 5, tolerancia 0,051 m).
- **Visual 3D**: `src/world/tracerVisual.ts` — línea con colores por sentido de la variación
  (cian/naranja/ámbar), lápiz luminoso sobre la vagoneta, postes de día, anillos de predicción y
  banderines A/B. Se configura con una función `geo(día)` distinta por circuito (oficial y experimental).
- **Panel matemático del HUD**: `src/ui/TracerPanel.tsx` (montado en `Hud.tsx`, botón y tecla `T`):
  punto actual (día matemático, altura), distancia física (m del riel) y velocidad (km/h) claramente
  separadas del tiempo matemático; gráfica 2D interactiva (toque elige día, marcas A/B); tabla
  progresiva; tasas medias entre A/B; predicciones registradas; avance «Día ±1» (`game.driveToDay`,
  con `Drv.autoTarget` para paradas automáticas, ida y retroceso); recorrido automático opcional;
  ayuda escalonada; alternativa textual. En móviles se pliega sobre los controles sin cubrirlos.
- La inclinación física de la vagoneta NUNCA se usa como pendiente matemática; las tasas se calculan
  con los valores de los nodos. Conducción manual normal entre estaciones sin cambios.

## 2 · Estación 7 · Centro de modelación matemática (opcional y formativa)
- **Acceso**: portal dorado en el Observatorio (`world/stations/s6.ts`) y botón en el Hub del modo
  accesible 2D. Puerta: `canOpenS7` = estación 6 completa (informe entregado). No bloquea ni modifica
  la evaluación original; su progreso vive en `progress.s7` (independiente, migrado en `mergeProgress`).
- **Escena 3D**: `src/world/station7Scene.ts` — cámara circular futurista inspirada en Córdoba
  (cenefas ámbar tipo tejeduría zenú, anillos cian, niebla verde), riel del modelo por EVALUACIÓN
  DIRECTA de la función (96+ muestras, sin interpolaciones arbitrarias), nodos de datos cian, riel
  decorativo gris de referencia, pared holográfica (canvas), reguladores 3D que siguen los parámetros,
  vagoneta con recorrido animado (`runCart`) y soporte de movimiento reducido.
  Rieles diferenciados: gris = decorativo · cian = datos · ámbar = modelo (leyenda en pantalla).
  La geometría del riel se regenera solo con parámetros nuevos; los reguladores se bloquean mientras
  la vagoneta se desplaza.
- **Panel**: `src/ui/station7/Station7.tsx` + `ModelGraph.tsx` — cinco niveles progresivos
  (se desbloquean en orden), riel + gráfica + tabla + fórmula actualizados conjuntamente,
  mismos retos en modo accesible 2D (sin escena; recorrido simulado por pasos).
  - **N1 constante**: recorrido plano, altura inicial modificable, explicación de tasa 0.
  - **N2 lineal/afín**: ejemplo h(x) = 0,30x + 2,00 (días 0–6; 2,00…3,80 m), pendiente y altura
    inicial con reguladores; desafíos inversos desde descripciones verbales (ascenso y descenso).
  - **N3 por tramos**: los siete registros simulados (2,4; 2,8; 3,3; 3,0; 3,6; 3,2; 2,7 m),
    selección de intervalos con su tasa, cursor de interpolación; enseñanza explícita de que los
    valores intermedios son interpolaciones, no registros.
  - **N4 cuadrática**: ejemplo h(x) = −0,10x² + 0,60x + 2,00 (valores y tasas del enunciado,
    vértice (3; 2,90)); a, b, c independientes en rangos seguros (a incluye 0 → caso degenerado
    lineal); concavidad, máximos/mínimos en el dominio, vértice, simetría (espejo), intervalos de
    crecimiento/decrecimiento, variación de pendientes, tangente (pendiente instantánea) vs tasas
    medias (en el vértice: tangente 0, tasas vecinas ±0,10 m/día).
  - **N5 modelación crítica**: superposición datos/modelo, ajuste manual o por mínimos cuadrados
    (lineal y cuadrático, calculados por código y verificados matemáticamente en las pruebas),
    errores por día y MAE, comparación honesta (más parámetros ≠ mejor), descripción/interpolación/
    extrapolación (h(9) = −0,60 m como contraejemplo físico), pregunta por información adicional
    para predecir el río real. Datos simulados, interpolaciones y modelos siempre rotulados.
- **Datos**: `src/data/modeling.ts` (retos, rangos, comprobadores puros compartidos 3D/2D).

## 3 · Interacción y metodología pedagógica
- Cada desafío sigue **Predecir → Observar → Explicar → Aplicar**: la predicción se registra sin
  revelar el resultado; se permite fallar; la contrastación llega con el experimento; las explicaciones
  abiertas se guardan como evidencia (nunca se puntúan por longitud o palabras clave).
- Los instrumentos responden a las decisiones: reguladores 3D (Estación 7), válvulas y ruedas del
  laboratorio (sin cambios), trazador y anillos de predicción en el riel real.
- **SINU-01 mediador**: `src/core/tutor.ts` + `src/ui/TutorHelp.tsx` — ayuda escalonada
  (1 pregunta orientadora → 2 pista conceptual → 3 ejemplo guiado con OTROS números); el nivel 3
  exige un fallo o dos solicitudes; `adaptNudge` refuerza según el patrón de error (signo, división,
  unidades, predicción). Voz + subtítulos integrados con el sistema existente.
- **Estaciones existentes reforzadas** (sin eliminar actividades):
  - Etiquetas de tipo de actividad en cada panel (`components.tsx`): Diagnóstico / Enseñanza /
    Construcción guiada / Práctica / Experimentación / Aplicación / Evaluación / Profundización.
  - Estación 4: registro de experimentos (`progress.expLog`) con predicción, valores modificados,
    resultado y nota del estudiante; listado consultable en el panel.
  - Estación 1 sigue siendo diagnóstico antes de enseñar (puerta `canOpenPanel` intacta);
    la Estación 7 no interfiere con la comparación inicial/final.

## 4 · Evaluación de la argumentación
- `src/ui/Rubric.tsx`: 4 criterios (exactitud de la afirmación, pertinencia de la evidencia,
  coherencia de la explicación, reconocimiento de límites) × niveles 0/1/2, con descriptores.
- Autoevaluación guardada en `progress.report.rubricSelf`; la evidencia descargable
  (`buildTeacherTextBase` en `S6x.tsx`) incluye la rúbrica con plantilla para revisión docente.
- La aplicación NO califica respuestas libres: los niveles los asigna una persona.

## 5 · Exactitud matemática y arquitectura
- Nuevo módulo independiente `src/data/functions.ts` (evaluación directa, `slopeAt`, tasas medias,
  vértice/simetría, extremos en dominio con vértice fuera/dentro, intervalos, interpolación por tramos,
  mínimos cuadrados lineal 2×2 y cuadrático 3×3 por Cramer con detección de degeneración, errores/MAE,
  redondeo SOLO para presentación).
- Los registros oficiales siguen en centímetros enteros e inmutables; el trazador y la Estación 7
  trabajan en metros con precisión completa y redondean al mostrar.
- Escalas horizontales/verticales coherentes (el trazador invierte `circuitY`; la escena 7 documenta
  sus escalas). Las curvas cuadráticas se generan evaluando la función (riel: 96 muestras; gráfica:
  paso 0,08 días).
- Estado: `progress.expLog`, `progress.s7`, `report.rubricSelf` con migración en `mergeProgress`
  (partidas V1–V3 se abren sin pérdida).

## 6 · Accesibilidad y rendimiento
- Estación 7 completa en modo accesible 2D (sin canvas 3D: gráfica SVG, tabla, fórmula, reguladores
  y mismos retos con recorrido simulado); trazador visible igualmente (el panel es 2D).
- Teclado: `T` panel del trazador, `A`/`B` marcas, deslizadores nativos, Escape cierra, radios y
  botones con roles/aria-live; alternativas textuales de gráficas y tablas; controles táctiles
  (panel plegable que no cubre la conducción); movimiento reducido respetado (cortes de cámara,
  recorrido instantáneo en la escena 7).
- Memoria: el trazador limita muestras (800, recorte a 700) y `unloadTracerSamples` libera la pista
  al salir del circuito; la escena 7 destruye renderer/geometrías al cerrar el panel; la carga
  progresiva y los modos gráficos no se tocan. Sin dependencias externas nuevas.

## 7 · Correcciones técnicas
- `public/sw.js`: reescrito — navegación **network-first** con respaldo offline, **versionado
  automático por compilación** (caché `sinuquest-app-<hash256(index.html)>`, purga de compilaciones
  anteriores en activación y al guardar), stale-while-revalidate para el resto, sin interceptar `sw.js`.
- Registro del SW (`App.tsx`): solo `import.meta.env.PROD` + evento `load` → sin interferencias en
  desarrollo (HMR). Compatible con Vercel (`vercel.json` sin cambios necesarios) y GitHub Pages;
  LocalStorage intacto.
- `public/metadata.json`: versión 4.0.0, descripción, objetivos, palabras clave e indicadores nuevos.
- `package.json` (vía `npm pkg set`): nombre real `sinu-quest-la-ruta-de-los-datos`, versión 4.0.0,
  scripts `test` (todas las suites), `typecheck` (`tsc --noEmit`) y `check`.
- GitHub Actions (`deploy.yml`): `npm run typecheck` + `npm test` (todas las pruebas, incluidas las
  nuevas) antes de compilar y publicar.
- `src/vite-env.d.ts`: tipos de Vite para `import.meta.env`.

## 8 · Pruebas (todas ejecutadas y superadas en esta entrega)
- `tests/functions.test.ts` (12): constantes/lineales/cuadráticas, tasas medias, vértice y simetría,
  a = 0 (evaluación y ajuste degenerado), máximos/mínimos dentro del dominio (vértice interior y
  exterior), intervalos, interpolación por tramos, errores/MAE, mínimos cuadrados (recuperación exacta
  de la parábola y ortogonalidad de residuos con ruido), pendiente instantánea ≠ tasa media, formato.
- `tests/v4.test.ts` (8): sincronización del trazador (tabla por nodos exactos, intervalos,
  predicciones acertada/fallida, distancia física), marcas A/B y tasa media, inmutabilidad de los
  datos originales, valores/ajustes de la Estación 7 verificados, progreso de la Estación 7
  independiente del informe, migración de partidas antiguas y nuevas, puertas (diagnóstico primero,
  Estación 7 tras el recorrido principal, sin efectos laterales), actividades accesibles sin DOM.
- Suites anteriores sin regresión: math (10), world (10), game (4), v2 (17, ajustada la prueba de
  alcanzabilidad por el nuevo portal), ui (5), v3 (9). Total: 75 comprobaciones `ok`.
- `npm run build` ✓ (dist/index.html autocontenido, ~1,18 MB / 342 KB gzip).

## 9 · Archivos nuevos / modificados
- **Nuevos**: `src/data/functions.ts`, `src/data/modeling.ts`, `src/core/tracer.ts`, `src/core/tutor.ts`,
  `src/world/tracerVisual.ts`, `src/world/station7Scene.ts`, `src/ui/TracerPanel.tsx`,
  `src/ui/TutorHelp.tsx`, `src/ui/Rubric.tsx`, `src/ui/station7/Station7.tsx`,
  `src/ui/station7/ModelGraph.tsx`, `src/vite-env.d.ts`, `tests/functions.test.ts`, `tests/v4.test.ts`,
  `tests/run-all.ts`, `CAMBIOS_V4.md`.
- **Modificados**: `src/game/game.ts` (tracerTick, driveToDay, autoTarget, rideMap), `src/game/hud.ts`
  (tracerOn), `src/ui/Hud.tsx`, `src/core/state.ts` (s7/expLog/rubricSelf/canOpenS7/migración),
  `src/core/narration.ts` (intro s7), `src/world/stations/s6.ts` (portal), `src/ui/Screens.tsx` (Hub),
  `src/ui/components.tsx` (etiquetas de tipo de actividad), `src/ui/activities/S4.tsx` (expLog),
  `src/ui/activities/S6x.tsx` (rúbrica), `src/App.tsx` (panel s7, SW en producción), `public/sw.js`,
  `public/metadata.json`, `package.json`, `.github/workflows/deploy.yml`, `README.md`.
- El informe académico del estudiante NO se reescribió: se amplió la evidencia descargable con la
  rúbrica (plantilla 0/1/2 por criterio) manteniendo todo lo existente.
