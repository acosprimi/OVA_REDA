# Sinú Quest V6.0 — Cambios reales y alcance

Base: repositorio `acosprimi/OVA_REDA` en su estado V5.1 (commit `e6a4e6a`), con todos sus archivos. No se reconstruyó nada desde cero; se conservan React, TypeScript, Vite, Three.js y Tailwind, las 11 suites de pruebas originales y todos los recursos.

> Esta entrega **no cubre todo** el documento de requisitos V6. Abajo se separa con claridad lo implementado y verificado de lo que **no** se hizo.

## Implementado

### 1. Introducción «El misterio de los siete registros» (`src/game/game.ts`, `src/world/stations/mirador.ts`, `src/ui/Voice.tsx`)
- El estudiante ya **no** empieza en la Base: empieza en un **mirador científico independiente** (zona nueva al oeste, junto al río).
- Cuatro escenas: **1 · El mirador** (≈4 s, cámara que desciende desde una vista del río hasta Ribera; gesto de visera) → **2 · La anomalía** (≈4 s, alerta del instrumento, cámara que se acerca a la pantalla con siete registros desordenados y una gráfica incompleta; Ribera reacciona con curiosidad) → **3 · La misión** (≈5 s, SINU-01 aparece, proyecta un holograma de siete barras y dice: «Tenemos siete registros del río, pero necesitamos organizarlos para entender qué ocurrió. ¿Me ayudas?») → **4 · Comienza la expedición** (el control vuelve al estudiante a unos pasos del instrumento).
- Escena 4: al pulsar la acción, Ribera pone las manos en el instrumento, **anota los registros en su libreta de campo** y se activa la línea de orientación (ruta cian, también activable con R) hacia la Base por el sendero. La pantalla y la baliza del instrumento reaccionan.
- Se puede **omitir** (botón y Esc). **«Continuar» nunca la reproduce** (si `introDone` era falso en una partida iniciada, se marca como hecha).
- El holograma y la pantalla del instrumento **no muestran valores del diagnóstico** (barras decorativas sin cifras).
- Subtítulos con título de escena discreto; con movimiento reducido las escenas son cortes directos.

### 2. Mundo 3D: mirador + sendero peatonal
- Cubierta de tablones con barandas y cuerda, instrumento de monitoreo (gabinete con pantalla animada, mástil, anemómetro que gira, pluviómetro, panel solar, baliza), regla limnimétrica con marcas, telescopio, bancas, mesa de campo con mapa, garzas posadas, palmas con balanceo, arbustos, flores, rocas, quebrada con juncos.
- **Sendero de madera** (3 tramos) con postes y cuerda, **puente peatonal sobre la quebrada**, chevrones ámbar incrustados, 4 letreros y 4 faroles que conducen a la entrada de la Base (la baranda oeste de la plaza se abrió para recibir el sendero).
- Límites: la zona transitable es la unión cubierta + sendero + Base; el resto son colisiones invisibles bajo el suelo (no afectan a la cámara). La ruta A* sigue el sendero.
- **No hay barcos, lanchas, canoas, balsas, embarcaderos ni navegación acuática**; el río es paisaje. Una prueba automática lo vigila en el código.

### 3. Ribera (modelo original intacto)
- `src/assets/ribera.glb` y `art/Ribera.blend` **no se tocaron** (hash SHA-256 verificado por prueba).
- El GLB trae solo 5 clips (`idle`, `walk`, `run`, `board`, `sit`). Se añadió una **capa de gestos aditivos** sobre el reposo (sin reemplazar clips): `observe`, `curious`, `listen`, `interact`, `write`, `cheer`, con mezcla suave (≈0,3 s de entrada/salida, sin saltos), una **libreta de campo** que aparece en la mano izquierda al escribir y rebote de celebración sin romper el apoyo de pies.
- Los gestos se usan en la cinemática, al abrir paneles (escribir en terminal/registros/informe, manipular en el resto) y al completar actividades.

### 4. Interfaces integradas con el mundo
- Los paneles ahora tienen **un aspecto de instrumento distinto por estación**: terminal (S1 diagnóstico/terminal/dron), instrumento latonado (sensor, regla), libreta de campo (registros), plano técnico (S2), riel con franja de peligro (S3), laboratorio acuático (S4), chapa industrial con remaches (S5), observatorio estrellado (S6), modelación violeta (S7). Solo cambian fondos y bordes; el texto sigue claro y legible.
- **Sensor, regla, mesa de registros y terminal de la Estación 1 ahora son paneles acoplados** (columna lateral/inferior) con **encuadre de cámara propio** (`focusPts`): el instrumento y Ribera siguen visibles mientras se actúa. Antes eran ventanas modales.

### 5. Portada
- «Iniciar aventura» y transición de salida (la portada se desvanece y desenfoca mientras carga el mundo; sin espera con movimiento reducido). Se conservan Continuar, Contenidos, Créditos, Configuración, Pantalla completa, Modo accesible 2D, PWA y las alternativas de pantalla completa.

### 6. Modo desarrollador (`?debug=1`)
Nuevo: ir al mirador, omitir cinemática, probar cada gesto de Ribera, mostrar/ocultar puntos de interacción con su radio. Se mantiene lo existente (saltar a estaciones, abrir/reiniciar actividades, simular progreso, sonidos, calidad, FPS) y el almacenamiento aislado.

### 7. Pruebas
Nueva suite `tests/v6.test.ts` (ver `INFORME_V6.md`), añadida a `npm test`. Las 11 suites originales no se modificaron.

## NO implementado en esta entrega (declarado)
- **Sin capturas ni prueba visual en navegador**: el entorno no pudo ejecutar Chromium (faltan librerías del sistema y no hay permisos de instalación). La estética del mirador, las palmas, el aspecto de los paneles y los gestos de Ribera **no se han visto renderizados**; se comprobaron geometría, colisiones, rutas, terreno y estados por código. Es muy probable que haga falta un ajuste visual tras abrirlo.
- Estaciones 2–7: **no** se rediseñó su arte ni se añadieron puentes/pasarelas entre ellas; la vía principal sigue igual.
- **No se añadieron actividades nuevas** de matemáticas ni se rehicieron las existentes: la auditoría mostró que ya eran mayormente manipulativas (solo 11 usos de `<Choice>` en 6 archivos de actividades), así que no se inventaron cambios sin validarlos.
- **Sin guardado parcial** de actividades interrumpidas.
- **Audio**: sigue siendo 100 % sintetizado con Web Audio y la voz del dispositivo (sin grabaciones naturales ni bibliotecas externas). No se añadieron sonidos nuevos salvo reutilizar los existentes en la cinemática.
- **HUD**: no se redujo su densidad. **SINU-01**: las líneas nuevas son breves, pero no se reescribió el guion previo.
- **Contenidos/recursos externos** (H5P, GeoGebra, Desmos, Educaplay): no se añadieron enlaces (no se inventan).
- **Viaje rápido**: se conserva el existente (mapa/centro con «Ir a la estación» para estaciones desbloqueadas); no se creó un sistema nuevo.
- Rendimiento móvil no medido en dispositivos reales.
