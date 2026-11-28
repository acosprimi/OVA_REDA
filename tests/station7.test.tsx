/** Pruebas V4 · Estación 7: progreso independiente, migración de partidas, inmutabilidad y actividades accesibles (jsdom) (npx tsx tests/station7.test.tsx). */
import { JSDOM } from 'jsdom';
const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true });
const g = globalThis as any;
g.window = dom.window; g.document = dom.window.document;
Object.defineProperty(g, 'localStorage', { value: dom.window.localStorage, configurable: true, writable: true });
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
g.HTMLElement = dom.window.HTMLElement; g.Node = dom.window.Node; g.matchMedia = () => ({ matches: false });
g.requestAnimationFrame = (f: any) => setTimeout(f, 16); g.cancelAnimationFrame = (i: any) => clearTimeout(i);
g.IS_REACT_ACT_ENVIRONMENT = true;
dom.window.HTMLCanvasElement.prototype.getContext = (() => new Proxy({}, { get: () => () => ({ width: 10 }), set: () => true })) as any;
import assert from 'node:assert/strict';

const ok = (m: string) => console.log('ok - ' + m);
const run = async () => {
  const { act, createElement: h } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const state = await import('../src/core/state');
  const S = await import('../src/data/station7');
  const { OFFICIAL_CM } = await import('../src/data/riverData');
  const { getMech } = await import('../src/core/mech');
  const { requestHelp } = await import('../src/core/mediator');
  const { S7Panel } = await import('../src/ui/activities/S7');
  const { Hub } = await import('../src/ui/Screens');
  const { TracerSim } = await import('../src/ui/Tracer');
  const T = await import('../src/data/tracer');
  const root = createRoot(document.getElementById('root')!);
  const mount = async (el: any) => { await act(async () => { root.render(el); }); };
  const text = () => document.body.textContent ?? '';
  const btn = (re: RegExp) => [...document.querySelectorAll('button')].find((x) => re.test(x.textContent ?? '') || re.test(x.getAttribute('title') ?? '')) as HTMLButtonElement | undefined;
  const click = async (re: RegExp) => { const b = btn(re); assert.ok(b, 'botón no encontrado: ' + re); assert.ok(!b!.disabled, 'botón deshabilitado: ' + re); await act(async () => { b!.click(); }); };
  const typeInto = async (el: Element, v: string) => { const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!; await act(async () => { setter.call(el, v); el.dispatchEvent(new dom.window.Event('input', { bubbles: true })); }); };
  const snap = () => { const p = state.getState().progress; return JSON.stringify({ items: p.items, diag: p.diag, unlocked: p.unlocked, exp: p.exp, expPred: p.expPred, journal: p.journal, claim: p.claim, s2: p.s2Points, rep: state.computeReport(p).breakdown, complete: state.computeReport(p).complete }); };

  // ---------- compatibilidad con partidas anteriores (V1–V3) ----------
  const legacy = { version: 1, started: true, unlocked: 3, station: 3, items: { s1_diag: { checks: 1, wrong: 0, hints: 0, done: true }, s2_axes: { checks: 2, wrong: 1, hints: 1, done: true } }, s2Points: [true, true, true, false, false, false, false], s2Values: Array(7).fill(null), s3Seen: Array(6).fill(false), exp: [240, 280, 330, 300, 360, 320, 270], expPred: {}, expPredOk: {}, journal: ['j0'], tutorialDone: true, claim: { verdict: null, evidence: [] }, playedMs: 5000, report: { evidence: ['a'], text: 'mi texto', selfCheck: [true, false, false, false], savedAt: 3 } };
  const merged = state.mergeProgress(legacy as any);
  assert.equal(merged.items.s2_axes.wrong, 1); assert.equal(merged.report.text, 'mi texto'); assert.equal(merged.unlocked, 3); assert.deepEqual(merged.s2Points.slice(0, 3), [true, true, true]);
  assert.deepEqual(merged.s7, S.freshS7(), 'estación 7 con valores por defecto'); assert.deepEqual(merged.tracer, {}); assert.deepEqual(merged.s4Log, []); assert.equal(merged.schema, state.SCHEMA);
  assert.deepEqual(merged.report.rubric, [null, null, null, null]);
  const v4 = state.mergeProgress({ ...legacy, s7: { pred: { l1: { choice: 1, ok: false, contrasted: true } }, params: { l1: { a: 0, b: 0, c: 3 } }, rubric: [2, 1, 9, null] }, report: { ...legacy.report, rubric: [1, 2, 0, 5] } } as any);
  assert.equal(v4.s7.pred.l1.choice, 1); assert.equal(v4.s7.params.l1.c, 3); assert.deepEqual(v4.s7.params.l4, S.defaultParams().l4); assert.deepEqual(v4.s7.rubric, [2, 1, null, null], 'valores no válidos de la rúbrica se descartan'); assert.deepEqual(v4.report.rubric, [1, 2, 0, null]);
  assert.deepEqual(S.mergeS7(null as any), S.freshS7()); assert.deepEqual(S.mergeS7({ params: { l2: { a: 0, b: 0.5, c: 1 } } as any }).params.l5, S.defaultParams().l5);
  store: { localStorage.setItem('sinuquest.v1', JSON.stringify(legacy)); const raw = JSON.parse(localStorage.getItem('sinuquest.v1')!); assert.equal(raw.version, 1, 'la clave y la versión de LocalStorage no cambian'); }
  ok('partidas V1–V3 se migran sin perder datos; campos nuevos con valores por defecto y rúbrica validada');

  // ---------- progreso independiente ----------
  state.resetProgress();
  assert.equal(state.s7Open(state.getState().progress), false); assert.equal(state.canOpenPanel('s7_l1', state.getState().progress), false);
  for (const id of state.STATION_ITEMS.flat()) state.markDone(id);
  assert.ok(state.s7Open(state.getState().progress)); assert.ok(state.canOpenPanel('s7_l3', state.getState().progress));
  assert.ok(!state.STATION_ITEMS.flat().some((id) => id.startsWith('s7')) && !state.GRADED.some((id) => id.startsWith('s7')), 'la estación 7 no entra en las actividades evaluadas');
  const before = snap();
  const frozenCm = Object.freeze([...OFFICIAL_CM]);
  state.patchS7((s) => ({ ...s, pred: { l1: { choice: 0, ok: true, contrasted: true } }, explain: { l1: 'La altura no cambia, entonces la tasa vale cero.' } }));
  assert.equal(S.levelDone(state.getState().progress.s7, 'l1'), false, 'sin tareas aplicadas no está completo');
  state.patchS7((s) => S.recordTaskAttempt(S.recordTaskAttempt(s, 'l1_build', true), 'l1_rate', false)); state.patchS7((s) => S.recordTaskAttempt(s, 'l1_rate', true));
  const rec = state.getState().progress.s7.task; assert.equal(rec.l1_build.firstTry, true); assert.equal(rec.l1_rate.firstTry, false, 'completada tras un error ≠ primer intento'); assert.equal(rec.l1_rate.wrong, 1);
  assert.ok(S.levelDone(state.getState().progress.s7, 'l1')); assert.ok(S.levelUnlocked(state.getState().progress.s7, 'l2')); assert.ok(!S.levelUnlocked(state.getState().progress.s7, 'l3'));
  assert.equal(snap(), before, 'avanzar en la estación 7 no modifica items, diagnóstico, informe ni evaluación original');
  const sm = S.s7Summary(state.getState().progress.s7); assert.equal(sm.firstTry, 1); assert.equal(sm.retried, 1); assert.equal(sm.levelsDone, 1);
  T.dataPlan(frozenCm, 's7', 'x'); S.referenceFits(); assert.deepEqual(state.getState().progress.exp, [...OFFICIAL_CM], 'datos experimentales y oficiales intactos'); assert.deepEqual([...frozenCm], [...OFFICIAL_CM]);
  assert.equal(S.rubricTotal([2, 1, 0, null]), null); assert.equal(S.rubricTotal([2, 1, 0, 2]), 5); assert.equal(S.rubricTotal(S.emptyRubric()), null);
  const long = 'palabra '.repeat(80); state.patchS7((s) => ({ ...s, reflection: long })); assert.equal(S.rubricTotal(state.getState().progress.s7.rubric), null, 'la rúbrica no se deduce de la longitud ni de las palabras del texto');
  ok('progreso de la estación 7 independiente del recorrido y de la comparación inicial/final');

  // ---------- ciclo Predecir → Observar → Explicar → Aplicar (L1) ----------
  state.resetProgress(); for (const id of state.STATION_ITEMS.flat()) state.markDone(id); state.setState({ mode: 'interacting', panel: 's7_l1' });
  const base = snap();
  await mount(h(S7Panel, { key: 'l1', level: 'l1' }));
  assert.match(text(), /Predecir/); assert.match(text(), /Función constante/);
  assert.ok(!document.querySelector('[aria-label="Instrumentos del riel"]'), 'antes de predecir no hay instrumentos ni resultados');
  assert.ok(!/La altura es la misma todos los días/.test(text()), 'no se revela la respuesta antes de razonar');
  await act(async () => { (document.querySelector('input[type=radio]') as HTMLInputElement).click(); });
  await click(/Registrar predicción/);
  assert.equal(state.getState().progress.s7.pred.l1.choice, 0); assert.equal(state.getState().progress.s7.pred.l1.contrasted, false);
  assert.ok(document.querySelector('[aria-label="Instrumentos del riel"]'), 'tras predecir aparecen los instrumentos');
  assert.ok(!/La altura es la misma todos los días/.test(text()), 'todavía no se contrasta');
  assert.equal(btn(/Contrastar/)!.disabled, true, 'hay que experimentar antes de contrastar');
  assert.equal(getMech('s7').level, 'l1'); assert.equal(getMech('s7').waiting, false);
  await click(/Aumentar c/);
  assert.ok(Math.abs(getMech('s7').q.c - 2.6) < 1e-9, 'el instrumento mueve el modelo vivo (que lee el escenario 3D)'); assert.equal(state.getState().progress.s7.params.l1.c, 2.6);
  assert.equal(getMech('s7').q.b, 0); assert.match(text(), /h\(x\) = 2,60/); assert.match(text(), /tasa de variación 0/);
  await click(/Contrastar/);
  assert.match(text(), /La altura es la misma todos los días/); assert.ok(state.getState().progress.s7.pred.l1.contrasted);
  const ta = document.querySelector('textarea[aria-label="Tu explicación"]')!; assert.ok(ta, 'fase explicar');
  await typeInto(ta, 'La altura es igual cada día, así que no hay variación.');
  assert.match(state.getState().progress.s7.explain.l1, /no hay variación/); await click(/Pasar a aplicar/);
  assert.equal(btn(/Comprobar mi riel/) !== undefined, true);
  await click(/Comprobar mi riel/); assert.ok(!state.getState().progress.s7.task.l1_build?.done, 'riel incorrecto: 2,60 ≠ 3,20'); assert.equal(state.getState().progress.s7.task.l1_build.wrong, 1);
  assert.match(text(), /altura inicial todavía no es la pedida/i);
  for (let i = 0; i < 6; i++) await click(/Aumentar c/);
  assert.ok(Math.abs(getMech('s7').q.c - 3.2) < 1e-9);
  await click(/Comprobar mi riel/); assert.ok(state.getState().progress.s7.task.l1_build.done); assert.equal(state.getState().progress.s7.task.l1_build.firstTry, false, 'tras un error no es primer intento');
  await typeInto(document.querySelector('input[aria-label="Respuesta numérica"]')!, '3,2'); await click(/^Comprobar$/);
  assert.match(text(), /no la tasa|altura, no la tasa/i); assert.ok(!state.getState().progress.s7.task.l1_rate?.done);
  await typeInto(document.querySelector('input[aria-label="Respuesta numérica"]')!, '0'); await click(/^Comprobar$/);
  assert.ok(S.levelDone(state.getState().progress.s7, 'l1')); assert.match(text(), /Desafío 1 completado/);
  assert.equal(snap(), base, 'el panel de la estación 7 no altera la evaluación original');
  ok('ciclo Predecir→Observar→Explicar→Aplicar: sin respuestas anticipadas, instrumentos que modifican el modelo, errores registrados');

  // ---------- predicción incorrecta permitida + ayuda escalonada ----------
  await mount(h(S7Panel, { key: 'l2', level: 'l2' }));
  await act(async () => { (document.querySelectorAll('input[type=radio]')[0] as HTMLInputElement).click(); }); await click(/Registrar predicción/);
  assert.equal(state.getState().progress.s7.pred.l2.ok, false, 'las predicciones incorrectas se aceptan'); assert.ok(getMech('s7').lock.a && !getMech('s7').lock.b, 'en el nivel 2 no interviene a');
  await click(/Aumentar b/); await click(/Contrastar/); assert.match(text(), /Revisa la pregunta de referencia/);
  assert.match(text(), /Modelo observado:/);
  assert.deepEqual(state.getState().progress.s7.pred.l2.observed, getMech('s7').q, 'el contraste registra los parámetros observados');
  assert.match(text(), /0,30 m\/día es la pendiente/);
  await mount(h(S7Panel, { key: 'l3', level: 'l3' }));
  const h1 = requestHelp('l3'); assert.equal(h1.stage, 1); assert.match(h1.text, /Pensemos juntos/); assert.ok(!/estimaci[oó]n del d[ií]a 2,5/.test(h1.text));
  const h2 = requestHelp('l3'); assert.equal(h2.stage, 2); const h3 = requestHelp('l3');
  assert.equal(h3.blocked, true, 'sin ningún intento no se da el ejemplo'); assert.ok(!/Ejemplo guiado distinto/.test(h3.text)); assert.equal(state.getState().progress.s7.help.l3, 2);
  state.patchS7((s) => S.tagError(S.recordTaskAttempt(s, 'l3_sel', false), 'l3', 'interpolacion'));
  const h4 = requestHelp('l3'); assert.equal(h4.stage, 3); assert.match(h4.text, /Ejemplo guiado distinto/); assert.equal(S.LEVEL_BY_ID.l3.apply.some((t) => t.type === 'num' && h4.text.includes(String(t.answer))), false, 'el ejemplo no contiene la respuesta del ejercicio actual');
  state.patchS7((s) => ({ ...s, help: { ...s.help, l4: 0 }, errors: { ...s.errors, l4: { 'pendiente-inst': 3 } } }));
  assert.match((await import('../src/core/mediator')).nextHelp('l4', state.getState().progress.s7).text, /intervalo|punto/, 'la pregunta se adapta a la dificultad observada');
  ok('SINU-01: ayuda escalonada (preguntas → concepto → ejemplo distinto), sin ejemplo en el primer intento y adaptada a errores');

  // ---------- modo accesible 2D ----------
  state.resetProgress(); state.setState({ screen: 'hub', mode: 'menu', panel: null });
  await mount(h(Hub, {})); assert.match(text(), /Centro de modelación matemática/);
  const lvlBtns = () => [...document.querySelectorAll('button')].filter((b) => /Desafío \d · /.test(b.textContent ?? ''));
  const s5btns = lvlBtns().filter((b) => /Desafío [1-5] · (Función|Representación|Modelación)/.test(b.textContent ?? '')); assert.equal(s5btns.length, 5); assert.ok(s5btns.every((b) => b.disabled), 'bloqueados hasta terminar el recorrido');
  for (const id of state.STATION_ITEMS.flat()) state.markDone(id); await mount(h(Hub, {}));
  assert.ok(lvlBtns().filter((b) => /(Función|Representación|Modelación)/.test(b.textContent ?? '')).every((b) => !b.disabled), 'habilitados al completar las seis estaciones');
  assert.match(text(), /completada al primer intento/);
  await click(/Desafío 4 · Función cuadrática/); assert.equal(state.getState().panel, 's7_l4');
  await mount(h(S7Panel, { key: 'l4', level: 'l4' }));
  await act(async () => { (document.querySelectorAll('input[type=radio]')[1] as HTMLInputElement).click(); }); await click(/Registrar predicción/);
  assert.match(text(), /−0,10x² \+ 0,60x \+ 2,00/); assert.match(text(), /Vértice: \(3; 2,90\)/); assert.match(text(), /Pendiente instantánea/); assert.match(text(), /≠ tasa media|tasa media/i);
  assert.ok(document.querySelectorAll('input[type=range][aria-label]').length >= 4, 'controles deslizantes con etiqueta (teclado y táctil)'); assert.ok([...document.querySelectorAll('button')].every((b) => (b.textContent ?? '').trim() !== '' || b.getAttribute('title') || b.getAttribute('aria-label')), 'todos los botones tienen nombre accesible');
  assert.ok(document.querySelector('table[aria-label="Tabla de valores del modelo"]'), 'tabla de valores textual'); assert.match(text(), /Representación textual de los datos/);
  assert.ok(document.querySelector('svg[role=img][aria-label^="Gráfica de"]'), 'gráfica con alternativa textual');
  await click(/Aumentar a/); assert.ok(Math.abs(getMech('s7').q.a - (-0.05)) < 1e-9); assert.match(text(), /h\(x\) = −0,05x²/);
  // a = 0: deja de ser cuadrática
  await click(/Aumentar a/); assert.equal(getMech('s7').q.a, 0); assert.match(text(), /Con a = 0 no hay vértice ni simetría|función lineal/);
  await click(/Volver al ejemplo/); assert.match(text(), /Vértice: \(3; 2,90\)/);
  ok('modo accesible 2D: hub con estación 7, controles con etiqueta, tablas, gráfica textual, caso a = 0');

  // ---------- trazador sin vehículo (modo accesible) ----------
  state.resetProgress();
  await mount(h(TracerSim, { plan: T.dataPlan(OFFICIAL_CM, 's3', 'Circuito oficial') }));
  assert.match(text(), /Riel de datos/); assert.match(text(), /Distancia física/);
  await click(/^Tabla$/); assert.equal([...document.querySelectorAll('tbody tr')].filter((r) => /\d,\d\d/.test(r.cells[1].textContent ?? '')).length, 1, 'tabla vacía salvo el día 0');
  await click(/Avanzar un día/); await act(async () => { await new Promise((r) => setTimeout(r, 100)); });
  assert.ok(/Punto de control|Registrar predicción/.test(text()), 'al llegar al día 1 se abre el punto de control con predicción'); await click(/^Tabla$/);
  assert.ok([...document.querySelectorAll('tbody tr')].filter((r) => /\d,\d\d/.test(r.cells[1].textContent ?? '')).length >= 2, 'la tabla se completa progresivamente');
  await click(/^Tramos$/); assert.match(text(), /▲|＝|▼/); await click(/^A\/B$/); await click(/Marcar A/); await click(/Marcar B/);
  assert.match(text(), /no hay tiempo transcurrido|Tasa media/);
  ok('trazador accesible: tabla progresiva, tramos con símbolos, marcadores A/B');
  console.log('\nPruebas V4 de la estación 7 superadas');
  process.exit(0);
};
run().catch((e) => { console.error(e); process.exit(1); });
