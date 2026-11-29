// Sustituye __BUILD_ID__ en dist/sw.js por una huella del contenido compilado (versionado automático de la caché por compilación).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = join(process.cwd(), 'dist');
const html = join(dist, 'index.html');
const sw = join(dist, 'sw.js');
if (!existsSync(html) || !existsSync(sw)) {
  console.warn('stamp-sw: no se encontró dist/index.html o dist/sw.js; nada que hacer.');
  process.exit(0);
}
const id = createHash('sha256').update(readFileSync(html)).digest('hex').slice(0, 12);
const manifest = JSON.parse(readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8'));
const shell = new Set();
function addStatic(key) {
  const chunk = manifest[key];
  if (shell.has(chunk.file)) return;
  shell.add(chunk.file);
  for (const css of chunk.css ?? []) shell.add(css);
  for (const dependency of chunk.imports ?? []) addStatic(dependency);
}
addStatic('index.html');
const src = readFileSync(sw, 'utf8').replace('/*__SHELL__*/', [...shell].map(file => JSON.stringify(file) + ',').join(''));
if (!src.includes('__BUILD_ID__')) {
  console.warn('stamp-sw: sw.js ya tiene versión asignada.');
  process.exit(0);
}
writeFileSync(sw, src.replace("'__BUILD_ID__'", `'${id}'`));
console.log(`stamp-sw: caché sinuquest-${id}`);
