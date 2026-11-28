/** Pruebas V3: evidencia, tasa media, puerta del diagnóstico, rutas validadas, válvulas, escáner, persistencia e informe separado (npx tsx tests/v3.test.ts). */
const g = globalThis as any;
const ctx2d = new Proxy({}, { get: () => () => ({ width: 10 }), set: () => true });
const canvas: any = { width: 1280, height: 720, clientWidth: 1280, clientHeight: 720, style: {}, getContext: () => ctx2d, addEventListener() {}, removeEventListener() {} };
canvas.parentElement = canvas;
g.document = { createElement: () => canvas, addEventListener() {}, removeEventListener() {}, hidden: false, pointerLockElement: null, exitPointerLock() {} };
g.window = g; g.window.innerWidth = 1280; g.window.innerHeight = 720; g.window.addEventListener = () => {}; g.window.removeEventListener = () => {};
const store: Record<string, string> = {};
Object.defineProperty(g, 'localStorage', { value: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } }, configurable: true, writable: true });
g.matchMedia = () => ({ matches: false });
g.ResizeObserver = class { observe() {} disconnect() {} };
// Node exposes navigator as a getter; install a deterministic mock without assigning to it.
Object.defineProperty(g, 'navigator', { value: { hardwareConcurrency: 8 }, configurable: true, writable: true });
// Frame mocks are unconditional, including when Node already provides navigator.
g.requestAnimationFrame = () => 0;
g.cancelAnimationFrame = () => {};
import assert from 'node:assert/strict';

