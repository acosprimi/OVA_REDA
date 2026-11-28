# Sinú Quest: La ruta de los datos

**Aprendiendo a interpretar los niveles del río Sinú** — Objeto Virtual de Aprendizaje (OVA) en forma de videojuego web 3D para estudiantes de grado décimo (15–17 años), área de Matemáticas, componente *pensamiento aleatorio y sistemas de datos*. Contexto: Institución Educativa Ribera del Sinú (hipotética), Montería, Córdoba, Colombia. Idioma: español. Duración estimada: 25–35 min.

> **Los datos son simulados con fines educativos y no representan mediciones reales del río Sinú.** La infraestructura científica y ferroviaria del juego es ficticia.

## Novedades de la V4
- **Vagoneta trazadora de funciones**: en la conducción real (tramo de datos del circuito y circuito experimental de la Estación 4) la vagoneta actúa como un lápiz que dibuja la gráfica. Panel matemático en el HUD con punto actual (día, altura), distancia física y velocidad diferenciadas del tiempo matemático, gráfica 2D interactiva con trazado progresivo, tabla que se completa por días, intervalos crecientes/decrecientes/constantes, marcas A/B con tasa media, puntos de control con predicciones, avance por días y recorrido automático opcional. La altura se toma de los nodos del riel (escala uniforme), nunca de la inclinación física de la vagoneta.
- **Estación 7 · Centro de modelación matemática** (opcional, tras el recorrido principal, formativa e independiente de la evaluación): cámara 3D futurista inspirada en Córdoba con cinco desafíos progresivos — función constante; lineal/afín (h(x) = 0,30x + 2,00 y desafíos inversos); representación por tramos con los siete registros simulados (interpolación ≠ registro); cuadrática (h(x) = −0,10x² + 0,60x + 2,00: vértice (3; 2,90), simetría, concavidad, extremos en el dominio, tasa media ≠ pendiente instantánea); modelación crítica (superposición datos/modelos, mínimos cuadrados calculados por código, errores por día y MAE, descripción/interpolación/extrapolación, límites de los datos).
- **Ciclo pedagógico** Predecir → Observar → Explicar → Aplicar en cada desafío: la predicción se registra antes de mostrar resultados y se permite fallar; la ayuda de SINU-01 es escalonada (pregunta → pista conceptual → ejemplo con otros números) y nunca revela la respuesta en el primer intento.
- **Rúbrica de argumentación**: 4 criterios (exactitud, pertinencia de la evidencia, coherencia, límites) × niveles 0/1/2, para autoevaluación y revisión docente; la app no puntúa el texto libre.
- **Técnica**: módulo matemático independiente (`src/data/functions.ts`), service worker network-first con versionado automático de caché por hash de compilación, registro del SW solo en producción, `npm test`/`npm run typecheck`, Estación 7 y trazador disponibles también en el modo accesible 2D. Detalles en `CAMBIOS_V4.md`.

## Novedades de la V2

Detalle completo, con pruebas y limitaciones reales, en [`CAMBIOS_V2.md`](CAMBIOS_V2.md).

* **Personaje y SINU-01 rediseñados**: investigador articulado con rostro, sombrero vueltiao, chaleco y mochila; dron con pantalla facial expresiva, señalador láser y comportamiento contextual.
* **Voz de SINU-01** (Web Speech API, español latinoamericano si el dispositivo lo ofrece) con subtítulos sincronizados, cola con prioridades, volumen independiente, repetir/omitir y alternativa textual completa. Sin voces instaladas funciona con subtítulos.
* **Rutas luminosas** (A* sobre cuadrícula de navegación) que rodean obstáculos, con distancia por el camino, recálculo y botón «Camino» (tecla R). En conducción se guían por los rieles y una baliza.
* **Introducción cinematográfica** y **tutorial por acciones reales** (caminar, mirar, cámara, ruta, instrumento, diario, vagoneta, acelerar/frenar).
* **Diagnóstico inicial** (4 retos manipulables, sin nota) y **verificación final equivalente**; asistencia adaptativa local por reglas.
* **Evaluación** que separa diagnóstico, precisión al primer intento, completadas, reintentos, pistas y verificación final; sin porcentajes predeterminados ni rangos.
* **Informe argumentado** (evidencias + texto propio + autoevaluación + exportación para el docente; sin calificación automática del texto).
* **Autoverificación matemática** (`src/data/selfcheck.ts`) y datos derivados (`src/data/assessment.ts`).

Nuevas pruebas: `npx tsx tests/v2.test.ts` (motor, voz, rutas, tutorial, evaluación, persistencia) y `npx tsx tests/ui.test.tsx` (interfaz con jsdom).

## Idea central
Las gráficas de líneas se convierten en recorridos 3D: el estudiante **construye** la gráfica (brazos robóticos ensamblan el circuito), la **recorre** con una vagoneta, la **analiza** (variaciones, tasa media), la **transforma** (depósitos de agua que modifican el circuito) y la **argumenta**.

