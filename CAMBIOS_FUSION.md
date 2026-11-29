# Sinú Quest 5.1 — Fusión V4.1 + primera V5

## Base y decisiones
Se utilizó la carpeta raíz de `v4 original.zip` como base. La copia anidada `OVA_REDA-main` y la compilación `dist` preexistente no se distribuyen para evitar duplicados y una compilación obsoleta. La primera V5 se usó únicamente como fuente de mejoras selectivas. No se usó la segunda V5 reconstruida.

## Cambios integrados
- Portada minimalista animada, menú, contenidos, biblioteca de prácticas y enlaces complementarios.
- Registro de consulta antes del diagnóstico, bitácora, migración local de partidas, narración mínima predeterminada, controles de voz, audio sintetizado mejorado y sonido del río espacializado.
- Pantalla completa y alternativa de instalación PWA según el navegador; no se garantiza que todos los navegadores permitan instalar.
- Panel de pruebas con acceso a estaciones y actividades, reinicios, simulación de progreso, cinemática, audio, FPS y calidad. Se aisló también la configuración de desarrollo. No se importaron los controles V5 de gestos ni de visualización de colisiones, porque dependían de la implementación descartada.
- Nueva introducción de tres secuencias (4 + 4 + 5 segundos de cámara) y mirador peatonal conectado a la Base. Monitor interactivo, descubrimiento registrado y ruta hacia diagnóstico. Omitir lleva a la Base. No se usa embarcación. Se mantiene el transporte ferroviario original entre estaciones y la vagoneta trazadora, sin reconstruir la navegación general.

## Conservación
Se conservaron los nueve archivos de actividades originales sin cambios, los archivos matemáticos centrales, el GLB y Blender de Ribera (idénticos), los mecanismos de la V4, el despliegue y las diez suites originales. Se añadieron pruebas de fusión y se hizo explícito el modo de narración completa en las pruebas de voz originales. No se rediseñaron las siete estaciones ni se incorporaron grabaciones naturales.

## Validación efectuada
- Análisis sintáctico TypeScript/TSX mediante el compilador global: 79 archivos, cero errores de análisis.
- 10 pruebas matemáticas originales ejecutadas mediante transpilación independiente: aprobadas.
- Comprobaciones puras de contenidos y modelación portadas de la V5: aprobadas.
- Integridad de los modelos, imágenes y actividades originales: comprobada por igualdad binaria.
- `npm ci --offline`: ENOTCACHED (dependencias ausentes); instalación en red intentada sin completarse.
- `npm run check` y `npm run build`: no completados por falta de dependencias. No se ejecutó el juego ni se comprobó visualmente el mirador. No se certifica la compilación ni el funcionamiento completo del ZIP.

## Prueba local
Con Node 22: `npm ci`, `npm run check`, `npm run dev`. Abrir `http://localhost:5173/?debug=1` para probar las siete estaciones. Ejecutar `npm run build` antes del despliegue. Revisar en especial la nueva introducción, el paso desde el mirador, las voces, los paneles y el rendimiento móvil.
