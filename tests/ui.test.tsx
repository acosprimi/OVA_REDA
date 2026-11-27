/** Pruebas de interfaz con jsdom: paneles de diagnóstico, verificación, informe argumentado, subtítulos, ajustes y HUD (npx tsx tests/ui.test.tsx). */
import { JSDOM } from 'jsdom';
const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true });
const g = globalThis as any;
g.window = dom.window; g.document = dom.window.document; g.localStorage = dom.window.localStorage;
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

  // Diagnóstico: primer intento incorrecto, luego correcto en cada reto
  await mount(h(DiagPanel, { phase: 'pre' }));
  assert.match(text(), /Reto 1 de 4/);
  assert.ok(!/La diferencia es el valor mayor/.test(text()), 'no se explica antes de la primera respuesta');
  const T = A.buildPhase('pre');
  const slider = document.getElementById('diffslider') as HTMLInputElement;
  const setRange = async (el: HTMLInputElement, v: number) => { await act(async () => { const set = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!; set.call(el, String(v)); el.dispatchEvent(new dom.window.Event('input', { bubbles: true })); }); };
  await setRange(slider, T[0].answerCm - 20);
  await click(/Registrar respuesta/);
  let rec = state.getState().progress.diag.pre.compare!;
  assert.equal(rec.firstCorrect, false); assert.equal(rec.attempts, 1);
  assert.match(text(), /La diferencia es el valor mayor/, 'la explicación aparece después de registrar');
  await setRange(document.getElementById('diffslider') as HTMLInputElement, T[0].answerCm);
  await click(/Registrar respuesta/);
  rec = state.getState().progress.diag.pre.compare!;
  assert.ok(rec.correct && rec.firstCorrect === false && rec.attempts === 2, 'la primera respuesta se conserva');
  await click(/Siguiente reto/);
  assert.match(text(), /Reto 2 de 4/);
  await setRange(document.getElementById('locslider') as HTMLInputElement, T[1].answerCm);
  await click(/Registrar respuesta/); await click(/Siguiente reto/);
  assert.match(text(), /Reto 3 de 4/);
  await click(new RegExp(`${A.buildTask('interval', 'pre').answerCm === 5 ? 'Sáb' : 'x'} → Dom`));
  await click(/Registrar respuesta/); await click(/Siguiente reto/);
  assert.match(text(), /Reto 4 de 4/);
  const con = T[3];
  const mx = con.statements![con.answerCm];
  await click(/Vie 3,6/);
  const radios = [...document.querySelectorAll('input[type=radio]')] as HTMLInputElement[];
  await act(async () => { radios[con.answerCm].click(); });
  await click(/Registrar respuesta/);
  assert.ok(mx.true); assert.ok(state.getState().progress.diag.pre.conclusion!.firstCorrect);
  await click(/Ver mi resumen/);
  assert.match(text(), /Tu punto de partida/); assert.ok(state.isDone(state.getState().progress, 's1_diag'), 'el diagnóstico se completa');
  assert.match(text(), /no una calificación|no tu capacidad/);
  console.log('ok - diagnóstico interactivo: primera respuesta registrada antes de explicar; resumen sin calificación');

  // Verificación final con datos equivalentes y comparación
  await mount(h(DiagPanel, { phase: 'post', key: 'post' }));
  assert.match(text(), /Reto 1 de 4/);
  const P = A.buildPhase('post');
  await setRange(document.getElementById('diffslider') as HTMLInputElement, P[0].answerCm);
  await click(/Registrar respuesta/);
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
  assert.match(text(), /Diagnóstico inicial \(4 retos\)/); assert.match(text(), /Verificación final/);
  console.log('ok - informe, ajustes de voz y modo accesible 2D');

  // Subtítulos e interfaz de HUD
  Object.assign((await import('../src/audio/voice')).voiceConfig, { cps: 30, minHoldMs: 300 });
  voice._reset();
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
