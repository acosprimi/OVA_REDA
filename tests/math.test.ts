/** Pruebas de la lógica matemática (ejecutar: npx tsx tests/math.test.ts) */
import assert from 'node:assert/strict';
import { OFFICIAL_CM, OFFICIAL_STATS as S, fmtM, parseMetersToCm, variations, meanRate, EXPERIMENTS, computeStats, officialLevels } from '../src/data/riverData';

let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log('ok -', name); };

t('variaciones consecutivas', () => assert.deepEqual(variations(OFFICIAL_CM), [40, 50, -30, 60, -40, -50]));
t('máximo y mínimo', () => { assert.equal(S.max, 360); assert.deepEqual(S.maxIdx, [4]); assert.equal(S.min, 240); assert.deepEqual(S.minIdx, [0]); });
t('mayor incremento y disminución', () => { assert.equal(S.maxIncIdx, 3); assert.equal(S.maxIncVal, 60); assert.equal(S.maxDecIdx, 5); assert.equal(S.maxDecVal, -50); });
t('rango, neta, conteos', () => { assert.equal(S.range, 120); assert.equal(S.net, 30); assert.equal(S.inc, 3); assert.equal(S.dec, 3); assert.equal(S.zero, 0); });
t('formato es-CO', () => { assert.equal(fmtM(240), '2,4 m'); assert.equal(fmtM(45, { unit: false }), '0,45'); assert.equal(fmtM(-50, { sign: true }), '\u22120,5 m'); assert.equal(fmtM(60, { sign: true }), '+0,6 m'); });
t('parseo decimal', () => { assert.equal(parseMetersToCm('0,45'), 45); assert.equal(parseMetersToCm('-0.5'), -50); assert.equal(parseMetersToCm('+0,9 m'), 90); assert.equal(parseMetersToCm('\u22120,1'), -10); assert.ok(Number.isNaN(parseMetersToCm('abc'))); });
t('tasas medias', () => { assert.equal(meanRate(OFFICIAL_CM, 0, 2), 45); assert.equal(meanRate(OFFICIAL_CM, 3, 6), -10); assert.equal(meanRate(OFFICIAL_CM, 3, 4), 60); });
t('experimentos: datos oficiales no cumplen todos', () => {
  const o = officialLevels();
  assert.equal(EXPERIMENTS[0].check(o), false); assert.equal(EXPERIMENTS[1].check(o), false); assert.equal(EXPERIMENTS[2].check(o), false);
  assert.equal(EXPERIMENTS[3].check(o), false); assert.equal(EXPERIMENTS[4].check(o), false);
});
t('experimentos: soluciones válidas', () => {
  assert.ok(EXPERIMENTS[0].check([200, 220, 240, 260, 280, 300, 320]));
  assert.ok(EXPERIMENTS[1].check([240, 280, 400, 300, 360, 320, 270]));
  assert.ok(EXPERIMENTS[2].check([240, 280, 360, 300, 360, 320, 270]));
  assert.ok(computeStats([240, 280, 360, 300, 360, 320, 270]).maxIdx.length === 2);
  assert.ok(EXPERIMENTS[3].check([240, 240, 330, 300, 360, 320, 270]));
  assert.ok(EXPERIMENTS[4].check([240, 280, 330, 300, 360, 320, 240]));
  assert.equal(EXPERIMENTS[4].check([240, 240, 240, 240, 240, 240, 240]), false);
});
t('datos oficiales inmutables', () => { const a = officialLevels(); a[0] = 999; assert.equal(OFFICIAL_CM[0], 240); });
console.log(`\n${n} pruebas de matemáticas superadas`);