Ciclo: Conducir → llegar a una estación → descender → explorar → resolver actividades → activar mecanismos → continuar.

## Estaciones
1. **Base Sinú** – sensor de nivel, regla graduada, mesa de registros (orden cronológico), terminal (abre la salida).
2. **Taller de coordenadas** – ejes/unidades y ubicación de los 7 puntos; cada punto correcto lo ensambla un brazo robótico (IK) y levanta el circuito 3D.
3. **Circuito de variaciones** – escáner de 6 tramos (variación = final − inicial), extremos, tasa media (m/día) con intervalos de varios días. El tramo analizado se resalta en 3D; gráfica 2D sincronizada con la vagoneta.
4. **Laboratorio hidrológico** – 7 depósitos con agua animada, reguladores, gráfica, estadísticas y circuito experimental recorrible; 5 experimentos con predicción previa. Datos experimentales separados de los oficiales.
5. **Sector de calibración** – 5 desafíos con mecanismos distintos (dron+baliza, grúa+sensor, palanca de vía, pistón hidráulico, núcleo con dos reguladores).
6. **Observatorio del Sinú** – argumentación (afirmación «tendencia creciente toda la semana») e informe final calculado con tus resultados reales.

Datos (centralizados en `src/data/riverData.ts`, en cm enteros): Lun 2,4 · Mar 2,8 · Mié 3,3 · Jue 3,0 · Vie 3,6 · Sáb 3,2 · Dom 2,7 m.

## Controles
| Acción | Teclado/ratón | Táctil |
|---|---|---|
| Mover / correr | WASD o flechas / Shift | Joystick / botón Correr |
| Cámara | Arrastrar con el ratón (doble clic: bloquear puntero) | Deslizar sobre la escena |
| Interactuar | E | Usar |
| Subir/bajar de la vagoneta | F | Subir / Bajar |
| Acelerar / frenar (retroceso al detenerse) | W / S | Acelerar / Frenar / Auto |
| Cambiar cámara (1ª/3ª) | C | Cám. |
| Pausa / ayuda | Esc / H | Botones superiores |

Accesibilidad: **modo accesible 2D** (menú principal) con todas las actividades sin conducir ni caminar, controles alternativos (selectores y botones ± en lugar de arrastrar), alternativa textual (tabla) de cada gráfica, movimiento reducido, texto grande, navegación por teclado, retroalimentación con texto e iconos (no solo color/sonido). También sirve como alternativa si el dispositivo no soporta WebGL.

## Uso local y compilación
Requiere Node.js 20+.
```bash
npm ci              # instala dependencias (three, react, tailwind...)
npm run dev         # desarrollo en http://localhost:5173
npm run build       # genera dist/index.html (archivo único con todo incluido)
npm run preview     # sirve dist/ en http://localhost:4173
```
**Importante:** la aplicación debe abrirse mediante un servidor HTTP (`npm run preview`, `npx serve dist`, GitHub Pages, etc.). No se garantiza que funcione abriendo `index.html` con doble clic (`file://`): el almacenamiento local y el service worker dependen del origen.

### Funcionamiento sin conexión
No hay CDNs ni recursos remotos: three.js, React y los estilos se empaquetan en `dist/index.html`; modelos, texturas y sonidos de efectos se **generan por código** (la voz usa las voces del dispositivo; sin ellas hay subtítulos). Tras la primera visita sobre HTTPS o `localhost`, el *service worker* (`public/sw.js`) guarda la aplicación y funciona offline (instalable como PWA). **V4**: la navegación usa estrategia *network-first* con respaldo offline y **versionado automático por compilación** (cada `index.html` se cachea bajo su hash SHA-256; las cachés de compilaciones anteriores se purgan). El SW solo se registra en compilaciones de producción: en `npm run dev` no interfiere con HMR. LocalStorage no se ve afectado. Compatible con Vercel (`vercel.json`) y GitHub Pages. Alternativa: copiar la carpeta `dist/` a un equipo y servirla con cualquier servidor estático local.

### Publicación en GitHub Pages
El flujo `.github/workflows/deploy.yml` ejecuta la comprobación de tipos (`npm run typecheck`) y **todas** las pruebas (`npm test`) y compila con `npx vite build --base=./` (rutas relativas, válido bajo `usuario.github.io/repositorio/`). En el repositorio: *Settings → Pages → Source: GitHub Actions*.

## Pruebas
```bash
npm test                        # ejecuta TODAS las suites (recomendado)
npm run typecheck               # comprobación de tipos (tsc --noEmit)
npm run check                   # typecheck + pruebas

npx tsx tests/math.test.ts      # cálculos y experimentos
npx tsx tests/world.test.ts     # construcción/animación/liberación del grafo 3D, brazos, guardado, evaluación
npx tsx tests/game.test.ts      # simulación de partida: caminar, colisiones, interacción, conducción, bloqueos
npx tsx tests/v2.test.ts        # V2: voz, rutas A*, intro, tutorial, diagnóstico, evaluación, persistencia, autoverificación matemática
npx tsx tests/ui.test.tsx       # V2: paneles y HUD con jsdom
npx tsx tests/v3.test.ts        # V3: evidencia, tasa media, puerta del diagnóstico, rutas validadas, válvulas, escáner, persistencia, informe
npx tsx tests/functions.test.ts # V4: funciones constantes/lineales/cuadráticas, tasas, vértice, simetría, a=0, extremos en el dominio, mínimos cuadrados, errores, formato
npx tsx tests/v4.test.ts        # V4: sincronización del trazador, inmutabilidad de datos, estación 7 independiente, migración de partidas, modo accesible
```
Ver `INFORME.md` para el detalle de lo probado y lo no probado.

