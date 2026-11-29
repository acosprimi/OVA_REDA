# Sinú Quest V6.1 Fusion

Esta revisión parte de Sonnet V6 y recupera los originales de Ribera desde V5.1, más la portada 3D y las actividades seleccionadas de V6-A. Consulta `CAMBIOS_V6_1.md` y `INFORME_VALIDACION_V6_1.md` para conocer el alcance y las pruebas de esta entrega. Los informes de V6 se conservan como historial de sus autores, no como verificación de V6.1.

```bash
npm ci
npm run check
npm run build
npm run dev
```

Modo de desarrollo: `http://localhost:5173/?debug=1`. La opción «Siguiente estación» aparece después de completar la estación actual; no salta bloqueos. El mapa conserva el acceso a estaciones desbloqueadas. No se requiere transporte acuático.

---

## Actualización V6.0 — introducción del mirador y paneles de instrumento

Consulta `CAMBIOS_V6.md` (qué se hizo **y qué no**), `INFORME_V6.md` (pruebas y limitaciones) y `LICENCIAS_V6.md`.
Resumen: nueva introducción de cuatro escenas («El misterio de los siete registros») en un mirador científico independiente con sendero peatonal y puente hasta la Base Sinú, gestos y libreta de campo para Ribera (GLB original intacto), paneles con aspecto distinto por estación, paneles acoplados con cámara propia en la Estación 1, transición de portada y nuevas herramientas `?debug=1`. **No se pudo verificar visualmente en navegador** (ver informe). Nueva prueba: `npx tsx tests/v6.test.ts`.

# Actualización V5.1 — fusión sobre V4.1

Consulta `CAMBIOS_FUSION.md` para ver el alcance, la introducción y las limitaciones de validación.

# Sinú Quest: La ruta de los datos

**Aprendiendo a interpretar los niveles del río Sinú** — Objeto Virtual de Aprendizaje (OVA) en forma de videojuego web 3D para estudiantes de grado décimo (15–17 años), área de Matemáticas, componente *pensamiento aleatorio y sistemas de datos*. Contexto: Institución Educativa Ribera del Sinú (hipotética), Montería, Córdoba, Colombia. Idioma: español. Duración estimada: 25–35 min.

> **Los datos son simulados con fines educativos y no representan mediciones reales del río Sinú.** La infraestructura científica y ferroviaria del juego es ficticia.

## Novedades de la V2

Detalle completo, con pruebas y limitaciones reales, en [`CAMBIOS_V2.md`](CAMBIOS_V2.md).

* **Personaje y SINU-01 rediseñados**: investigador articulado con rostro, sombrero vueltiao, chaleco y mochila; dron con pantalla facial expresiva, señalador láser y comportamiento contextual.
* **Voz de SINU-01** (Web Speech API, español latinoamericano si el dispositivo lo ofrece) con subtítulos sincronizados, cola con prioridades, volumen independiente, repetir/omitir y alternativa textual completa. Sin voces instaladas funciona con subtítulos.
* **Rutas luminosas** (A* sobre cuadrícula de navegación) que rodean obstáculos, con distancia por el camino, recálculo y botón «Camino» (tecla R). En conducción se guían por los rieles y una baliza.
* **Introducción cinematográfica** y **tutorial por acciones reales** (caminar, mirar, cámara, ruta, instrumento, diario, vagoneta, acelerar/frenar).
* **Diagnóstico inicial** (5 retos manipulables, sin nota) y **verificación final equivalente**; asistencia adaptativa local por reglas.
* **Evaluación** que separa diagnóstico, precisión al primer intento, completadas, reintentos, pistas y verificación final; sin porcentajes predeterminados ni rangos.
* **Informe argumentado** (evidencias + texto propio + autoevaluación + exportación para el docente; sin calificación automática del texto).
* **Autoverificación matemática** (`src/data/selfcheck.ts`) y datos derivados (`src/data/assessment.ts`).

