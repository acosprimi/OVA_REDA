/** V4 · Pruebas del módulo matemático (src/data/functions.ts). Ejecutar: npx tsx tests/functions.test.ts */
import assert from 'node:assert/strict';
import {
  classifyIntervals, describeFn, evalFn, extremaOnDomain, fitLinear, fitQuadratic, fmtNum, fnConst, fnLin, fnQuad,
  interpPiecewise, isSymmetricPair, meanAbsError, meanRateFn, perDayErrors, roundDisplay, sampleFn, slopeAt,
  symmetryPartner, vertex,
} from '../src/data/functions';

let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log('ok -', name); };
const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} !≈ ${b}`);

const L4 = fnQuad(-0.1, 0.6, 2.0); // h(x) = −0,10x² + 0,60x + 2,00 (ejemplo del nivel 4)
const L2 = fnLin(0.3, 2.0); // h(x) = 0,30x + 2,00 (ejemplo del nivel 2)

t('evaluación directa: constante, lineal y cuadrática', () => {
  assert.equal(evalFn(fnConst(2.5), 4), 2.5);
  near(evalFn(L2, 6), 3.8);
  near(evalFn(L4, 3), 2.9);
  // la cuadrática se EVALÚA, punto por punto (sin interpolaciones que alteren la curva)
  near(evalFn(L4, 1.5), -0.1 * 2.25 + 0.9 + 2.0);
});

t('caso con coeficiente cuadrático cero (a = 0)', () => {
  const deg = fnQuad(0, 0.4, 1.5);
  near(evalFn(deg, 5), 3.5, 1e-12); // comportamiento lineal
  assert.equal(vertex(deg), null); // sin vértice: no es una parábola
  near(slopeAt(deg, 3), 0.4);
  // ajuste cuadrático sobre datos colineales → degenera a lineal
  const xs = [0, 1, 2, 3, 4];
  const ys = xs.map((x) => 0.5 * x + 1);
  const f = fitQuadratic(xs, ys);
  assert.equal(f.degenerate, true);
  near(f.b, 0.5);
  near(f.c, 1);
  near(f.mae, 0, 1e-9);
});

t('tasa media de variación', () => {
  near(meanRateFn(L2, 0, 6), 0.3); // lineal: la tasa es b en cualquier intervalo
  near(meanRateFn(L2, 2, 5), 0.3);
  near(meanRateFn(L4, 0, 6), 0); // mismo nivel en los extremos: tasa neta 0 con subidas y bajadas
  near(meanRateFn(L4, 2, 3), 0.1);
  near(meanRateFn(L4, 3, 4), -0.1);
  assert.ok(Number.isNaN(meanRateFn(L2, 3, 3))); // sin tiempo transcurrido no hay tasa
  const c = fnConst(3.1);
  near(meanRateFn(c, 1, 6), 0); // constante: tasa 0 entre cualquier par de días
});

t('vértice y simetría', () => {
  const v = vertex(L4)!;
  near(v.x, 3);
  near(v.y, 2.9);
  near(symmetryPartner(L4, 1)!, 5);
  assert.ok(isSymmetricPair(L4, 2, 4));
  assert.ok(isSymmetricPair(L4, 0, 6));
  assert.equal(isSymmetricPair(L4, 1, 4), false);
  assert.equal(symmetryPartner(L2, 2), null); // la lineal no tiene eje de simetría parabólico
});

t('máximos y mínimos dentro del dominio', () => {
  const e1 = extremaOnDomain(L4, 0, 6);
  near(e1.max.y, 2.9);
  near(e1.max.x, 3); // vértice dentro del dominio: máximo
  near(e1.min.y, 2.0);
  assert.deepEqual(e1.minAt.sort(), [0, 6]); // mínimos en los extremos
  // vértice FUERA del dominio: los extremos deciden
  const up = fnQuad(1, 0, 0); // x², vértice en 0
  const e2 = extremaOnDomain(up, 1, 3);
  near(e2.min.y, 1);
  near(e2.min.x, 1);
  near(e2.max.y, 9);
  // parábola con mínimo interior
  const down = fnQuad(0.5, -3, 6);
  const e3 = extremaOnDomain(down, 0, 6);
  near(e3.min.x, 3);
  near(e3.min.y, 1.5);
  near(e3.max.y, 6);
  assert.deepEqual(e3.maxAt.sort(), [0, 6]);
});

t('intervalos crecientes, decrecientes y constantes', () => {
  const iv = classifyIntervals(sampleFn(L4, 0, 6, 1));
  assert.deepEqual(iv.map((x) => x.kind), ['creciente', 'creciente', 'creciente', 'decreciente', 'decreciente', 'decreciente']);
  assert.deepEqual(iv.map((x) => roundDisplay(x.rate, 2)), [0.5, 0.3, 0.1, -0.1, -0.3, -0.5]);
  const flat = classifyIntervals(sampleFn(fnConst(2.2), 0, 6, 1));
  assert.ok(flat.every((x) => x.kind === 'constante' && x.rate === 0));
});

t('representación por tramos: interpolación, no registros nuevos', () => {
  const data = [2.4, 2.8, 3.3, 3.0, 3.6, 3.2, 2.7];
  near(interpPiecewise(data, 2.5), 3.15, 1e-12); // 3,3 + (−0,3)·0,5 = 3,15
  near(interpPiecewise(data, 5.5), 2.95);
  near(interpPiecewise(data, 0), 2.4);
  near(interpPiecewise(data, 6), 2.7);
});

t('errores de modelación y MAE', () => {
  const model = [2.1, 2.9, 3.4];
  const data = [2.0, 3.0, 3.0];
  const err = perDayErrors(model, data);
  assert.deepEqual(err.map((e) => roundDisplay(e, 2)), [0.1, -0.1, 0.4]);
  near(meanAbsError(err), 0.2, 1e-12);
  near(meanAbsError([]), 0);
});

t('ajuste lineal por mínimos cuadrados (exacto en datos colineales)', () => {
  const xs = [0, 1, 2, 3, 4, 5, 6];
  const ys = xs.map((x) => 0.3 * x + 2.0);
  const f = fitLinear(xs, ys);
  near(f.b, 0.3);
  near(f.c, 2.0);
  near(f.mae, 0, 1e-9);
});

t('ajuste cuadrático: recupera la parábola y verifica ecuaciones normales', () => {
  const xs = [0, 1, 2, 3, 4, 5, 6];
  const ys = xs.map((x) => evalFn(L4, x));
  const f = fitQuadratic(xs, ys);
  near(f.a, -0.1, 1e-9);
  near(f.b, 0.6, 1e-9);
  near(f.c, 2.0, 1e-9);
  near(f.mae, 0, 1e-9);
  // con ruido: los residuos son ortogonales a 1, x y x² (condición de mínimos cuadrados)
  const noisy = ys.map((y, i) => y + [0.05, -0.07, 0.02, 0.06, -0.04, -0.03, 0.01][i]);
  const g = fitQuadratic(xs, noisy);
  const res = g.errors;
  near(res.reduce((a, b) => a + b, 0), 0, 1e-9);
  near(res.reduce((a, b, i) => a + b * xs[i], 0), 0, 1e-9);
  near(res.reduce((a, b, i) => a + b * xs[i] * xs[i], 0), 0, 1e-9);
});

t('pendiente instantánea ≠ tasa media (nivel 4)', () => {
  near(slopeAt(L4, 3), 0); // tangente horizontal en el vértice
  near(meanRateFn(L4, 2, 3), 0.1); // …pero la tasa del intervalo vecino no es 0
  near(meanRateFn(L4, 3, 4), -0.1);
  near(slopeAt(L2, 2.7), 0.3); // lineal: pendiente constante = tasa media
});

t('formato de fórmulas (solo presentación)', () => {
  assert.equal(describeFn(L4), 'h(x) = \u22120,10x² + 0,60x + 2,00');
  assert.equal(describeFn(L2), 'h(x) = 0,30x + 2,00');
  assert.equal(describeFn(fnConst(2.5)), 'h(x) = 2,50');
  assert.equal(describeFn(fnLin(-0.2, 3.8)), 'h(x) = \u22120,20x + 3,80');
  assert.equal(fmtNum(-0.5, 2), '\u22120,50');
  assert.equal(roundDisplay(2.675, 2), 2.68);
});

console.log(`\n${n} pruebas del módulo matemático superadas`);
