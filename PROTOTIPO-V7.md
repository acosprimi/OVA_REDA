# Sinú Quest V7 · Mirador científico

Esta copia de desarrollo parte de SinuQuest-V6.1-Fusion. El tramo implementado en V7 va desde la introducción «El misterio de los siete registros» hasta la terminal de diagnóstico de Base Sinú. Las demás estaciones educativas proceden de V6.1.

## Jugar

Descomprime el ZIP completo. En Windows, ejecuta `Jugar.cmd` desde la carpeta extraída y abre [el prototipo local](http://127.0.0.1:4173). El lanzador usa Python 3 para servir los ficheros ya compilados de `dist`. También puedes servir esa carpeta con otro servidor HTTP estático.

En Configuración, **Alto** añade dos modelos de Quaternius a la orilla del mirador. **Medio** usa el entorno original. **Bajo · 2D** abre el centro de actividades. Usa siempre la misma dirección, puerto y perfil de navegador para continuar una partida guardada. El enlace «Pruebas locales» usa un guardado de desarrollo separado.

## Recorrido

1. Selecciona **Iniciar aventura**. Puedes ver la introducción o usar **Omitir introducción**.
2. Acércate al monitor de la cubierta y pulsa **E** o **Usar**. Ribera anota el descubrimiento y SINU-01 señala el sendero.
3. Sigue la ruta cian por la pasarela de madera, gira en el primer codo, cruza el puente elevado y entra en la Base.
4. Rodea los depósitos y acércate a la cara frontal de la terminal de diagnóstico. Pulsa **E** o **Usar** para abrir la actividad original.

En escritorio, usa WASD o las flechas para caminar, Shift para correr y arrastra el ratón para orientar la cámara. En pantalla táctil, mueve el joystick, activa **Correr** y desliza un segundo dedo sobre el escenario para mirar. **C** o **Cám.** alternan las dos cámaras.

## Implementación

- El movimiento se calcula a 60 pasos por segundo. Los resortes controlan la velocidad y el giro relativos a la cámara. Una sonda vertical calcula el apoyo sobre las superficies conocidas del recorrido. El radio horizontal se resuelve contra los obstáculos y las zonas exteriores. Se limita la recuperación de tiempo a 250 ms tras una interrupción larga.
- El piso del puente, la consulta de altura bajo los pies y la cinta de orientación comparten el mismo perfil de subida, paso elevado y bajada. Se conserva el cálculo de rutas de Sinú Quest.
- La aplicación carga `Game('pedestrian')` al iniciar el 3D. La modalidad clásica del motor permite ejecutar las pruebas ferroviarias heredadas. La expedición jugable impide abordar la vagoneta principal. Las maquetas matemáticas siguen usando sus controles propios.
- Reposo, marcha y carrera utilizan los clips del GLB original según la velocidad resuelta. Los clips de embarque y asiento se utilizan en el trazador matemático local. Al salir, Ribera vuelve al punto de interacción en la estación.
- El menú utiliza la ilustración 2D original. Una importación dinámica carga el juego y otra carga los recursos adicionales de Alto. La compilación revisa el grafo estático del menú y falla si incluye módulos de Three.js, del mundo, del motor o modelos GLB. El service worker guarda la parte educativa para su uso sin conexión.
- Se utilizan `PalmTree_1` y `Rock_Moss_1`. El derivado conjunto pesa 105 244 bytes. El script de Blender incluido permite regenerarlo desde los OBJ originales. Las licencias locales acompañan al proyecto.

## Desarrollo y reproducción de pruebas

Desde esta carpeta, con Node.js y npm instalados:

```sh
npm ci
npm run check
npm run build
npm run dev
```

Las pruebas de navegador necesitan Chrome y el paquete Python `playwright`. Cada comando arranca y detiene su propio servidor en la interfaz local. Los recorridos de escritorio y táctil usan Vite en desarrollo para leer posiciones y progreso; todos los movimientos e interacciones se realizan mediante entradas del navegador. Las comprobaciones de producción usan la carpeta `dist`.

```sh
python tests/browser_mirador.py desktop
python tests/browser_mirador.py touch
python tests/browser_mirador.py release
python tests/browser_mirador.py low
```

## Validación registrada

| Comprobación | Resultado |
|---|---|
| Copia intacta de V6.1, antes de editar | TypeScript, 13 suites originales y compilación aprobados. Registros en `evidence/baseline-*.log`. |
| V7 | Las mismas 13 suites, comprobación de tipos, nueva prueba física y compilación. `evidence/v7-check.log` y `evidence/v7-build.log`. |
| Simulación | Trayectoria coincidente a 15, 24, 30, 60, 90, 120 y 144 Hz. Se comprueban bordes, subida y bajada del puente, contacto con el instrumento, gravedad y altura de los pies. |
| Chrome, teclado y ratón | Introducción completa, Ribera original, movimiento, carrera, giro, instrumento, puente y diagnóstico. Calidad Alta. |
| Chrome, entrada táctil emulada | Introducción omitida mediante toque, cámara mediante arrastre, joystick, carrera y botón Usar. Llegada al diagnóstico en calidad Media. |
| Producción 3D | Inicio de la compilación, carga de los GLB y control de la expedición. Una prueba aislada en el modo de desarrollo comprueba los clips del trazador local, la restauración de la posición y el bloqueo de la vagoneta principal. |
| Producción 2D | Diagnóstico accesible en la primera visita y después de recargar sin conexión. Cero llamadas a WebGL. El registro de solicitudes incluye las del service worker. |

Las capturas PNG son fotogramas del navegador. Los ficheros `*-recorrido.json` contienen las posiciones observadas, incluido el centro del puente a 2,10 m y el regreso al piso de la Base a 1,50 m. En el primer ensayo automatizado, el depósito situado junto a la terminal bloqueó la aproximación lateral. La ruta de la prueba rodea ese obstáculo y llega al frente de la consola.

Se usó Chrome con renderizado WebGL por software. La emulación táctil comprueba la entrada y la interfaz en orientación horizontal. La ergonomía, el rendimiento y el recorrido en un teléfono o tableta físicos quedan pendientes de prueba. Las pruebas heredadas que simulan el renderizador emiten avisos de React y de carga de ficheros locales en Node. Las pruebas de navegador comprueban la carga efectiva de Ribera.

Consulta `ARCHIVOS-V7.md` para el inventario frente a la copia original y `evidence` para las capturas y registros.