const run = async () => {
  const A = await import('../src/data/assessment');
  const state = await import('../src/core/state');
  const { NavGrid } = await import('../src/engine/nav');
  const { valveStep } = await import('../src/core/lab');
  const { analyseMarks, heightAt } = await import('../src/ui/Scanner');
  const mech = await import('../src/core/mech');
  const R = await import('../src/data/riverData');
  const ok = (m: string) => console.log('ok - ' + m);

  // 1 · evidencia: ya no basta con que contenga el día correcto (V2 usaba some())
  assert.equal(A.evidenceOk([4], [0, 1, 2, 3, 4, 5, 6]), false);
  assert.equal(A.evidenceOk([4], []), false);
  assert.equal(A.evidenceOk([4], [4, 2]), false);
  assert.equal(A.evidenceOk([4], [2]), false);
  assert.equal(A.evidenceOk([4], [4]), true);
  for (const ph of ['pre', 'post'] as const) {
    const c = A.buildTask('conclusion', ph);
    const mx = c.statements![c.answerCm].evidence;
    assert.ok(A.checkAnswer(c, { statement: c.answerCm, evidence: mx }));
    assert.ok(!A.checkAnswer(c, { statement: c.answerCm, evidence: [0, 1, 2, 3, 4, 5, 6] }), 'seleccionar todos los días no es correcto');
  }
  ok('evidencia: solo el conjunto pertinente de días es válido');

  // 2 · tasa de variación: datos distintos en pre/post, mismo tipo de tarea
  const rp = A.buildTask('rate', 'pre'), rq = A.buildTask('rate', 'post');
  assert.equal(rp.answerCm, 15); assert.equal(rq.answerCm, 55);
  assert.ok(A.checkAnswer(rp, { value: 15 }) && !A.checkAnswer(rp, { value: 30 }));
  assert.equal(A.TASK_KINDS.length, 5);
  assert.ok(A.TASK_SKILLS.rate.includes('tasa'));
  ok('tasa media: tarea equivalente con datos distintos');

  // 3 · puerta del diagnóstico (3D y modo accesible comparten openPanel)
  state.resetProgress();
  const p0 = state.getState().progress;
  assert.equal(state.canOpenPanel('s2_console', p0), false);
  assert.equal(state.canOpenPanel('s1_sensor', p0), false);
  assert.equal(state.canOpenPanel('s5_c3', p0), false);
  assert.equal(state.canOpenPanel('s1_diag', p0), true);
  assert.equal(state.openPanel('s2_console'), false); assert.equal(state.getState().panel, null);
  assert.equal(state.openPanel('s1_diag'), true); assert.equal(state.getState().panel, 's1_diag');
  state.closePanel('otro'); assert.equal(state.getState().panel, 's1_diag', 'closePanel(only) no cierra otro panel');
  state.closePanel('s1_diag'); assert.equal(state.getState().panel, null);
  state.markDone('s1_diag');
  assert.equal(state.openPanel('s2_console'), true); state.closePanel();
  ok('puerta del diagnóstico + closePanel acotado');

  // 4 · persistencia: hitos guardados al instante y migración de partidas con 4 retos
  state.patchProgress((p) => ({ s2Points: p.s2Points.map((_, i) => i < 3), s2Values: p.s2Values.map((_, i) => (i < 3 ? R.OFFICIAL_CM[i] : null)) }));
  state.markDone('s1_sensor');
  const saved = JSON.parse(store['sinuquest.v1']);
  assert.ok(saved.items.s1_sensor.done && saved.items.s1_diag.done, 'markDone guarda sin esperar el temporizador');
  const old = { ...saved, diag: { pre: { compare: { firstAnswer: '1', firstCorrect: true, attempts: 1, correct: true, hints: 0 } }, post: {} }, s3Seen: [true] };
  const merged = state.mergeProgress(old);
  assert.equal(merged.diag.pre.compare!.answered, true); assert.equal(merged.s3Seen.length, 6); assert.equal(merged.s2Points.length, 7);
  assert.equal(state.phaseDone(merged, 'pre'), false, 'una partida de 4 retos conserva el progreso pero pide el reto nuevo');
  ok('persistencia y migración sin pérdida de progreso');

  // 5 · navegación: todos los segmentos válidos, destinos inaccesibles, esquinas
  const box = (minx: number, maxx: number, minz: number, maxz: number) => ({ minx, maxx, minz, maxz });
  const g1 = new NavGrid(box(0, 20, 0, 20), [box(8, 12, 0, 14)], 0.6, 0.5);
  assert.equal(g1.los({ x: 5, z: 5 }, { x: 15, z: 5 }), false, 'la línea recta atraviesa el muro');
  assert.equal(g1.los({ x: 5, z: 16 }, { x: 15, z: 16 }), true);
  const g2 = new NavGrid(box(0, 20, 0, 20), [box(5, 9, 5, 9)], 0.6, 0.5);
  assert.equal(g2.los({ x: 3, z: 10.3 }, { x: 10.3, z: 3 }), false, 'esquina inflada: no se corta');
  const inBox = g2.findEx({ x: 1, z: 1 }, { x: 7, z: 7 })!;
  assert.ok(g2.validate(inBox.path), 'destino dentro de un collider: ruta válida hasta el punto libre más cercano');
  const startIn = g2.findEx({ x: 5.2, z: 7 }, { x: 18, z: 18 })!;
  assert.ok(startIn && g2.validate(startIn.path), 'inicio pegado a un muro: ruta válida');
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let checked = 0;
  for (let n = 0; n < 150; n++) {
    const boxes = Array.from({ length: 6 }, () => { const x = rnd() * 36, z = rnd() * 26; return box(x, x + 1 + rnd() * 6, z, z + 1 + rnd() * 5); });
    const g = new NavGrid(box(0, 40, 0, 30), boxes, 0.62, 0.5);
    const a = { x: rnd() * 40, z: rnd() * 30 }, b = { x: rnd() * 40, z: rnd() * 30 };
    const r = g.findEx(a, b);
    if (r) { assert.ok(g.validate(r.path), `ruta ${n} atraviesa un obstáculo`); checked++; }
  }
  assert.ok(checked > 100);
  ok(`rutas: ${checked} trayectos aleatorios con todos los segmentos validados`);

  // 6 · válvulas del laboratorio
  const v1 = valveStep([240, 300, 450, 150], [true, false, true, false], [false, true, false, true]);
  assert.deepEqual(v1.next, [250, 290, 450, 150]); assert.deepEqual(v1.closeIn, [true, false, false, false]); assert.ok(v1.closed);
  assert.deepEqual(valveStep([300], [true], [true]).next, [300], 'entrada y desagüe se compensan');
  ok('válvulas: entrada sube, desagüe baja, límites cierran');

  // 7 · escáner de la vagoneta
  const an = analyseMarks(R.OFFICIAL_CM, 0, 2);
  assert.deepEqual([an.delta, an.days, an.rate], [90, 2, 45]);
  assert.equal(heightAt(R.OFFICIAL_CM, 0.5), 260);
  assert.equal(analyseMarks(R.OFFICIAL_CM, 3, 3).rate, null);
  ok('escáner: diferencia y tasa media entre marcas');

  // 8 · estado de mecanismos
  mech.resetMech(); mech.setMech('x', { a: 1 }); assert.equal(mech.getMech('x').a, 1); mech.resetMech('x'); assert.equal(mech.getMech('x').a, undefined);
  ok('estado vivo de mecanismos');

  // 9 · informe con indicadores separados
  state.recordCheck('s1_ruler', false); state.recordCheck('s1_ruler', true); state.markDone('s1_ruler'); state.recordHint('s1_ruler');
  const rep = state.computeReport(state.getState().progress);
  assert.equal(rep.breakdown.incorrectAnswers, 1); assert.equal(rep.breakdown.activitiesRetried, 1); assert.equal(rep.breakdown.hintsUsed, 1);
  assert.equal(rep.breakdown.diagnosticPre.total, 5);
  assert.equal(rep.breakdown.finalVerification.done, false);
  ok('informe: diagnóstico, primer intento, incorrectas, reintentos, pistas y desempeño final por separado');

  console.log('\nPruebas V3 superadas');
  process.exit(0);
};
run().catch((e) => { console.error('FALLO', e); process.exit(1); });
