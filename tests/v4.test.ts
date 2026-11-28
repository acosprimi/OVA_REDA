/**
 * V4 · Pruebas de integración: sincronización del trazador, inmutabilidad de los datos,
 * independencia del progreso de la Estación 7, compatibilidad con partidas anteriores,
 * ajustes de referencia y funcionamiento de las actividades en entorno sin DOM (modo accesible).
 * Ejecutar: npx tsx tests/v4.test.ts
 */
const g = globalThis as any;
const store: Record<string, string> = {};
g.localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } };
g.window = g; g.window.addEventListener = () => {}; g.window.removeEventListener = () => {}; g.window.clearTimeout = clearTimeout; g.window.setTimeout = setTimeout;
g.document = { addEventListener() {}, removeEventListener() {} };
g.matchMedia = () => ({ matches: false });
g.navigator = g.navigator ?? { hardwareConcurrency: 8 };

import assert from 'node:assert/strict';

const run = async () => {
  const { OFFICIAL_CM, officialLevels } = await import('../src/data/riverData');
  const tracer = await import('../src/core/tracer');
  const state = await import('../src/core/state');
  const modeling = await import('../src/data/modeling');
  const fn = await import('../src/data/functions');
  const ok = (m: string) => console.log('ok - ' + m);
  const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} !≈ ${b}`);

  /* 1 · sincronización del trazador: la tabla se llena con los valores EXACTOS de los nodos al pasar cada día */
  state.resetProgress();
  const nodes = officialLevels().map((cm) => cm / 100);
  let st = tracer.freshTracer();
  st = { ...st, active: true, source: 'oficial', nodes: [...nodes], checkpoints: tracer.defaultCheckpoints() };
  // predicción registrada cuando el punto de control se abre (día ≥ 1) y antes de llegar al día 2
  for (let day = 0; day <= 6; day += 0.25) {
    const i = Math.min(6, Math.floor(day));
    const f = day - i;
    const h = i < 6 ? nodes[i] + (nodes[i + 1] - nodes[i]) * f : nodes[6];
    st = tracer.tracerStep(st, day, h, 20, 0.1, 0.55);
    if (day >= 1 && st.checkpoints[0].status === 'abierto' && st.checkpoints[0].prediction === null) st = tracer.tracerPredict(st, 0, 3.3);
    if (day >= 3 && st.checkpoints[1].status === 'abierto' && st.checkpoints[1].prediction === null) st = tracer.tracerPredict(st, 1, 3.0); // predicción INCORRECTA a propósito
  }
  assert.deepEqual(st.table, nodes.map((v) => fn.roundDisplay(v, 2)));
  assert.deepEqual(st.segs.map((s) => s.done), [true, true, true, true, true, true]);
  assert.deepEqual(st.segs.map((s) => s.kind), ['creciente', 'creciente', 'decreciente', 'creciente', 'decreciente', 'decreciente']);
  assert.deepEqual(st.segs.map((s) => fn.roundDisplay(s.rate!, 2)), [0.4, 0.5, -0.3, 0.6, -0.4, -0.5]);
  assert.equal(st.done, true);
  assert.equal(st.checkpoints[0].status, 'resuelta');
  assert.equal(st.checkpoints[0].ok, true, 'predicción 3,30 en el día 2: acertada');
  assert.equal(st.checkpoints[1].status, 'resuelta');
  assert.equal(st.checkpoints[1].ok, false, 'predicción incorrecta permitida y contrastada (día 5 = 3,20)');
  near(st.distM, 25 * 0.55, 1e-6); // distancia física acumulada, distinta del tiempo matemático (6 días)
  ok('trazador: tabla por nodos exactos, intervalos, predicciones y distancia física');

  /* 2 · marcas A/B y tasa media entre puntos seleccionados */
  st = { ...st, day: 3.2, h: 3.0 };
  st = tracer.tracerMark(st, 'a'); // día más cercano: 3 → 3,00 m
  st = { ...st, day: 5.7 };
  st = tracer.tracerMark(st, 'b'); // día más cercano: 6 → 2,70 m
  assert.equal(st.a!.day, 3);
  near(st.a!.h, 3.0);
  assert.equal(st.b!.day, 6);
  near(st.rateAB!, (2.7 - 3.0) / 3, 1e-12);
  const same = tracer.tracerMark({ ...st, day: 3.4 }, 'b'); // B en el día 3: mismo día → sin tasa
  near(same.rateAB!, 0, 1e-12);
  ok('trazador: marcas A/B y tasa media del intervalo');

  /* 3 · los datos oficiales permanecen inmutables tras todo el proceso */
  assert.deepEqual([...OFFICIAL_CM], [240, 280, 330, 300, 360, 320, 270]);
  const copia = officialLevels();
  copia[0] = 1;
  assert.equal(OFFICIAL_CM[0], 240);
  assert.deepEqual([...modeling.RIVER_M], OFFICIAL_CM.map((c) => c / 100));
  ok('datos originales inmutables (centímetros enteros)');

  /* 4 · estación 7: valores de referencia de los niveles */
  assert.deepEqual(modeling.l2Values().map(fn.roundDisplay), [2, 2.3, 2.6, 2.9, 3.2, 3.5, 3.8].map((v) => fn.roundDisplay(v)));
  assert.deepEqual(modeling.l4Rates().map((v) => fn.roundDisplay(v, 2)), [0.5, 0.3, 0.1, -0.1, -0.3, -0.5]);
  const v4 = fn.vertex(fn.fnQuad(-0.1, 0.6, 2.0))!;
  near(v4.x, 3);
  near(v4.y, 2.9);
  // el ejemplo del nivel 4 NO es un modelo del río: contra los registros deja MAE 0,5 m
  // (ese descubrimiento motiva el nivel 5); contra sus propios valores el error es 0
  const cmp = modeling.compareModel(fn.fnQuad(-0.1, 0.6, 2.0));
  near(cmp.mae, 0.5, 1e-9);
  const propia = modeling.compareModel(fn.fnQuad(-0.1, 0.6, 2.0), modeling.l4Values());
  near(propia.mae, 0, 1e-9);
  // ajustes de referencia calculados por código: verificación matemática (ecuaciones normales)
  const { lin, quad } = modeling.referenceFits();
  const xs = modeling.RIVER_M.map((_, i) => i);
  for (const f of [lin, quad]) {
    near(f.errors.reduce((a, b) => a + b, 0), 0, 1e-8);
    near(f.errors.reduce((a, b, i) => a + b * xs[i], 0), 0, 1e-8);
  }
  near(quad.errors.reduce((a, b, i) => a + b * xs[i] * xs[i], 0), 0, 1e-8);
  assert.ok(quad.mae <= lin.mae + 1e-12, 'con estos datos el cuadrático no es peor; pero eso no lo hace "mejor modelo" por principio');
  ok('estación 7: ejemplos de los niveles y mínimos cuadrados verificados');

  /* 5 · progreso de la estación 7 independiente de la evaluación principal */
  state.resetProgress();
  const antes = state.computeReport(state.getState().progress);
  state.patchProgress((p) => ({
    s7: { ...p.s7, openedAt: Date.now(), levels: { n1: { done: ['n1_c1', 'n1_c2'], attempts: 1, log: [{ id: 'n1_c1', t: 1, phase: 'aplica' }] } } },
  }));
  const despues = state.computeReport(state.getState().progress);
  assert.equal(despues.doneCount, antes.doneCount);
  assert.equal(despues.complete, antes.complete);
  assert.deepEqual(despues.breakdown, antes.breakdown);
  assert.equal(state.getState().progress.s7.levels.n1.done.length, 2);
  ok('progreso de la estación 7 no modifica el informe principal');

  /* 6 · compatibilidad con partidas anteriores (migración sin pérdida) */
  const oldSave = {
    version: 1, started: true, unlocked: 2, station: 2,
    items: { s1_diag: { checks: 1, wrong: 0, hints: 0, done: true } },
    s2Points: [true, true, true, false, false, false, false],
    s2Values: [240, 280, 330, null, null, null, null],
    s3Seen: [true, false, false, false, false, false],
    exp: [240, 280, 330, 300, 360, 320, 270],
    expPred: {}, expPredOk: {}, journal: [], tutorialDone: true,
    claim: { verdict: null, evidence: [] }, playedMs: 1000,
    introDone: true, diag: { pre: {}, post: {} },
    report: { evidence: ['max'], text: 'mi texto', selfCheck: [true, false, false, false], savedAt: 42 },
  };
  const mig = state.mergeProgress(oldSave as any);
  assert.deepEqual(mig.s7, { openedAt: null, levels: {} });
  assert.deepEqual(mig.expLog, []);
  assert.equal(mig.report.rubricSelf, null);
  assert.equal(mig.report.text, 'mi texto'); // nada se pierde
  assert.equal(mig.unlocked, 2);
  assert.equal(mig.items.s1_diag.done, true);
  // una partida NUEVA con rúbrica diligenciada la conserva
  const conRub = state.mergeProgress({ ...oldSave, report: { ...oldSave.report, rubricSelf: [2, 1, 2, 1] }, s7: { openedAt: 5, levels: { n2: { done: ['n2_c1'], attempts: 0, log: [] } } } } as any);
  assert.deepEqual(conRub.report.rubricSelf, [2, 1, 2, 1]);
  assert.equal(conRub.s7.levels.n2.done.length, 1);
  ok('migración de partidas antiguas y nuevas (LocalStorage)');

  /* 7 · puertas de acceso: diagnóstico primero; estación 7 solo tras el recorrido principal */
  state.resetProgress();
  const p0 = state.getState().progress;
  assert.equal(state.canOpenPanel('s7', p0), false, 'la estación 7 exige el diagnóstico inicial (como toda actividad)');
  assert.equal(state.canOpenS7(p0), false);
  state.markDone('s1_diag');
  assert.equal(state.canOpenPanel('s7', state.getState().progress), true);
  assert.equal(state.canOpenS7(state.getState().progress), false, 'aún falta el recorrido principal');
  for (const ids of state.STATION_ITEMS) for (const id of ids) state.markDone(id);
  assert.equal(state.canOpenS7(state.getState().progress), true, 'con el informe entregado se abre la estación 7');
  // completar la estación 7 no desbloquea ni altera nada de la expedición
  const u = state.getState().progress.unlocked;
  state.patchProgress((p) => ({ s7: { ...p.s7, levels: { ...p.s7.levels, n5: { done: ['n5_c1', 'n5_c2', 'n5_c3'], attempts: 0, log: [] } } } }));
  assert.equal(state.getState().progress.unlocked, u);
  ok('puertas: diagnóstico antes de enseñar; estación 7 tras el recorrido principal y sin efectos laterales');

  /* 8 · actividades accesibles: la lógica de las actividades corre sin DOM ni WebGL (modo 2D) */
  assert.equal(typeof modeling.paramsMatch, 'function');
  assert.ok(modeling.paramsMatch(fn.fnLin(0.4, 2.2), { b: 0.4, c: 2.2 }));
  assert.equal(modeling.paramsMatch(fn.fnLin(0.4, 2.2), { b: 0.4, c: 2.3 }), false);
  const help = await import('../src/core/tutor');
  assert.equal(help.helpLevelFor(0, 0), 1);
  assert.equal(help.helpLevelFor(0, 1), 2);
  assert.equal(help.helpLevelFor(1, 2), 3);
  assert.ok(help.helpText('tracer', 3).includes('Ejemplo'), 'el nivel 3 usa un ejemplo diferente');
  assert.ok(help.HELP.s7_n4.q.length > 10 && !help.HELP.s7_n4.q.includes('2,90'), 'la orientación no revela la respuesta');
  ok('modo accesible: matemática, retos y ayuda escalonada sin depender del 3D');

  console.log('\nPruebas V4 superadas');
  process.exit(0);
};
run().catch((e) => { console.error('FALLO', e); process.exit(1); });
