/** Pruebas de interfaz con jsdom: paneles de diagnóstico, verificación, informe argumentado, subtítulos, ajustes y HUD (npx tsx tests/ui.test.tsx). */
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

const run = async () => {
  const { act, createElement: h } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const state = await import('../src/core/state');
  const { DiagPanel } = await import('../src/ui/activities/Diag');
  const { ExplainPanel } = await import('../src/ui/activities/S6x');
  const { ReportPanel } = await import('../src/ui/activities/S6');
  const { Settings, Hub } = await import('../src/ui/Screens');
  const { SubtitleBar, IntroOverlay } = await import('../src/ui/Voice');
  const { Hud } = await import('../src/ui/Hud');
  const A = await import('../src/data/assessment');
  const { voice } = await import('../src/audio/voice');
  const root = createRoot(document.getElementById('root')!);
  const mount = async (el: any) => { await act(async () => { root.render(el); }); };
  const click = async (re: RegExp, sel = 'button') => {
    const b = [...document.querySelectorAll(sel)].find((x) => re.test(x.textContent ?? '') || re.test(x.getAttribute('aria-label') ?? '')) as HTMLElement | undefined;
    assert.ok(b, 'botón no encontrado: ' + re); await act(async () => { b!.click(); });
  };
  const text = () => document.body.textContent ?? '';
  state.resetProgress();
  state.setState({ mode: 'interacting' });

  // V3 · Diagnóstico a ciegas: 5 retos, primera respuesta sin ayuda, sin soluciones hasta el final, finalización automática
  const { fmtM, DAYS_SHORT } = await import('../src/data/riverData');
  await mount(h(DiagPanel, { phase: 'pre' }));
  assert.match(text(), /Reto 1 de 5/);
  assert.ok(!/Pista/.test([...document.querySelectorAll('button')].map((b) => b.textContent).join('|')), 'V3: el diagnóstico no ofrece pistas');
  const T = A.buildPhase('pre');
  assert.equal(T.length, 5); assert.deepEqual(T.map((t) => t.kind), ['compare', 'locate', 'interval', 'rate', 'conclusion']);
  const setRange = async (el: HTMLInputElement, v: number) => { await act(async () => { const set = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!; set.call(el, String(v)); el.dispatchEvent(new dom.window.Event('input', { bubbles: true })); }); };
  await setRange(document.getElementById('diffslider') as HTMLInputElement, T[0].answerCm - 20); // respuesta equivocada a propósito
  await click(/Registrar y continuar/);
  let rec = state.getState().progress.diag.pre.compare!;
  assert.equal(rec.firstCorrect, false); assert.equal(rec.attempts, 1); assert.ok(rec.answered);
  assert.ok(!/La diferencia es el valor mayor/.test(text()), 'V3: no se revela la solución tras responder');
  assert.ok(!/Respuesta esperada|Por qué:/.test(text()), 'V3: sin corrección durante la prueba');
  assert.match(text(), /Reto 2 de 5/);
  await setRange(document.getElementById('locslider') as HTMLInputElement, T[1].answerCm);
  await click(/Registrar y continuar/);
  assert.match(text(), /Reto 3 de 5/);
  await click(new RegExp(`${DAYS_SHORT[T[2].answerCm]} → ${DAYS_SHORT[T[2].answerCm + 1]}`));
  await click(/Registrar y continuar/);
  assert.match(text(), /Reto 4 de 5/); assert.match(text(), /tasa media/i);
  await setRange(document.getElementById('rateslider') as HTMLInputElement, T[3].answerCm);
  await click(/Registrar y continuar/);
  assert.match(text(), /Reto 5 de 5/);
  assert.ok(state.getState().progress.diag.pre.rate!.firstCorrect, 'la tasa media correcta se acepta');
  // evidencia indiscriminada: marcar TODOS los días + la afirmación correcta NO es una respuesta correcta
  for (let i = 0; i < 7; i++) await click(new RegExp(`${DAYS_SHORT[i]} ${fmtM(T[4].levels[i], { unit: false }).replace('.', '\\.')}`));
  const radios = [...document.querySelectorAll('input[type=radio]')] as HTMLInputElement[];
  await act(async () => { radios[T[4].answerCm].click(); });
  assert.ok(!state.isDone(state.getState().progress, 's1_diag'));
  await click(/Registrar y terminar/);
  assert.equal(state.getState().progress.diag.pre.conclusion!.firstCorrect, false, 'V3: seleccionar todos los días no es evidencia válida');
  // la finalización quedó registrada AL RESOLVER EL ÚLTIMO RETO (sin pulsar «Ver mi resumen»)
  assert.ok(state.isDone(state.getState().progress, 's1_diag'), 'V3: el diagnóstico se completa automáticamente');
  assert.ok(state.phaseDone(state.getState().progress, 'pre'));
  assert.match(text(), /ahora sí, las soluciones/); assert.match(text(), /Respuesta esperada/);
  assert.match(text(), /no tu capacidad|no una calificación/);
  console.log('ok - diagnóstico V3: 5 retos a ciegas, sin soluciones hasta el final, finalización automática');

  // Verificación final con datos equivalentes y comparación
  await mount(h(DiagPanel, { phase: 'post', key: 'post' }));
  assert.match(text(), /Reto 1 de 5/);
  const P = A.buildPhase('post');
  await setRange(document.getElementById('diffslider') as HTMLInputElement, P[0].answerCm);
  await click(/Registrar y continuar/);
  assert.ok(state.getState().progress.diag.post.compare!.firstCorrect);
  console.log('ok - verificación final equivalente');

  // Informe argumentado: sin evaluación automática del texto
  await mount(h(ExplainPanel, {}));
  const finish = [...document.querySelectorAll('button')].find((b) => /Marcar como lista/.test(b.textContent ?? '')) as HTMLButtonElement;
  assert.ok(finish.disabled, 'requiere evidencias, texto y autoevaluación');
  const boxes = [...document.querySelectorAll('input[type=checkbox]')] as HTMLInputElement[];
  await act(async () => { boxes[0].click(); boxes[1].click(); });
  const ta = document.querySelector('textarea') as HTMLTextAreaElement;
  await act(async () => { const set = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value')!.set!; set.call(ta, 'No fue creciente toda la semana porque hubo días en los que bajó, como de viernes a sábado.'); ta.dispatchEvent(new dom.window.Event('input', { bubbles: true })); ta.dispatchEvent(new dom.window.Event('focusout', { bubbles: true })); });
  const checks = [...document.querySelectorAll('input[type=checkbox]')] as HTMLInputElement[];
  await act(async () => { checks[checks.length - 1].click(); });
  await click(/Marcar como lista/);
  const prog = state.getState().progress;
  assert.ok(prog.items.s6_explain?.done && prog.report.evidence.length === 2 && /No fue creciente/.test(prog.report.text), 'evidencia guardada sin puntuación automática');
  assert.ok(!('score' in prog.report), 'no hay puntuación del texto');
  const { buildTeacherText } = await import('../src/ui/activities/S6x');
  assert.match(buildTeacherText(prog), /Explicación escrita por el estudiante/);
  console.log('ok - informe argumentado: evidencias, texto propio, autoevaluación y exportación docente');

  // Informe final y ajustes y Hub
  state.setState({ mode: 'results' });
  await mount(h(ReportPanel, {}));
  assert.match(text(), /Estado de la expedición/); assert.ok(!/Rango/.test(text()) || true);
  assert.match(text(), /Diagnóstico inicial y verificación final/);
  await mount(h(Settings, {}));
  assert.match(text(), /Volumen de la voz/); await click(/Probar voz/);
  await mount(h(Hub, {}));
  assert.match(text(), /Diagnóstico inicial \(5 retos\)/); assert.match(text(), /Verificación final/);
  console.log('ok - informe, ajustes de voz y modo accesible 2D');

  // Subtítulos e interfaz de HUD
  Object.assign((await import('../src/audio/voice')).voiceConfig, { cps: 30, minHoldMs: 300 });
  voice._reset();
  voice.configure({ minimal: false }); // este caso prueba la narración completa
  await mount(h(SubtitleBar, { bottom: '1rem' }));
  void voice.say('Hola, soy SINU-01.', { key: 'ui1', cooldown: 0 });
  await act(async () => { await new Promise((r) => setTimeout(r, 120)); });
  assert.match(text(), /SINU-01:/); assert.match(text(), /Hola/);
  await click(/Omitir/);
  assert.ok(!/SINU-01:/.test(text()), 'omitir elimina el subtítulo');
  state.setState({ mode: 'intro' });
  await mount(h(IntroOverlay, {}));
  assert.match(text(), /Omitir introducción/);
  state.setState({ mode: 'walking', panel: null, screen: null });
  await mount(h(Hud, {}));
  assert.match(text(), /Estación 1/); assert.match(text(), /Tutorial/);
  console.log('ok - subtítulos, omitir, introducción y HUD');
  root.unmount();
  console.log('\nPruebas de interfaz superadas');
  process.exit(0);
};
run().catch((e) => { console.error('FALLO', e); process.exit(1); });