Nuevas pruebas: `npx tsx tests/v2.test.ts` (motor, voz, rutas, tutorial, evaluación, persistencia) y `npx tsx tests/ui.test.tsx` (interfaz con jsdom).

## Novedades de la V4

- **Vagoneta trazadora de funciones** integrada en la conducción real (estaciones 3 y 4): la vagoneta es un lápiz que dibuja la gráfica mientras recorre el riel. El **día** sale de la posición horizontal real del vehículo (`dayFromWorldX`), no de la velocidad ni de la distancia por el riel. Panel compacto con coordenadas, tabla progresiva, tramos ▲/▼/＝, tasas medias, marcadores A/B, puntos de control con predicciones, «avanzar un día» y recorrido automático (`src/ui/Tracer.tsx`, `src/data/tracer.ts`).
- **Estación 7 opcional · Centro de modelación matemática** (`src/world/stations/s7.ts`, `src/ui/activities/S7.tsx`, `src/data/station7.ts`): cinco desafíos (constante, lineal, por tramos, cuadrática, modelación crítica) con el ciclo *Predecir → Observar → Explicar → Aplicar*. Se abre al completar las seis estaciones y su progreso (`progress.s7`) es formativo e independiente de la evaluación original.
- **SINU-01 mediador** (`src/core/mediator.ts`): ayuda escalonada y adaptada; el ejemplo guiado solo aparece tras un intento.
- **Rúbrica de cuatro criterios** (0 · 1 · 2) en el informe argumentado y en el nivel 5; nunca se calcula a partir del texto.
- **Mejoras pedagógicas** en estaciones 1–6: etiquetas de tipo de actividad (diagnóstico, enseñanza, práctica, aplicación, evaluación), bitácora del laboratorio y distinción «completada» ≠ «primer intento sin ayuda» (`src/data/pedagogy.ts`).
- **Infraestructura**: service worker con red primero y caché versionada por compilación, registro solo en producción, CI que ejecuta todas las pruebas. Detalle en `CAMBIOS_V4.md`.

### Módulo matemático (`src/data/functions.ts`)

Funciones `h(x) = a·x² + b·x + c` con x en días y h en metros. Los registros originales siguen en centímetros enteros (`riverData.ts`); aquí se convierten a metros solo para calcular y se redondea únicamente al presentar (`fmt2`). Incluye evaluación directa, tasas medias (`meanRateQ`), pendiente instantánea (`slopeAt`, distinta de la tasa media), vértice y simetría, extremos e intervalos de monotonía en el dominio, errores por día (EAM, RMSE), ajustes por mínimos cuadrados calculados por código (`fitLinearLS`, `fitQuadraticLS`) y su verificación por ecuaciones normales (`normalEquationResidual`). Escala del riel: 9 unidades por día y 6 por metro (la misma que el circuito de datos); la maqueta de la estación 7 se reescala de forma uniforme (`fitScale`) y nunca recorta la curva. Tipos de riel: **decorativo** (vía principal), **de datos** (ámbar) y **de modelo** (violeta).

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
npm run build       # genera dist/index.html (archivo único) y versiona la caché del service worker (postbuild)
npm run typecheck   # tsc --noEmit
npm test            # todas las pruebas (V1–V4)
npm run check       # tipos + pruebas
npm run preview     # sirve dist/ en http://localhost:4173
```
**Importante:** la aplicación debe abrirse mediante un servidor HTTP (`npm run preview`, `npx serve dist`, GitHub Pages, etc.). No se garantiza que funcione abriendo `index.html` con doble clic (`file://`): el almacenamiento local y el service worker dependen del origen.

### Funcionamiento sin conexión
No hay CDNs ni recursos remotos: three.js, React y los estilos se empaquetan en `dist/index.html`; el personaje Ribera se incluye en la aplicación y los demás modelos, texturas y efectos de sonido se generan por código (la voz usa las voces del dispositivo; sin ellas hay subtítulos). Tras la primera visita sobre HTTPS o `localhost`, el *service worker* (`public/sw.js`) guarda la aplicación y funciona offline (instalable como PWA). Alternativa: copiar la carpeta `dist/` a un equipo y servirla con cualquier servidor estático local.

