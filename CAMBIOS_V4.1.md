# Sinú Quest 4.1.0 — recuperación y correcciones

## Base
El ZIP de main aportado (commit 0313d9f2e932528be6dd9dc0e4ed39b1e4ecf0fd) coincide byte a byte, por archivo, con la segunda implementación V4 (arquitectura `core/tracer.ts`). Se recuperó la primera V4 ganadora (`data/tracer.ts`, `world/fnrail.ts`, estación 7 integrada y `stamp-sw.mjs`). No se mezclaron motores ni sistemas de estado. Se adaptó el paisaje SVG del menú de la V5 (código entregado por el usuario) y se implementaron controles compatibles con la base recuperada. No hay modelo GLB en la entrega V5 original; no se introducen importaciones ficticias.

## Cambios
- Riel de funciones: interpolación acotada reutilizable en `functions.ts` y `fnrail.ts`, incluidos los extremos.
- Entradas numéricas: validador decimal explícito, rechazo de entradas vacías e inválidas. Validación de evidencias múltiples sin contar duplicados.
- Trazador: explicación de secantes/tangentes corregida; oculta la curva futura en el panel, limita marcadores al recorrido observado, oculta tasa durante el reto y limita el avance simulado ante puntos de control pendientes. Conserva sincronización horizontal de la base. La geometría 3D futura sigue siendo visible: no se afirma que las predicciones estén completamente cegadas.
- Estación 7: registra parámetros al predecir y al contrastar. Distingue respuesta al ejemplo de referencia y modelo modificado; no afirma que una respuesta fija corresponda necesariamente a un modelo modificado. Sigue pendiente generar retroalimentación dinámica para cada modelo y verificar la experiencia 3D.
- Portada minimalista, contenidos por estaciones, recursos complementarios (enlaces; no se verificó disponibilidad externa), configuración, créditos, pantalla completa con alternativa informativa y acceso a modo 2D.
- `?debug=1`: clave de progreso distinta, acceso a estaciones y paneles desde el HUD/pausa, informes de prueba identificados como sin validez académica. No es autenticación. Preferencias de interfaz compartidas. No incluye reinicio individual ni inspector de colliders.
- Se marca consulta de materiales antes del diagnóstico y se advierte en el reporte; los indicadores no representan una línea de base independiente en ese caso.
- Service worker: navegación network-first, copia offline de HTML, caché versionada durante compilación, eliminación por patrones propios y desregistro limitado al script de la aplicación en desarrollo. No toca LocalStorage.
- Metadatos y README: cinco retos iniciales y cinco finales, versión 4.1.0.

## Validaciones realizadas
- 10 pruebas de matemática original y 11 grupos de funciones: superados con ejecución adaptada de TypeScript global; sustituto vacío de Three.js para la importación de layout que no participa en los cálculos.
- `tests/recovery.test.ts`: 4 grupos superados (interpolación, entradas, tasas/puntos de control, evidencias).
- Análisis sintáctico TypeScript/TSX: 75 archivos, 0 errores. `node --check public/sw.js`: correcto.
- `npm ci --offline --ignore-scripts --no-audit --no-fund`: falló ENOTCACHED (yallist 3.1.1). No se verificaron compilación, comprobación completa de tipos, suite de interfaz, renderizado WebGL, interacción táctil, despliegue ni funcionamiento offline real.

## Pendientes
Personaje articulado con archivo real, embarcadero y nuevas cinemáticas, corrección visual de pies, audio natural, HUD integral, integración de retos nuevos dentro de estaciones, feedback de predicciones dinámico, ocultación completa de respuestas futuras en el entorno, validación visual y móvil. Esta es una versión de recuperación 4.1, no una V5 completa. No se modificó INFORME.md.

Para probar: `npm ci`, `npm run check`, `npm run build`, `npm run preview`. Probar la URL con `?debug=1` y sin ese parámetro en ventanas independientes. Verificar que no se crucen las partidas. Conservar respaldo de main y no superponer archivos de ambas arquitecturas.

## Parche de compatibilidad de pruebas (Node.js 26)
- `game.test.ts`, `v2.test.ts`, `v3.test.ts`, `tracer.test.ts` y `world.test.ts`: instalación de un navegador simulado con `Object.defineProperty`, sin asignar a un getter de solo lectura. Los mocks de animación de las cuatro suites que simulan el motor se configuran incondicionalmente.
- Las siete suites que usan almacenamiento simulado lo instalan mediante `Object.defineProperty` para evitar depender del almacenamiento global nativo de Node.
- Se eliminó la importación duplicada de `assert` de `v3.test.ts`.
- `station7.test.tsx`: se actualizó una aserción de retroalimentación al mensaje de referencia de V4.1 y se añadió una comprobación de los parámetros observados registrados; no se eliminó la comprobación de la explicación matemática.
- Validación de este parche: sintaxis y transpilación aislada de los diez archivos de prueba correctas; ejecución aislada de los cinco bloques de mocks con getters globales simulados, correcta. Entorno Node 22.16.0, no Node 26.8.2. La suite completa sigue sin reproducirse aquí: `npm ci --offline` falla por falta de yallist. La compilación de producción de la base fue reportada como exitosa por el usuario antes de este parche; no se repitió aquí. No se cambió `src/`, `public/`, dependencias ni configuración del despliegue.
