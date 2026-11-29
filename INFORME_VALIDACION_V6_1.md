# Validación V6.1 Fusion

Verificación local de esta entrega, distinta de los informes históricos de Sonnet y V6-A.

- `npm ci --offline`: falló por paquetes ausentes en caché (ENOTCACHED, yallist).
- `npm ci` con acceso de red y tiempo limitado: no completó la descarga de dependencias.
- `npm run check`: no completado; TypeScript no encontró las declaraciones de `node` (TS2688).
- `npm run build`: no completado; Vite no instalado.
- Transpilación de sintaxis de los 84 archivos TS/TSX de fuentes, pruebas y configuración con el compilador TypeScript global: 0 errores de sintaxis. Esto no sustituye al chequeo de tipos.
- `tests/math.test.ts`: 10 casos aprobados, transpilados a CommonJS y ejecutados con Node, sin dependencias externas.
- `tests/fusion61.test.ts`: 6 grupos de comprobaciones locales, incluida la conservación binaria de Ribera, lógica de regla, ordenamiento, coordenadas y progresión; la detección de transporte excluye únicamente la migración que elimina un antiguo descubrimiento de la lancha.

Pendientes en un equipo con dependencias: `npm ci`, `npm run check`, `npm run build`, prueba de navegador (PC y móvil), recorrido normal y debug. Las pruebas con Three.js, React y jsdom no fueron ejecutadas aquí. No se afirma que esta versión esté completamente validada.
