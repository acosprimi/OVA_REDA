# V6.1 Fusion — cambios

Base: `Sonnet.zip` (V6). Fuentes complementarias: `SinuQuest-V5.1-Fusion.zip` y `sin-quest-v6-development.zip` (V6-A).

## Conservado de Sonnet
- Mirador independiente, cinemática de tres escenas de 4/4/5 segundos y control interactivo posterior; instrumento, libreta, sendero peatonal, puente y gestos del personaje.
- Monitor decorativo sin cifras previas al diagnóstico; datos matemáticos, evaluación y actividades existentes de estaciones 3–7.
- Configuración npm, Vercel, PWA, GitHub Actions, contenidos, créditos, modo accesible, narración, bitácora y herramientas debug.
- Los doce archivos de pruebas previos permanecen incluidos. No se han eliminado ni rebajado sus aserciones.

## Recuperado de V5.1
- `src/assets/ribera.glb`, `art/Ribera.blend`, `art/Ribera.blend1`, copiados sin modificación. Los hashes SHA-256 coinciden con los esperados por las pruebas Sonnet V6.

## Portado y adaptado desde V6-A
- Portada 3D con terreno, río, mirador y SINU-01; respaldo SVG permanente. Modo ligero y movimiento reducido mantienen SVG; se libera el renderizador al salir de la portada. No se incorpora el ranking de V6-A.
- S1: comparador visual, regla manipulable mediante puntero y controles +/- (corrección de coordenadas SVG), libreta con ordenamiento de registros y terminal de carga progresiva. No se importa el panel de mirador V6-A que mostraba respuestas antes del diagnóstico.
- S2: colocación de una coordenada en un plano vacío con alternativa mediante botones de día y altura, manteniendo la construcción de siete puntos y la lógica original de brazos robóticos de Sonnet.
- Paneles con ayuda desplegable y temas de instrumento de Sonnet; ajuste de altura para móviles.
- Acceso directo a la siguiente estación tras completar la anterior; el mapa sigue siendo útil para revisitar estaciones. El método comprueba desbloqueo y progreso antes de trasladar al jugador. No se añaden transportes acuáticos.
- Nuevas funciones puras de interacción en `src/data/fusion61.ts` y nueva suite `tests/fusion61.test.ts`.

## Alcance y pendientes
- El recorrido a pie del mirador a la Base existe; entre estaciones se dispone de traslado directo y del ferrocarril original opcional. No se han construido corredores peatonales continuos entre todas las estaciones ni eliminado el ferrocarril original.
- Las estaciones 3–7 no recibieron una transformación pedagógica integral; se preservan las actividades existentes.
- No se agregaron grabaciones naturales ni nuevos recursos externos. Los sonidos siguen siendo los existentes.
- No se validó visualmente la portada, la cinemática, el control móvil ni las escenas WebGL por falta de dependencias en este entorno.
