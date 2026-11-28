/** Pruebas V4 · trazador: lógica pura + sincronización con la vagoneta real (3D sin GPU) (npx tsx tests/tracer.test.ts). */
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

const ok = (m: string) => console.log('ok - ' + m);
const run = async () => {
  const T = await import('../src/data/tracer');
  const { OFFICIAL_CM } = await import('../src/data/riverData');
  const { EX_QUAD, evalQ } = await import('../src/data/functions');
  const frozen = Object.freeze([...OFFICIAL_CM]);

  // lógica pura
  const plan = T.dataPlan(frozen, 's3', 'oficial');
  assert.deepEqual([...frozen], [...OFFICIAL_CM], 'dataPlan no modifica los registros');
  assert.equal(plan.nodes.length, 7); assert.equal(plan.nodes[2].y, 3.3);
  assert.equal(T.tracerAt(plan, 1.5).h, 3.05); assert.equal(T.tracerAt(plan, 3).h, 3.0);
  assert.equal(T.tracerAt(plan, 2.5).trend, 'disminucion'); assert.equal(T.tracerAt(plan, 0.2).trend, 'aumento');
  assert.ok(T.tracerAt(plan, 3.0).onRecord && !T.tracerAt(plan, 1.5).onRecord);
  const tb0 = T.progressiveTable(plan, 0); assert.equal(tb0.filter((r) => r.y !== null).length, 1, 'al inicio solo el día 0');
  const tb35 = T.progressiveTable(plan, 3.5); assert.deepEqual(tb35.map((r) => r.y !== null), [true, true, true, true, false, false, false]);
  assert.equal(T.progressiveTable(plan, 6).every((r) => r.y !== null), true);
  assert.ok(T.trail(plan, 2.5).every((p) => p.x <= 2.5 + 1e-9) && T.trail(plan, 2.5).at(-1)!.x === 2.5, 'traza solo hasta la vagoneta');
  assert.equal(T.trail(plan, 0).length >= 1, true);
  const iv = T.intervalsOf(plan).map((i) => i.trend); assert.deepEqual(iv, ['aumento', 'aumento', 'disminucion', 'aumento', 'disminucion', 'disminucion']);
  assert.deepEqual(T.trendSummary(plan).map((t) => [t.from, t.to, t.trend]), [[0, 2, 'aumento'], [2, 3, 'disminucion'], [3, 4, 'aumento'], [4, 6, 'disminucion']]);
  const flat = T.dataPlan([300, 300, 300, 310, 310, 300, 300], 'x', 'plano'); assert.equal(T.intervalsOf(flat)[0].trend, 'constante');
  const ab = T.abAnalysis(plan, 1, 4); assert.equal(Math.round(ab.rate! * 1e6) / 1e6, 0.266667); assert.equal(T.abAnalysis(plan, 2, 2).rate, null, 'A=B no define tasa');
  const mp = T.modelPlan(EX_QUAD, 's7', 'cuadrática'); assert.ok(mp.curve.every((p) => p.y === evalQ(EX_QUAD, p.x))); assert.ok(Math.abs(T.tracerAt(mp, 3).inst!) < 1e-9);
  assert.equal(T.tracerAt(mp, 2.5).segRate.toFixed(2), '0.10'); assert.equal(T.tracerAt(mp, 2.5).inst!.toFixed(2), '0.10', 'a mitad de [2,3] la instantánea coincide con la media; en 3 no');
  assert.equal(T.dayFromWorldX(200 + 4.5 * 9, 200), 4.5); assert.equal(T.dayFromWorldX(10 * 0.35 * 9 + 5, 5, 0.35), 10);
  ok('plan, tabla progresiva, traza, intervalos, A/B y tasas del trazador');

  // puntos de control con predicciones
  const cps = T.buildCheckpoints(plan); assert.ok(cps.length >= 3);
  for (const c of cps) { assert.equal(new Set(c.options).size, c.options.length, 'opciones distintas ' + c.id); assert.ok(c.answer >= 0 && c.answer < c.options.length); }
  const d1 = cps.find((c) => c.kind === 'direction' && c.day === 1)!; assert.equal(d1.options[d1.answer].startsWith('Subirá'), true); // Mar 2,8 → Mié 3,3
  const r2 = cps.find((c) => c.kind === 'rate' && c.day === 2)!; assert.equal(r2.options[r2.answer], '+0,45 m/día');
  assert.ok(r2.options.includes('+0,90 m/día'), 'el distractor es la variación total sin dividir entre los días');
  assert.equal(T.pendingCheckpoint(cps, 1.01, () => false)?.day, 1); assert.equal(T.pendingCheckpoint(cps, 1.01, () => true), null); assert.equal(T.pendingCheckpoint(cps, 1.5, () => false), null);
  assert.notEqual(T.buildCheckpoints(T.dataPlan([240, 250, 260, 270, 280, 290, 300], 's3', 'o'))[0].id, cps[0].id, 'la predicción pertenece a un conjunto de datos concreto');
  ok('puntos de control: predicción de dirección, desafío de tasa media y distractores didácticos');

  // sincronización con la vagoneta real
  const { rendererFactory } = await import('../src/engine/engine');
  rendererFactory.create = () => ({ shadowMap: { enabled: false, type: 0 }, setPixelRatio() {}, setSize() {}, render() {}, dispose() {}, forceContextLoss() {}, toneMapping: 0, toneMappingExposure: 1 } as any);
  const { Game } = await import('../src/game/game');
  const state = await import('../src/core/state');
  const { getHud, setHudThrottle } = await import('../src/game/hud'); setHudThrottle(0);
  const { getMech } = await import('../src/core/mech');
  const { CIRCUIT, circuitY } = await import('../src/world/layout');
  state.resetProgress();
  const game = new Game();
  await game.init(canvas, () => {});
  game.begin(true); game.skipIntro();
  const frame = (n: number) => { for (let i = 0; i < n; i++) (game.engine.updaters as any).forEach((u: any) => u(1 / 60, (game.engine.time += 1 / 60))); };
  frame(20);
  for (const id of ['s1_diag', 's1_sensor', 's1_ruler', 's1_records', 's1_terminal', 's2_axes', 's2_points']) { state.recordCheck(id, true); state.markDone(id); }
  state.patchProgress(() => ({ s2Points: Array(7).fill(true) }));
  game.travelTo(1); frame(10);
  game.board(); frame(80);
  assert.equal(state.getState().mode, 'driving');
  // conducción manual normal hasta entrar al circuito: el plan aparece solo ahí
  assert.equal((getMech('tracer').plan ?? null), null, 'fuera del circuito no hay pistas matemáticas en memoria');
  game.input.keys.add('w'); let f = 0;
  while (f++ < 60 * 60 && getHud().trPlan !== 's3') frame(1);
  game.input.keys.clear(); assert.equal(getHud().trPlan, 's3'); assert.equal((getMech('tracer').plan as any)?.id, 's3', 'plan oficial cargado al entrar');
  // el día sale de la posición horizontal REAL de la vagoneta (probado a alta velocidad con W pulsada), no de la velocidad
  let maxDiff = 0; let samples = 0; let maxKmh = 0;
  game.input.keys.add('w');
  while (f++ < 60 * 200 && getHud().trPlan === 's3' && (getHud().circuitDay ?? 0) < 5.9) {
    frame(1); const d = getHud().circuitDay; maxKmh = Math.max(maxKmh, getHud().speedKmh);
    if (d !== null && d > 0.05 && d < 5.95) { const expected = (game.cart.root.position.x - CIRCUIT.x0) / 9; maxDiff = Math.max(maxDiff, Math.abs(expected - d)); samples++; }
  }
  game.input.keys.clear();
  assert.ok(samples > 10 && maxKmh > 10, `muestras ${samples}, velocidad máx ${maxKmh.toFixed(0)} km/h`); assert.ok(maxDiff < 0.07, 'día = (x − x0)/9 con desfase máximo ' + maxDiff.toFixed(3));
  // avanzar un día: se detiene exactamente en cada nodo y la altura del riel coincide con el dato
  game.travelTo(1); frame(10); game.board(); frame(80); game.input.keys.add('w'); f = 0;
  while (f++ < 60 * 60 && getHud().trPlan !== 's3') frame(1);
  game.input.keys.clear();
  const seen: number[] = [];
  for (let k = 0; k < 8; k++) {
    game.tracerStep(); let n = 0; frame(2); while (n++ < 60 * 40 && (getHud().trGoal || Math.abs(game.main.v) > 0.05)) frame(1);
    const day = getHud().circuitDay!; seen.push(Math.round(day * 100) / 100);
    if (day >= 6 - 0.03) break;
    const kk = Math.round(day);
    if (Math.abs(day - kk) < 0.04) assert.ok(Math.abs(game.cart.root.position.y - circuitY(OFFICIAL_CM[kk])) < 0.7, `altura de la vagoneta en el día ${kk}: ${game.cart.root.position.y.toFixed(2)} vs ${circuitY(OFFICIAL_CM[kk]).toFixed(2)}`);
  }
  assert.ok(seen.filter((d) => Math.abs(d - Math.round(d)) < 0.04 && d >= 1).length >= 4, 'se detuvo en días enteros consecutivos: ' + seen.join(', '));
  assert.ok(game.main.s <= game.mt.stops[2] + 1e-6 && game.main.s >= game.mt.stops[1] - 1e-6, 'sigue sin rebasar los límites del tramo');
  // magnitudes distintas: distancia física ≠ velocidad ≠ día
  const hh = getHud(); assert.ok(hh.trDist > 0 && typeof hh.speedKmh === 'number' && hh.circuitDay !== null && hh.trDist !== hh.circuitDay * 9, 'distancia por el riel (arco) ≠ día × 9: el riel sube y baja');
  ok('sincronización: el día sale de la posición horizontal real; avanzar un día detiene la vagoneta en el nodo');

  // recorrido automático: se detiene en cada punto de control hasta registrar la predicción
  game.travelTo(1); frame(5); game.board(); frame(80); game.input.keys.add('w'); f = 0; while (f++ < 60 * 60 && getHud().trPlan !== 's3') frame(1); game.input.keys.clear(); game.input.keys.add('s'); f = 0; while (f++ < 60 * 20 && Math.abs(game.main.v) > 0.05) frame(1); game.input.keys.clear(); frame(10); assert.ok((getHud().circuitDay ?? 9) < 0.9, 'detenida antes del día 1: ' + getHud().circuitDay);
  const cp = (getMech('tracer').cps as any[]);
  game.tracerAuto(true); f = 0; while (f++ < 60 * 90 && getHud().trAuto && Math.abs((getHud().circuitDay ?? 0) - 1) > 0.05) frame(1);
  frame(120); assert.ok(getHud().trAuto, 'sigue en modo automático'); assert.ok(Math.abs(getHud().circuitDay! - 1) < 0.08, 'parado en el primer punto de control, día ' + getHud().circuitDay);
  for (const c of cp) state.recordTracerAnswer(c.id, 0, c.answer === 0);
  f = 0; while (f++ < 60 * 120 && getHud().trAuto) frame(1);
  assert.ok(!getHud().trAuto && getHud().circuitDay! > 5.9, 'el recorrido automático termina en el día 6 una vez respondidas las predicciones: ' + getHud().circuitDay);
  assert.ok(Object.keys(state.getState().progress.tracer).length >= cp.length, 'predicciones guardadas en el progreso');
  ok('recorrido automático opcional con paradas en los puntos de control');

  // circuito experimental (Est. 4): riel de datos, geometría congelada mientras circula
  for (const id of ['s3_scan', 's3_extremes', 's3_rate']) { state.recordCheck(id, true); state.markDone(id); }
  game.travelTo(3); frame(30);
  state.patchProgress(() => ({ exp: [200, 250, 300, 250, 200, 250, 300] }));
  frame(120); game.startLabRide(); frame(10);
  assert.ok(game.ride, 'la vagoneta de pruebas circula'); assert.equal((getMech('tracer').plan as any).id, 's4'); assert.equal((getMech('tracer').plan as any).nodes[2].y, 3);
  const sig = game.ride!.track.pts.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join('|');
  state.patchProgress(() => ({ exp: [150, 150, 150, 150, 150, 150, 150] })); frame(120);
  assert.equal(game.ride!.track.pts.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join('|'), sig, 'el riel no cambia mientras se conduce');
  game.input.keys.add('w'); f = 0; while (f++ < 60 * 40 && (getHud().circuitDay ?? 0) < 0.5) frame(1); game.input.keys.clear(); frame(60);
  game.tracerStep(); f = 0; while (f++ < 60 * 40 && (getHud().trGoal || Math.abs(game.ride!.v) > 0.05)) frame(1);
  assert.ok(Math.abs(Math.round(getHud().circuitDay!) - getHud().circuitDay!) < 0.05 && getHud().circuitDay! >= 0.9, 'avanza al siguiente día en el circuito de datos: ' + getHud().circuitDay);
  game.endRide(); frame(5); assert.equal(getMech('tracer').plan ?? null, null, 'al salir se libera el plan'); assert.equal(getHud().trPlan, null);
  ok('circuito experimental: trazador sincronizado, riel inmutable durante el recorrido, plan liberado al salir');
  // estación 7 (3D): portal, carga bajo demanda, riel de modelo violeta y recorrido con trazador
  const { setMech } = await import('../src/core/mech');
  game.endRide?.(); frame(5);
  state.resetProgress(); game.travelTo(5); frame(30);
  game.travelPortal(6); frame(5); assert.notEqual(state.getState().station, 6, 'cerrada hasta completar el recorrido'); assert.ok(!game.zones.has(6), 'la zona 7 no se carga si no está disponible');
  for (const id of state.STATION_ITEMS.flat()) state.markDone(id);
  game.travelPortal(6); frame(40);
  assert.equal(state.getState().station, 6); assert.ok(game.zones.has(6)); assert.equal(state.getState().mode, 'walking');
  const z7 = game.zones.get(6)!.st; const ids = z7.interactables.map((i) => i.id);
  for (const id of ['lvl1', 'lvl2', 'lvl3', 'lvl4', 'lvl5', 'ride7', 'back', 'regs']) assert.ok(ids.includes(id), 'interactable ' + id);
  assert.ok(z7.pickables.length >= 6, 'mandos 3D manipulables');
  setMech('s7', { active: true, level: 'l2', q: { a: 0, b: 0.3, c: 2 }, curve: 'model', waiting: false, riding: false, lock: { a: true, b: false, c: false } }); frame(10);
  z7.interactables.find((i) => i.id === 'ride7')!.action(); frame(10);
  assert.ok(game.ride, 'la vagoneta trazadora circula por el riel de modelo'); const p7 = getMech('tracer').plan as any;
  assert.equal(p7.id, 's7'); assert.equal(p7.kind, 'model'); assert.equal(getMech('s7').riding, true);
  const trackSig = () => game.ride!.track.pts.map((q) => `${q.x.toFixed(3)},${q.y.toFixed(3)}`).join('|'); const sig7 = trackSig();
  setMech('s7', { q: { a: 0, b: -0.3, c: 4.2 } }); frame(120); assert.equal(trackSig(), sig7, 'el riel de modelo no cambia mientras se conduce');
  game.input.keys.add('w'); f = 0; while (f++ < 60 * 40 && (getHud().circuitDay ?? 0) < 0.4) frame(1); game.input.keys.clear(); frame(90);
  game.tracerStep(); f = 0; while (f++ < 60 * 40 && (getHud().trGoal || Math.abs(game.ride!.v) > 0.05)) frame(1);
  const d7 = getHud().circuitDay!; assert.ok(Math.abs(d7 - Math.round(d7)) < 0.05 && d7 >= 0.95, 'avanza un día en el riel de modelo: ' + d7);
  assert.ok(Math.abs(T.tracerAt(p7, Math.round(d7)).h - (0.3 * Math.round(d7) + 2)) < 1e-9, 'la altura trazada es la de h(x) = 0,30x + 2,00');
  game.endRide(); frame(5); assert.equal(getMech('s7').riding, false);
  game.travelPortal(5); frame(30); assert.equal(state.getState().station, 5);
  ok('estación 7 en 3D: portal bajo demanda, interactables, mandos manipulables y recorrido sobre riel de modelo con riel inmutable');
  game.destroy();
  console.log('\nPruebas V4 del trazador superadas');
  process.exit(0);
};
run().catch((e) => { console.error(e); process.exit(1); });
