# Informe de pruebas V6.0

## Ejecutado de verdad
| Comando | Resultado |
| --- | --- |
| `npm ci` | correcto (0 vulnerabilidades) |
| `npm run check` (`tsc --noEmit` + 12 suites) | **código de salida 0** |
| `npm run build` | correcto (`dist/index.html` único + sello del service worker) |

Las 11 suites originales (`math, world, game, v2, v3, ui, functions, tracer, station7, recovery, fusion`) pasan **sin cambiar sus criterios**.

### `tests/v6.test.ts` (nueva, 100 % automática, sin navegador)
- `ribera.glb` y `Ribera.blend` conservan su hash SHA-256 de la V5.1; se conservan `.blend1`, `.png` y `.gif`.
- Ninguna mecánica ni texto de transporte acuático en `src/` (se ignoran comentarios; se excluye solo la migración que **elimina** un descubrimiento heredado).
- Introducción: escena 1 → 2 → 3 → control (con las duraciones previstas), la cámara se desplaza >20 unidades, Ribera pasa a `curious`, SINU-01 dice la línea de la misión, el estudiante termina en el mirador (x < −60), lejos de la Base.
- Omitir la cinemática; «Continuar» no la repite.
- Sendero: ruta A* de la Base al mirador y de regreso a la terminal de diagnóstico; la ruta solo usa el sendero; cada tramo del sendero es transitable punto a punto; puntos fuera del sendero quedan bloqueados; el terreno (máx. 0,95 m) queda bajo las tablas (1,5 m).
- Activar el instrumento: se descubre `registros`, la libreta aparece en la mano, el gesto `write` llega a peso >0,7, termina y devuelve el control.
- Gestos: peso con cambios suaves (<0,08 por fotograma), brazos arriba en `cheer` y retorno al reposo, apoyo de pies/escala correctos.

## NO ejecutado / limitaciones
- **No hubo prueba visual**: Chromium no arranca en este entorno (faltan `libnspr4`, `libnss3`, etc.; sin permisos para instalarlos). **No hay capturas.** Nada de lo visual (colores, proporciones, aspecto de paneles, orientación de las hojas de palma, legibilidad de letreros, gestos) está confirmado a ojo.
- Las pruebas usan un `canvas` simulado: no validan WebGL, sombras, rendimiento ni audio real.
- No se probó en móviles ni tabletas; el acoplamiento de los 4 paneles de la Estación 1 en pantallas pequeñas no está verificado visualmente.
- Voz: depende del navegador; sin voces instaladas solo hay subtítulos.
- Ver `CAMBIOS_V6.md` para la lista completa de lo no implementado.
