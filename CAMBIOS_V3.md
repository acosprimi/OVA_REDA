# CAMBIOS V3 — Sinú Quest: La ruta de los datos

Base: rama `main` del repositorio (commit `3afa8d3`). No se reconstruyó el proyecto: se conservan React, TypeScript, Vite, Three.js, las seis estaciones, la exploración libre, las dos cámaras, la carga progresiva, el modo ligero, el modo accesible y la PWA (caché `sinuquest-v3`).
Todo lo marcado como «verificado» se **ejecutó en este entorno** (Node + jsdom, sin navegador ni GPU). Lo demás está en la sección 6 (limitaciones).

## 1. Correcciones críticas
| Problema V2 | Corrección V3 | Verificación |
|---|---|---|
| `Diag.tsx`: el diagnóstico/verificación solo se registraba al pulsar «Ver mi resumen»; cerrar el panel antes bloqueaba la expedición | `markDone` se ejecuta **al responder el último reto** (`submit`). El resumen es solo lectura | `tests/ui.test.tsx` (diagnóstico completo sin pulsar el resumen) |
| `assessment.ts`: la evidencia usaba `some()`; marcar los 7 días «contenía» el correcto | Nueva `evidenceOk()`: el conjunto elegido debe coincidir exactamente con los días pertinentes | `tests/v3.test.ts`, `selfcheck.ts`, UI (marca los 7 días → incorrecto) |
| Se podían abrir actividades de enseñanza antes del diagnóstico | Puerta central en `openPanel` (`canOpenPanel`): vale para el 3D y el modo accesible; SINU-01 explica por qué; los botones del Hub se deshabilitan | `tests/v3.test.ts`, `tests/game.test.ts` |
| `nav.ts`: `los()` muestreaba cada ½ celda y cortaba esquinas; el primer tramo desde una celda bloqueada atravesaba obstáculos; destinos dentro de colliders o cerrados daban `null`/rutas absurdas; no se revalidaba | `los()` exacto (recorrido de celdas, «supercover»); `find` incluye la celda de arranque; `findEx` devuelve ruta **parcial** hasta el punto alcanzable más cercano; `validate()` comprueba **todos** los segmentos y, si falla, usa la ruta de celdas | 150 trayectos aleatorios con obstáculos, todos validados (`v3.test.ts`) |
| `game.ts`: el objetivo `cart` se repite en todas las estaciones (no recalculaba al cambiar de estación); sin ruta se recalculaba en cada ciclo; una ruta ya inválida por mover la vagoneta no se rehacía | Identificador de objetivo con estación; reintento espaciado (1,5 s); revalidación de la ruta cuando cambia la cuadrícula | `tests/v2.test.ts` (rutas, recálculo) |
| Cerrar actividades / recargar podía perder el último hito (guardado diferido 250 ms) o cerrar otro panel por un `setTimeout` | `markDone` guarda al instante; guardado forzado en `pagehide`/`beforeunload`/`visibilitychange`; `closePanel(only)` solo cierra el panel esperado; migración de partidas de 4 retos y saneo de arreglos | `tests/v3.test.ts` |

## 2. Contextualización y diagnóstico
* **Introducción** (cinemática existente, textos nuevos): quién eres (estudiante de décimo grado, investigador/a de campo), dónde (Base Sinú, datos ficticios), el problema (siete registros en bruto que la comunidad educativa no entiende), por qué matemáticas (ubicar, comparar, variaciones, tasas, rango) y el entregable (informe comprensible para la comunidad educativa). Subtítulos y voz se mantienen.
* **Diagnóstico a ciegas, 5 retos:** comparar, ubicar, intervalo de mayor disminución, **tasa media de variación (nuevo)** y conclusión con evidencia. Una sola respuesta por reto, **sin pistas ni correcciones hasta terminar**; el resumen final revela la respuesta esperada y el porqué.
* Verificación final equivalente (misma estructura, serie simulada distinta). La tasa usa Mié→Vie en ambas series (pre +0,15 m/día; post +0,55 m/día).
* Las pistas y explicaciones posteriores siguen adaptándose (`adaptive.ts`) con la habilidad «tasa» ya incluida por el nuevo reto.