### Publicación en GitHub Pages
El flujo `.github/workflows/deploy.yml` ejecuta las pruebas y compila con `npx vite build --base=./` (rutas relativas, válido bajo `usuario.github.io/repositorio/`). En el repositorio: *Settings → Pages → Source: GitHub Actions*.

## Pruebas
```bash
npx tsx tests/math.test.ts    # cálculos y experimentos
npx tsx tests/world.test.ts   # construcción/animación/liberación del grafo 3D, brazos, guardado, evaluación
npx tsx tests/game.test.ts    # simulación de partida: caminar, colisiones, interacción, conducción, bloqueos
npx tsx tests/functions.test.ts # V4: funciones, tasas, vértices, simetría, a=0, extremos, errores, mínimos cuadrados
npx tsx tests/tracer.test.ts    # V4: trazador, sincronización con la vagoneta real, recorrido automático, riel inmutable
npx tsx tests/station7.test.tsx # V4: progreso independiente, migración de partidas, ciclo de desafíos, ayuda escalonada, modo accesible
npx tsx tests/v2.test.ts      # V2: voz, rutas A*, intro, tutorial, diagnóstico, evaluación, persistencia, autoverificación matemática
npx tsx tests/ui.test.tsx     # V2: paneles y HUD con jsdom
npx tsx tests/v6.test.ts      # V6: Ribera íntegra, sin transporte acuático, introducción, mirador/sendero, gestos y libreta
npx tsx tests/v3.test.ts      # V3: evidencia, tasa media, puerta del diagnóstico, rutas validadas, válvulas, escáner, persistencia, informe
```
Ver `INFORME.md` para el detalle de lo probado y lo no probado.

## Arquitectura (`src/`)
- `data/riverData.ts` – datos y cálculos matemáticos (única fuente) y experimentos.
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
| Personaje jugable Ribera | Modelo original articulado en Blender, con fuente editable en `art/Ribera.blend` y versión de juego en `src/assets/ribera.glb` (MIT) |
| Otros modelos 3D (SINU-01, vagoneta, instrumentos) | Generados por código (`src/world/hero.ts`, `companion.ts`, …); se publican bajo MIT. No hay modelos de terceros |
| Imágenes y texturas | Generadas por código (canvas/SVG) y un icono SVG original; sin recursos de terceros |
| Tipografías | Fuentes del sistema; no se distribuyen archivos de fuente |
| Sonidos | Efectos y música sintetizados con Web Audio (MIT). **La voz de SINU-01 no se distribuye**: la sintetiza el dispositivo con sus voces instaladas (licencia del fabricante) |
| Bibliotecas | three.js, React, Tailwind CSS, Vite (MIT); jsdom (MIT, solo pruebas) |

Metadatos educativos: [`public/metadata.json`](public/metadata.json).

## Créditos
Autor: Acosprimi Polo Romero · Universidad de Córdoba · Licenciatura en Informática · Curso: Inteligencia Artificial Aplicada a la Educación · Docente: Ing. MsC. Víctor Castro Pérez.

Referencias curriculares (ver `metadata.json`): MEN (2006) *Estándares Básicos de Competencias en Lenguaje, Matemáticas, Ciencias y Ciudadanas* — URL oficial comprobada; MEN (2016) *Derechos Básicos de Aprendizaje de Matemáticas, v2* — URL oficial que devuelve un PDF, pero el DBA concreto de grado décimo **no se verificó automáticamente** y debe confirmarse antes de citarlo.

### Recuperación V4.1
Consulta `CAMBIOS_V4.1.md` para conocer las correcciones y limitaciones. La portada incluye Contenidos y pantalla completa. Para pruebas locales abre la URL con `?debug=1`, inicia una expedición y usa DEV · pruebas; el progreso de prueba queda aislado del académico.