## Arquitectura (`src/`)
- `data/riverData.ts` – datos y cálculos matemáticos (única fuente) y experimentos.
- `data/functions.ts` – **V4**: módulo matemático independiente (evaluación directa, tasas medias, vértice/simetría, extremos en dominio, tramos, mínimos cuadrados, errores/MAE, formato solo para presentación).
- `data/modeling.ts` – **V4**: desafíos y comprobadores de la Estación 7 (rangos seguros, ajustes de referencia, comparación de modelos).
- `core/tracer.ts` – **V4**: núcleo puro del trazador de la vagoneta (días/alturas desde la posición real, tabla progresiva, intervalos, marcas A/B, predicciones); `world/tracerVisual.ts` dibuja el trazo en 3D.
- `core/tutor.ts` + `ui/TutorHelp.tsx` – **V4**: ayuda escalonada de SINU-01 (pregunta → pista → ejemplo con otros números).
- `world/station7Scene.ts` + `ui/station7/` – **V4**: cámara de modelación 3D (rieles diferenciados: gris decorativo, cian datos, ámbar modelo) y panel con los cinco niveles y el ciclo Predecir→Observar→Explicar→Aplicar.
- `ui/Rubric.tsx` – **V4**: rúbrica de argumentación (4 criterios × 0/1/2) integrada en la mesa de informe y en la evidencia descargable.
- `core/` – estado (máquina de modos: menu, loading, driving, walking, interacting, paused, results), persistencia (LocalStorage), evaluación/informe, configuración gráfica.
- `engine/` – motor (renderer, bucle, resolución adaptable, pausa por visibilidad), entradas, cámaras, colisiones, kit de geometrías procedurales.
- `world/` – terreno, río (shader), cielo, vía (`track.ts`), circuito de datos (`circuit.ts`), modelos (personaje, vagoneta, dron), vegetación y fauna, props y `stations/s1…s6.ts`.
- `game/` – orquestador (`game.ts`: conducción, exploración, zonas de carga progresiva) y HUD.
- `audio/` – síntesis Web Audio (agua, viento, aves, ruedas, motor, frenos, brazos, compuertas, escáner, dron, aciertos/errores, música generativa) con buses independientes.
- `ui/` – pantallas, HUD, controles táctiles y paneles de actividades (`ui/activities/`).

Rendimiento: geometrías combinadas con color por vértice, materiales compartidos, instancias (vegetación, traviesas, pilotes), estaciones y vegetación cargadas/liberadas por cercanía (máx. ~3 zonas), modo ligero (menos vegetación, sin sombras, agua simple, menor distancia), resolución dinámica y cambio automático a modo ligero si el FPS cae.

## Licencias

| Tipo | Licencia |
| --- | --- |
| Código fuente | MIT (`LICENSE`) |
| Contenidos educativos originales (textos, actividades, diseño didáctico) | CC BY-NC-SA 4.0 |
| Modelos 3D (personaje, SINU-01, vagoneta, instrumentos) | Generados por código (`src/world/hero.ts`, `companion.ts`, …); se publican bajo MIT. No hay modelos de terceros |
| Imágenes y texturas | Generadas por código (canvas/SVG) y un icono SVG original; sin recursos de terceros |
| Tipografías | Fuentes del sistema; no se distribuyen archivos de fuente |
| Sonidos | Efectos y música sintetizados con Web Audio (MIT). **La voz de SINU-01 no se distribuye**: la sintetiza el dispositivo con sus voces instaladas (licencia del fabricante) |
| Bibliotecas | three.js, React, Tailwind CSS, Vite (MIT); jsdom (MIT, solo pruebas) |

Metadatos educativos: [`public/metadata.json`](public/metadata.json).

## Créditos
Autor: Acosprimi Polo Romero · Universidad de Córdoba · Licenciatura en Informática · Curso: Inteligencia Artificial Aplicada a la Educación · Docente: Ing. MsC. Víctor Castro Pérez.

Referencias curriculares (ver `metadata.json`): MEN (2006) *Estándares Básicos de Competencias en Lenguaje, Matemáticas, Ciencias y Ciudadanas* — URL oficial comprobada; MEN (2016) *Derechos Básicos de Aprendizaje de Matemáticas, v2* — URL oficial que devuelve un PDF, pero el DBA concreto de grado décimo **no se verificó automáticamente** y debe confirmarse antes de citarlo.