## 3. Rediseño de actividades (3D interactivo)
Infraestructura nueva: `core/mech.ts` (estado vivo de mecanismos + foco de cámara + atajos), panel **acoplado** (`Shell dock`: columna lateral que deja ver el mecanismo; en el modo accesible 2D vuelve a ser modal), **selección en 3D** (clic/toque sobre válvulas, agujas, botones; `StationBase.pickable` + `Game.onPickDown`) y encuadre de cámara por mecanismo (`StationBase.focusPts`).

* **Estación 2 · Taller de coordenadas:** cursor ámbar sobre la pizarra 3D con guías a los ejes, rótulo `(día; nivel)` y pieza fantasma sobre el riel de la maqueta. Un acierto → un brazo toma la pieza del depósito, la transporta y la ensambla; un error → el brazo lleva la pieza **al lugar elegido** (día/altura equivocados), queda desalineada y la retira. Se eliminaron los cubos decorativos de la pizarra (alturas inventadas). La tarjeta de registro explica ejes, unidades y la relación punto–registro.
* **Estación 3 · Escáner de la vagoneta:** una vagoneta recorre la maqueta holográfica (flechas, deslizador o recorrido automático por tramo); gráfica y 3D sincronizados; tramos recorridos iluminados; marcas **A/B** con altura, diferencia (B−A), tiempo y **tasa media**. El cálculo de cada tramo se habilita solo tras recorrerlo. El tablero de tasas usa el mismo escáner.
* **Estación 4 · Laboratorio:** cada depósito tiene **válvula de entrada, desagüe y botones +/−** manipulables en 3D (y en el panel); +0,1 m cada ¼ s con tuberías animadas; las válvulas se cierran en los límites. Niveles, gráfica, estadísticas y riel experimental se actualizan al instante. La predicción no se corrige hasta experimentar; al terminar se contrasta con los datos medidos (una predicción equivocada queda registrada y explicada). El circuito experimental sigue siendo recorrible (`startLabRide`).
* **Estación 5 · cinco mecánicas distintas:** (1) dron pilotado con rayo de lectura y baliza que cae (si falla, queda a la vista); (2) grúa con carro y gancho que lee el contacto en cada día; (3) seis agujas ferroviarias (tocables) y vagón de prueba que sube/baja por el tramo; (4) pistón que mueve el extremo del puente en vivo y bola de prueba que rueda; (5) dos planos reguladores A/B y columna del rango. Las comprobaciones matemáticas originales se conservan.
* **Estación 6:** argumentación libre, informe y `.txt` conservados. El informe separa: diagnóstico inicial, precisión al primer intento, respuestas incorrectas, actividades con reintento, pistas y desempeño final (verificación); el texto descargable lo incluye y recuerda que la argumentación requiere revisión docente.

## 4. Asistente
Guion de SINU-01 reescrito para cada instrumento (controles concretos, concepto y qué observar); la puerta del diagnóstico, el recálculo con identificador por estación, las rutas parciales y la voz de tasas/válvulas se anuncian con antirrepetición y subtítulos. Se conservan repetir, volumen independiente y silencio.

## 5. Pruebas ejecutadas
`npx tsx tests/{math,world,game,v2,ui,v3}` y `npm run build`: **todas superadas** (v3: 9 bloques, incluidas 150 rutas aleatorias). Las pruebas encontraron y se corrigió un error real durante el desarrollo (`Object.assign` sobre `position` en S4).

## 6. Limitaciones reales
* **No se ejecutó en un navegador con GPU**: encuadres de cámara, posiciones de las nuevas mallas (válvulas, agujas, planos, rótulos) y la selección por clic se verificaron solo por construcción/animación bajo simulación; conviene una revisión visual y ajustar `focusPts` si algún encuadre tapa un objeto.
* Los paneles acoplados ocupan la columna derecha (o la inferior en pantallas estrechas); en móviles pequeños el subtítulo puede solaparse.
* Al cerrar un panel acoplado la cámara vuelve al seguimiento con un salto (sin transición).
* El escáner en vagoneta es el de la maqueta de la Estación 3; durante la conducción real se conserva la gráfica sincronizada de la V2 (sin marcas A/B).
* El diagnóstico admite una sola respuesta por reto (por diseño): no hay reintentos dentro de la prueba.
* Las partidas guardadas con diagnóstico de 4 retos conservan su progreso, pero el reto de tasa figura pendiente en el resumen.
* El texto libre sigue sin evaluarse automáticamente (decisión pedagógica).
