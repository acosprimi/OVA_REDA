/** V4 · Ejecuta todas las suites de pruebas en procesos separados (npx tsx tests/run-all.ts o npm test). */
import { spawnSync } from 'node:child_process';

const files = [
  'tests/math.test.ts',
  'tests/world.test.ts',
  'tests/game.test.ts',
  'tests/v2.test.ts',
  'tests/ui.test.tsx',
  'tests/v3.test.ts',
  'tests/functions.test.ts',
  'tests/v4.test.ts',
];

let failed = 0;
for (const f of files) {
  console.log(`\n━━━ ${f} ━━━`);
  const r = spawnSync('npx', ['tsx', f], { stdio: 'inherit' });
  if (r.status !== 0) {
    failed++;
    console.error(`✗ ${f} falló`);
  }
}
if (failed) {
  console.error(`\n${failed} suite(s) con fallos`);
  process.exit(1);
}
console.log('\nTodas las suites de pruebas superadas');
