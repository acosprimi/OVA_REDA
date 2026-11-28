/** Pruebas V4 · módulo matemático (functions.ts): funciones constantes, lineales y cuadráticas, tasas, vértices, simetría, extremos, errores y mínimos cuadrados (npx tsx tests/functions.test.ts). */
import assert from 'node:assert/strict';
import * as F from '../src/data/functions';
import { OFFICIAL_CM } from '../src/data/riverData';
import { CIRCUIT, circuitY } from '../src/world/layout';

const near = (a: number, b: number, tol = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} ≠ ${b}`);
const ok = (m: string) => console.log('ok - ' + m);

// 1 · funciones constantes, lineales y cuadráticas
F.dailyValues(F.EX_CONSTANT).forEach((p) => near(p.y, 2.5));
assert.equal(F.kindOf(F.EX_CONSTANT), 'constante'); assert.equal(F.kindOf(F.EX_LINEAR), 'lineal'); assert.equal(F.kindOf(F.EX_QUAD), 'cuadratica');
F.dailyValues(F.EX_LINEAR).forEach((p, i) => near(p.y, F.EX_LINEAR_VALUES[i], 1e-12, 'lineal día ' + i));
F.dailyValues(F.EX_QUAD).forEach((p, i) => near(p.y, F.EX_QUAD_VALUES[i], 1e-12, 'cuadrática día ' + i));
assert.deepEqual(F.EX_LINEAR_VALUES, [2.0, 2.3, 2.6, 2.9, 3.2, 3.5, 3.8]);
ok('constante, lineal h(x)=0,30x+2,00 y cuadrática h(x)=−0,10x²+0,60x+2,00 reproducen los valores del enunciado');

// 2 · tasas medias de variación
near(F.meanRateQ(F.EX_CONSTANT, 1, 5), 0);
for (let k = 0; k < 6; k++) near(F.meanRateQ(F.EX_LINEAR, k, k + 1), 0.3, 1e-12);
near(F.meanRateQ(F.EX_LINEAR, 0, 6), 0.3, 1e-12); near(F.meanRateQ(F.EX_LINEAR, 2, 5), 0.3, 1e-12);
const rates = F.consecutiveRatesQ(F.EX_QUAD);
[0.5, 0.3, 0.1, -0.1, -0.3, -0.5].forEach((r, i) => near(rates[i], r, 1e-12, 'tasa consecutiva ' + i));
assert.throws(() => F.meanRateQ(F.EX_QUAD, 2, 2), RangeError);
for (const [x1, x2] of [[0, 6], [1, 4], [2.5, 3.5], [-1, 2]]) near(F.meanRateQ(F.EX_QUAD, x1, x2), F.meanRateExactQ(F.EX_QUAD, x1, x2), 1e-12, 'identidad a(x1+x2)+b');
ok('tasas medias: constante 0, lineal +0,30 en cualquier intervalo, cuadrática +0,50…−0,50 (identidad a·(x1+x2)+b)');

// 3 · tasa media ≠ pendiente instantánea
near(F.slopeAt(F.EX_QUAD, 3), 0, 1e-12);
near(F.meanRateQ(F.EX_QUAD, 2, 3), 0.1, 1e-12); near(F.meanRateQ(F.EX_QUAD, 3, 4), -0.1, 1e-12);
assert.notEqual(Math.round(F.meanRateQ(F.EX_QUAD, 3, 4) * 100), Math.round(F.slopeAt(F.EX_QUAD, 3) * 100), 'la tasa del intervalo vecino no es la pendiente en el vértice');
near(F.slopeAt(F.EX_QUAD, 2.5), F.meanRateQ(F.EX_QUAD, 2, 3), 1e-12, 'la media de [2,3] coincide con la pendiente en 2,5 (punto medio), no en 3');
ok('pendiente instantánea en el vértice = 0, tasas de los intervalos adyacentes = ±0,10');

// 4 · vértice, simetría
const v = F.vertex(F.EX_QUAD)!; near(v.x, 3); near(v.y, 2.9, 1e-12); near(F.axisOfSymmetry(F.EX_QUAD)!, 3, 1e-12);
for (const t of [0.5, 1, 2, 3]) near(F.evalQ(F.EX_QUAD, 3 - t), F.evalQ(F.EX_QUAD, 3 + t), 1e-12, 'simetría');
near(F.mirrorX(F.EX_QUAD, 1)!, 5, 1e-12); near(F.evalQ(F.EX_QUAD, 1), F.evalQ(F.EX_QUAD, 5), 1e-12);
for (const q of [{ a: 0.15, b: -0.9, c: 3 }, { a: -0.25, b: 1.5, c: 1 }]) { const w = F.vertex(q)!; near(w.x, -q.b / (2 * q.a)); near(F.evalQ(q, w.x - 0.7), F.evalQ(q, w.x + 0.7), 1e-12); }
ok('vértice (3; 2,90), eje x=3 y simetría h(3−t)=h(3+t)');

// 5 · coeficiente cuadrático cero
const lin = { a: 0, b: 0.3, c: 2 };
assert.equal(F.vertex(lin), null); assert.equal(F.axisOfSymmetry(lin), null); assert.equal(F.mirrorX(lin, 1), null);
assert.equal(F.concavity(lin), 'ninguna'); assert.equal(F.kindOf({ a: 1e-12, b: 0, c: 1 }), 'constante');
assert.deepEqual(F.monotonicIntervals(lin).map((t) => t.trend), ['aumento']);
assert.deepEqual(F.monotonicIntervals({ a: 0, b: -0.2, c: 4 }).map((t) => t.trend), ['disminucion']);
assert.deepEqual(F.monotonicIntervals(F.EX_CONSTANT).map((t) => t.trend), ['constante']);
const e0 = F.extremaInDomain(lin); near(e0.max.y, 3.8, 1e-12); near(e0.min.y, 2, 1e-12);
assert.ok(F.formulaText({ a: 0, b: 0, c: 2.5 }) === 'h(x) = 2,50'); assert.ok(!F.describeFn(lin).includes('NaN'));
ok('a = 0: sin vértice ni simetría; se comporta como recta o constante');

// 6 · máximos y mínimos dentro del dominio; intervalos
const ex = F.extremaInDomain(F.EX_QUAD); near(ex.max.x, 3); near(ex.max.y, 2.9, 1e-12); near(ex.min.y, 2, 1e-12); assert.ok([0, 6].includes(ex.min.x));
const up = { a: 0.1, b: -0.6, c: 4 }; const eu = F.extremaInDomain(up); near(eu.min.x, 3); near(eu.min.y, 3.1, 1e-12); near(eu.max.y, 4, 1e-12);
const outside = { a: -0.1, b: -0.6, c: 4 }; // vértice en x=−3 (fuera del dominio)
const eo = F.extremaInDomain(outside); assert.equal(eo.max.x, 0); assert.equal(eo.min.x, 6);
assert.deepEqual(F.monotonicIntervals(outside).map((t) => t.trend), ['disminucion']);
assert.deepEqual(F.monotonicIntervals(F.EX_QUAD).map((t) => [t.from, t.to, t.trend]), [[0, 3, 'aumento'], [3, 6, 'disminucion']]);
ok('extremos absolutos del dominio (vértice interior o extremos del dominio) e intervalos de crecimiento/decrecimiento');

// 7 · muestreo por evaluación directa
const s = F.sampleFn(F.EX_QUAD); assert.ok(s.every((p) => p.y === F.evalQ(F.EX_QUAD, p.x)), 'cada punto es evaluación directa');
assert.ok(s.some((p) => p.x === 3 && Math.abs(p.y - 2.9) < 1e-12), 'incluye el vértice'); assert.equal(Math.max(...s.map((p) => p.y)), F.evalQ(F.EX_QUAD, 3));
const sv = F.sampleFn({ a: -0.1, b: 0.45, c: 2 }); const vv = F.vertex({ a: -0.1, b: 0.45, c: 2 })!; assert.ok(sv.some((p) => Math.abs(p.x - vv.x) < 1e-12), 'incluye vértices fuera de la malla'); assert.ok(sv.every((p, i) => i === 0 || p.x > sv[i - 1].x));
ok('curvas por evaluación directa, con el vértice exacto');

// 8 · escala coherente con el circuito de datos y rangos seguros
assert.equal(F.RAIL.spacing, CIRCUIT.spacing); assert.equal(F.RAIL.yScale, CIRCUIT.yScale);
OFFICIAL_CM.forEach((cm, i) => { near(F.railXY(i, cm / 100).x, i * CIRCUIT.spacing); near(F.railXY(i, cm / 100).y, circuitY(cm) - CIRCUIT.yBase, 1e-9, 'escala vertical'); });
assert.ok(F.withinBand(F.EX_QUAD) && F.withinBand(F.EX_LINEAR));
assert.equal(F.tryParam(F.EX_LINEAR, 'b', 9).reason, 'rango'); assert.equal(F.tryParam(F.EX_LINEAR, 'b', 1.5).ok, true, 'los reguladores son independientes');
assert.equal(F.tryParam(F.EX_QUAD, 'a', -0.2).ok, true); assert.equal(F.tryParam(F.EX_QUAD, 'c', 5).q.c, 5); assert.equal(F.tryParam(F.EX_QUAD, 'a', 0.05).q.a, 0.05);
// la maqueta se reescala de forma uniforme: todo rango de parámetros cabe sin recortar la curva
for (const q of [{ a: 0.3, b: 1.5, c: 5 }, { a: -0.3, b: -1.5, c: 1 }, F.EX_QUAD]) { const e = F.extremaInDomain(q); const sc = F.fitScale(e.min.y, e.max.y); assert.ok(sc <= 0.4 && (e.max.y - e.min.y) * F.RAIL.yScale * sc <= 11 + 1e-9, 'cabe en 11 unidades'); }
assert.equal(F.fitScale(2, 3.8), 0.4, 'las curvas pequeñas conservan la escala base');
for (let a = -0.3; a <= 0.3001; a += 0.05) for (let b = -1.5; b <= 1.5001; b += 0.25) for (const c of [1, 3, 5]) { const q = { a: F.r2(a), b: F.r2(b), c }; const e = F.extremaInDomain(q); assert.equal(F.withinBand(q), e.min.y >= 0.5 - 1e-9 && e.max.y <= 5.5 + 1e-9); }
ok('misma escala horizontal/vertical que el riel de datos; rangos seguros por parámetro');

// 9 · errores de modelación (originales intactos)
const frozen = Object.freeze([...OFFICIAL_CM]);
const model = { a: 0, b: 0.3, c: 2.4 };
const err = F.modelErrors(frozen, model);
assert.equal(err.length, 7); near(err[0].error, 0); near(err[2].error, 3.0 - 3.3, 1e-12); near(err[6].error, 4.2 - 2.7, 1e-12);
near(F.mae(err), (Math.abs(2.4 - 2.4) + Math.abs(2.7 - 2.8) + Math.abs(3 - 3.3) + Math.abs(3.3 - 3) + Math.abs(3.6 - 3.6) + Math.abs(3.9 - 3.2) + Math.abs(4.2 - 2.7)) / 7, 1e-12, 'EAM a mano');
near(F.rmse(err), Math.sqrt(err.reduce((a, r) => a + r.error ** 2, 0) / 7), 1e-12); near(F.maxAbsError(err), 1.5, 1e-12);
assert.deepEqual([...frozen], [...OFFICIAL_CM]);
ok('errores por día, EAM, RMSE y error máximo');

// 10 · ajustes por mínimos cuadrados calculados por código y verificados
const L = F.fitLinearLS(frozen); near(L.b, 1 / 14, 1e-12, 'pendiente = Sxy/Sxx = 2/28'); near(L.c, 39 / 14, 1e-12, 'intercepto = ȳ − m·x̄'); assert.equal(L.a, 0);
const Q = F.fitQuadraticLS(frozen); near(Q.a, -3 / 35, 1e-12, 'a'); near(Q.b, 41 / 70, 1e-12, 'b'); near(Q.c, 33 / 14, 1e-12, 'c');
assert.ok(F.normalEquationResidual(frozen, L, 1) < 1e-9, 'residuos ortogonales a 1 y x'); assert.ok(F.normalEquationResidual(frozen, Q, 2) < 1e-9, 'residuos ortogonales a 1, x y x²');
const sseL = F.sse(F.modelErrors(frozen, L)); const sseQ = F.sse(F.modelErrors(frozen, Q));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
for (let i = 0; i < 200; i++) { assert.ok(F.sse(F.modelErrors(frozen, { a: 0, b: L.b + rnd() * 0.2, c: L.c + rnd() * 0.4 })) >= sseL - 1e-12, 'ninguna recta cercana mejora el SCE'); assert.ok(F.sse(F.modelErrors(frozen, { a: Q.a + rnd() * 0.05, b: Q.b + rnd() * 0.2, c: Q.c + rnd() * 0.4 })) >= sseQ - 1e-12, 'ninguna parábola cercana mejora el SCE'); }
assert.ok(sseQ <= sseL + 1e-12, 'modelos anidados: el mejor ajuste cuadrático nunca tiene mayor SCE que el lineal (sobre los mismos datos)');
// más parámetros NO implica mejor modelo: una parábola mal elegida es peor que la recta de referencia
assert.ok(F.maeOf(frozen, { a: 0.3, b: -1.5, c: 5 }) > F.maeOf(frozen, L), 'una parábola con parámetros inadecuados ajusta peor que la recta');
near(F.maeOf(frozen, L), 1.9142857142857144 / 7, 1e-9); assert.ok(F.maeOf(frozen, Q) < 0.2 && F.maeOf(frozen, L) < 0.3 && F.maeOf(frozen, L) > 0.2);
assert.throws(() => F.solveLinearSystem([[1, 2], [2, 4]], [1, 2]), /singular/i);
assert.deepEqual([...frozen], [...OFFICIAL_CM], 'los registros originales no se modifican');
ok('mínimos cuadrados: recta (1/14, 39/14), parábola (−3/35, 41/70, 33/14); ecuaciones normales y optimalidad verificadas');

// 11 · formato solo para presentación
assert.equal(F.formulaText(F.EX_QUAD), 'h(x) = −0,10x² + 0,60x + 2,00'); assert.equal(F.formulaText(F.EX_LINEAR), 'h(x) = 0,30x + 2,00'); assert.equal(F.fmtRate2(-0.1), '−0,10 m/día'); assert.equal(F.fmt2(2.9), '2,90');
assert.equal(F.fmt2(F.evalQ(F.EX_QUAD, 3)), '2,90'); assert.equal(F.formulaText({ a: 0, b: -0.3, c: 4.2 }), 'h(x) = −0,30x + 4,20');
ok('formato es-CO (coma decimal, signo menos) solo al presentar');
console.log('\nPruebas V4 de funciones superadas');
