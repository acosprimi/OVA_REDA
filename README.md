# Sinú Quest: La ruta de los datos

**Aprendiendo a interpretar los niveles del río Sinú** — Objeto Virtual de Aprendizaje (OVA) en forma de videojuego web 3D para estudiantes de grado décimo (15–17 años), área de Matemáticas, componente *pensamiento aleatorio y sistemas de datos*. Contexto: Institución Educativa Ribera del Sinú (hipotética), Montería, Córdoba, Colombia. Idioma: español. Duración estimada: 25–35 min.

> **Los datos son simulados con fines educativos y no representan mediciones reales del río Sinú.** La infraestructura científica y ferroviaria del juego es ficticia.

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
No hay CDNs ni recursos remotos: three.js, React y los estilos se empaquetan en `dist/index.html`; modelos, texturas y sonidos se **generan por código**. Tras la primera visita sobre HTTPS o `localhost`, el *service worker* (`public/sw.js`) guarda la aplicación y funciona offline (instalable como PWA). Alternativa: copiar la carpeta `dist/` a un equipo y servirla con cualquier servidor estático local.

### Publicación en GitHub Pages
El flujo `.github/workflows/deploy.yml` ejecuta las pruebas y compila con `npx vite build --base=./` (rutas relativas, válido bajo `usuario.github.io/repositorio/`). En el repositorio: *Settings → Pages → Source: GitHub Actions*.

## Pruebas
```bash
npx tsx tests/math.test.ts    # cálculos y experimentos
npx tsx tests/world.test.ts   # construcción/animación/liberación del grafo 3D, brazos, guardado, evaluación
npx tsx tests/game.test.ts    # simulación de partida: caminar, colisiones, interacción, conducción, bloqueos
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
- **Contenidos educativos originales** (textos, actividades, diseño didáctico): CC BY-NC-SA 4.0.
- **Código fuente**: MIT (ver `LICENSE`).
- **Bibliotecas de terceros**: three.js (MIT), React y React DOM (MIT), Tailwind CSS (MIT), Vite (MIT). Se conservan sus licencias en sus paquetes (`node_modules`).
- **Recursos 3D, texturas y audio**: generados por código en este proyecto; no se incluyen archivos de terceros.

## Créditos
Autor: Acosprimi Polo Romero · Universidad de Córdoba · Licenciatura en Informática · Curso: Inteligencia Artificial Aplicada a la Educación · Docente: Ing. MsC. Víctor Castro Pérez.

Referencias educativas citadas en el juego: Estándares Básicos de Competencias en Matemáticas (MEN, 2006) y Derechos Básicos de Aprendizaje de Matemáticas (MEN, v2). Se recomienda verificar la edición y URL oficial antes de citarlas en un informe formal.
