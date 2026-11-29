/** Pruebas V2: voz y subtítulos, navegación/rutas, autoverificación matemática, diagnóstico, evaluación, persistencia, tutorial, intro, dron y estaciones (npx tsx tests/v2.test.ts). */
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

const ok = (m: string) => console.log('ok -', m);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const run = async () => {
  const { rendererFactory } = await import('../src/engine/engine');
  rendererFactory.create = () => ({ shadowMap: { enabled: false, type: 0 }, setPixelRatio() {}, setSize() {}, render() {}, dispose() {}, forceContextLoss() {}, toneMapping: 0, toneMappingExposure: 1 } as any);
  const { voice, voiceConfig, getVoiceSnapshot, pickVoice } = await import('../src/audio/voice');
  const { runMathSelfCheck, checkRailGeometry } = await import('../src/data/selfcheck');
  const { buildMainTrack } = await import('../src/world/track');
  const { OFFICIAL_CM } = await import('../src/data/riverData');
  const A = await import('../src/data/assessment');
  const ad = await import('../src/core/adaptive');
  const state = await import('../src/core/state');
  const { NavGrid, pathLength, projectOnPath } = await import('../src/engine/nav');
  const { CIRCUIT } = await import('../src/world/layout');
  const { Game } = await import('../src/game/game');
  const { ST } = await import('../src/world/layout');
  const { getHud, setHudThrottle } = await import('../src/game/hud'); setHudThrottle(0);

  /* ---------- matemáticas: autoverificación ---------- */
  const mt = buildMainTrack();
  const [i0, i1] = (mt as any).dataIdx as [number, number];
  const railPts = mt.track.pts.slice(i0, i1 + 1).map((p) => ({ x: p.x, y: p.y }));
  const res = runMathSelfCheck(railPts);
  const bad = res.filter((r) => !r.ok);
  assert.equal(bad.length, 0, 'autoverificación: ' + JSON.stringify(bad));
  ok(`autoverificación matemática (${res.length} comprobaciones, incluida la geometría del riel real)`);
  // la geometría detecta un riel interpolado con sobreimpulso (spline)
  const fake = railPts.map((p, i) => ({ x: p.x, y: p.y + (i % 7 === 3 ? 0.8 : 0) }));
  assert.ok(checkRailGeometry(fake, OFFICIAL_CM).some((r) => !r.ok), 'detecta extremos inventados por interpolación');
  assert.ok(CIRCUIT.spacing > 0);
  ok('la verificación de rieles rechaza interpolaciones que inventan extremos');

  /* ---------- voz y subtítulos ---------- */
  Object.assign(voiceConfig, { cps: 4000, minHoldMs: 20, tailMs: 5 });
  voice._reset();
  voice.configure({ enabled: true, volume: 0.9, subtitles: true, minimal: false });
  Object.assign(voiceConfig, { cps: 300, minHoldMs: 500, tailMs: 5 });
  const order: string[] = [];
  const p1 = voice.say('Primer mensaje largo para comprobar subtítulos.', { priority: 1, key: 'a', cooldown: 0 }).then(() => order.push('a'));
  assert.ok(getVoiceSnapshot().active && getVoiceSnapshot().text.startsWith('Primer'), 'subtítulo activo sin síntesis de voz');
  await sleep(140);
  assert.ok(getVoiceSnapshot().shown > 0, 'los subtítulos avanzan sincronizados');
  Object.assign(voiceConfig, { cps: 4000, minHoldMs: 20, tailMs: 5 });
  const p2 = voice.say('Mensaje de baja prioridad.', { priority: 0, key: 'b', cooldown: 0 }).then(() => order.push('b'));
  const p3 = voice.say('Mensaje urgente.', { priority: 3, key: 'c', cooldown: 0 }).then(() => order.push('c'));
  await Promise.all([p1, p2, p3]);
  assert.equal(order[order.length - 1], 'c', 'la urgente se dice al final tras descartar lo obsoleto'); assert.ok(order.includes('a') && order.includes('b'), 'las interrumpidas o descartadas se resuelven sin colgar');
  assert.ok(order.includes('c') && !getVoiceSnapshot().active, 'cola vaciada sin solapamientos');
  voice._reset();
  // antirrepetición
  let c = 0;
  await Promise.all([voice.say('Repetido', { key: 'r', cooldown: 5000 }).then(() => c++), voice.say('Repetido', { key: 'r', cooldown: 5000 }).then(() => c++)]);
  const t0 = getVoiceSnapshot().id;
  await voice.say('Repetido', { key: 'r', cooldown: 5000 });
  assert.equal(getVoiceSnapshot().id, t0, 'no repite el mismo mensaje dentro del enfriamiento');
  // temas: lo nuevo reemplaza lo obsoleto
  voice._reset();
  const ids: string[] = [];
  const q1 = voice.say('Ruta vieja', { topic: 'nav', key: 'n1', cooldown: 0 }).then(() => ids.push('n1'));
  const q2 = voice.say('Ruta intermedia', { topic: 'nav', key: 'n2', cooldown: 0 }).then(() => ids.push('n2'));
  const q3 = voice.say('Ruta nueva', { topic: 'nav', key: 'n3', cooldown: 0 }).then(() => ids.push('n3'));
  assert.equal(getVoiceSnapshot().text, 'Ruta nueva', 'cancela narraciones obsoletas del mismo tema');
  await Promise.all([q1, q2, q3]);
  // omitir y repetir
  voice._reset();
  voiceConfig.minHoldMs = 400; voiceConfig.cps = 5;
  const sk = voice.say('Un mensaje que tarda varios segundos en terminar por sí solo.', { key: 'sk', cooldown: 0, priority: 1 });
  assert.ok(getVoiceSnapshot().active); voice.skip(); await sk; assert.ok(!getVoiceSnapshot().active, 'omitir diálogo');
  Object.assign(voiceConfig, { cps: 4000, minHoldMs: 20 });
  await voice.repeat(); assert.ok(true);
  // desactivar voz mantiene los subtítulos; ausencia de voces
  voice.configure({ enabled: false });
  const off = voice.say('Solo subtítulos', { key: 'off', cooldown: 0 }); assert.ok(getVoiceSnapshot().active && !getVoiceSnapshot().speaking); await off;
  voice.configure({ enabled: true });
  assert.equal(getVoiceSnapshot().supported, false, 'sin SpeechSynthesis el juego sigue con subtítulos');
  const v = pickVoice([{ name: 'Microsoft Helena - Spanish (Spain)', lang: 'es-ES', localService: true }, { name: 'Google español de Estados Unidos', lang: 'es-US', localService: false }, { name: 'English', lang: 'en-US' }, { name: 'Paulina', lang: 'es-MX', localService: true }], true);
  assert.equal(v?.name, 'Paulina', 'prefiere es-MX/es-419/es-CO sobre es-ES');
  assert.equal(pickVoice([{ name: 'English', lang: 'en-US' }]), null, 'sin voz en español');
  const off2 = pickVoice([{ name: 'Online Natural', lang: 'es-MX', localService: false }, { name: 'Local', lang: 'es-ES', localService: true }], false);
  assert.equal(off2?.name, 'Local', 'sin conexión prefiere voces locales');
  ok('voz: cola con prioridades, antirrepetición, temas, omitir, repetir, silencio y selección de voz');

  /* ---------- navegación A* ---------- */
  const box = (minx: number, maxx: number, minz: number, maxz: number) => ({ minx, maxx, minz, maxz });
  const wall = new NavGrid(box(0, 40, 0, 20), [box(18, 22, 0, 15)], 0.6, 0.5);
  const around = wall.find({ x: 5, z: 5 }, { x: 35, z: 5 })!;
  assert.ok(around && pathLength(around) > 30 + 5, 'rodea un muro en lugar de línea recta');
  assert.ok(around.some((p) => p.z > 15.5), 'pasa por la abertura');
  const closed = new NavGrid(box(0, 40, 0, 20), [box(18, 22, 0, 20)], 0.6, 0.5).findEx({ x: 5, z: 5 }, { x: 35, z: 5 });
  assert.ok(closed && closed.partial && closed.path[closed.path.length - 1].x < 18, 'V3: destino inalcanzable → ruta parcial hasta el punto alcanzable más cercano (no null ni a través del muro)');
  ok('A*: rodea obstáculos y detecta rutas imposibles');

  /* ---------- evaluación, diagnóstico y persistencia ---------- */
  state.resetProgress();
  let p = state.getState().progress;
  assert.equal(state.computeReport(p).diag.rows.length, 0);
  const T = A.buildPhase('pre');
  // primer intento incorrecto en la comparación: se registra antes de explicar
  const rec = (kind: any, first: boolean, correct = true, hints = 0, assisted = false) => ({ firstAnswer: 'x', firstCorrect: first, attempts: first ? 1 : 2, correct, hints, assisted });
  state.patchProgress((q) => ({ diag: { ...q.diag, pre: { compare: rec('compare', false), locate: rec('locate', true), interval: rec('interval', true), conclusion: rec('conclusion', false, true, 1, true) } } }));
  p = state.getState().progress;
  const lv = A.phaseLevels(p.diag.pre);
  assert.equal(lv.coordenadas, 'seguro'); assert.equal(lv.comparacion, 'desarrollo'); assert.equal(lv.argumentacion, 'apoyo');
  assert.ok(ad.extraHints('s1_records', p).length === 0, 'habilidad segura: sin explicaciones repetitivas');
  assert.ok(ad.extraHints('s5_c4', p).length >= 1, 'habilidad en desarrollo: ejemplo adicional');
  assert.ok(ad.extraHints('s6_claim', p).length === 2, 'necesita apoyo: ejemplo y demostración');
  assert.equal(ad.supportFor('s2_points', p), 'minimo');
  ok('diagnóstico: niveles por habilidad y pistas adaptativas');
  state.patchProgress((q) => ({ diag: { ...q.diag, post: { compare: rec('compare', true), locate: rec('locate', true), interval: rec('interval', true), conclusion: rec('conclusion', true) } } }));
  state.recordCheck('s5_c1', false); state.recordCheck('s5_c1', true); state.markDone('s5_c1'); state.recordHint('s5_c1');
  p = state.getState().progress;
  const rp = state.computeReport(p);
  assert.equal(rp.firstTry.done, 1); assert.equal(rp.firstTry.clean, 0, 'el acierto final no se confunde con precisión al primer intento');
  assert.equal(rp.diag.preFirst, 2); assert.equal(rp.diag.postFirst, 4);
  assert.ok(rp.diag.rows.some((r) => r.skill === 'argumentacion' && r.pre === 'apoyo' && r.post === 'seguro' && /Avanz/.test(r.change)));
  assert.ok(!('performance' in rp) && !('rank' in rp), 'sin porcentaje de desempeño ni rangos predeterminados');
  assert.equal(rp.complete, false);
  ok('evaluación: diagnóstico, primer intento, reintentos, pistas y comparación pre/post separados');
  // persistencia: ida y vuelta + migración desde la V1
  await sleep(350);
  const saved = JSON.parse(store['sinuquest.v1']);
  assert.deepEqual(saved.diag.pre.compare.firstCorrect, false);
  const v1 = { version: 1, started: true, unlocked: 2, station: 2, items: { s1_sensor: { checks: 1, wrong: 0, hints: 0, done: true } }, s2Points: Array(7).fill(true), s2Values: Array(7).fill(1), s3Seen: [], exp: [1, 2, 3, 4, 5, 6, 7], expPred: {}, expPredOk: {}, journal: [], tutorialDone: true, claim: { verdict: null, evidence: [] }, playedMs: 5 };
  const mig = state.mergeProgress(v1 as any);
  assert.ok(mig.introDone && mig.diag && mig.report && mig.items.s1_sensor.done && mig.unlocked === 2 && mig.exp[6] === 7, 'una partida V1 se conserva y no repite la intro');
  ok('persistencia: guardado, recarga y migración de partidas V1');
  // datos experimentales separados de los oficiales
  assert.notEqual(state.getState().progress.exp, OFFICIAL_CM);
  state.patchProgress((q) => ({ exp: q.exp.map((x, i) => (i === 2 ? 450 : x)) }));
  assert.equal(OFFICIAL_CM[2], 330);

  /* ---------- juego: intro, tutorial, ruta, dron ---------- */
  state.resetProgress();
  const game = new Game();
  await game.init(canvas, () => {});
  const frame = (n: number) => { for (let i = 0; i < n; i++) (game.engine.updaters as any).forEach((u: any) => u(1 / 60, (game.engine.time += 1 / 60))); };
  game.begin(true);
  assert.equal(state.getState().mode, 'intro');
  frame(60);
  assert.ok(getVoiceSnapshot().speaker === 'Base Sinú' && getVoiceSnapshot().active, 'la intro narra con subtítulos');
  const camY0 = game.engine.camera.position.y; frame(240);
  assert.ok(Math.abs(game.engine.camera.position.y - camY0) > 0.5 || game.engine.camera.position.x !== 0, 'la cámara cinematográfica se mueve');
  game.skipIntro();
  assert.equal(state.getState().mode, 'walking'); assert.ok(state.getState().progress.introDone);
  ok('introducción cinematográfica: narración, cámara y omisión');
  // continuar partida: no vuelve a la intro
  game.begin(false);
  assert.equal(state.getState().mode, 'walking', 'al continuar no se repite la intro');

  // tutorial por acciones reales
  state.setState({ tutorialStep: 0 }); state.patchProgress(() => ({ tutorialDone: false }));
  frame(5); assert.equal(state.getState().tutorialStep, 0, 'no avanza sin acción');
  game.input.keys.add('w'); frame(30); assert.equal(state.getState().tutorialStep, 1, 'caminar completa el paso 1'); game.input.keys.clear();
  game.input.keys.add('w'); game.input.keys.add('shift'); frame(20); assert.equal(state.getState().tutorialStep, 2, 'correr'); game.input.keys.clear();
  game.input.addLook(0.3, 0); frame(3); assert.equal(state.getState().tutorialStep, 3, 'orientar la cámara');
  game.input.pulse('cam'); frame(3); assert.equal(state.getState().tutorialStep, 4, 'cambiar de cámara');
  ok('tutorial: caminar, correr, mirar y cambiar de cámara se reconocen');

  // ruta luminosa hacia el primer objetivo (terminal de diagnóstico)
  game.input.pulse('cam'); frame(3);
  game.pos.set(ST[0].cx - 20, ST[0].y, ST[0].cz + 4); frame(40);
  assert.equal(getHud().navName, 'Terminal de diagnóstico', 'objetivo actual: diagnóstico primero');
  assert.ok(game.navPts && game.navPts.length >= 2 && game.route.hasPath, 'ruta calculada y dibujada');
  const d0 = getHud().navDist!;
  const straight = Math.hypot(game.pos.x - -7, game.pos.z - 8.9);
  assert.ok(d0 >= straight - 0.5, 'distancia restante por el camino');
  // sin atravesar colliders
  const cols = game.zones.get(0)!.st.colliders;
  const inside = (x: number, z: number) => cols.some((b) => x > b.minx && x < b.maxx && z > b.minz && z < b.maxz);
  let hit = 0; for (let i = 0; i < game.navPts!.length - 1; i++) { const a = game.navPts![i], b = game.navPts![i + 1]; for (let k = 0; k <= 20; k++) if (inside(a.x + (b.x - a.x) * k / 20, a.z + (b.z - a.z) * k / 20)) hit++; }
  assert.equal(hit, 0, 'la ruta no atraviesa maquinaria ni edificios');
  // desvío → recalcula
  const rc = game.navRecalc; game.pos.set(ST[0].cx - 2, ST[0].y, ST[0].cz + 14); frame(40);
  assert.ok(game.navRecalc > rc, 'recalcula al desviarse'); ok('ruta luminosa: objetivo, distancia, obstáculos y recalculo');
  // llegar y usar el instrumento
  game.pos.set(ST[0].cx - 7, ST[0].y, ST[0].cz + 8.9); frame(30);
  assert.ok(game.navReached, 'llegada al objetivo'); assert.equal(state.getState().tutorialStep, 5, 'seguir la ruta completa el paso');
  game.input.pulse('interact'); frame(3);
  assert.equal(state.getState().panel, 's1_diag'); assert.equal(state.getState().tutorialStep, 6, 'usar un instrumento');
  // resolver el diagnóstico con las funciones de dominio (primer intento incorrecto en el reto 2)
  assert.ok(!A.checkAnswer(T[1], { value: T[1].answerCm + 20 }) && A.checkAnswer(T[1], { value: T[1].answerCm }));
  for (const k of A.TASK_KINDS) state.patchProgress((q) => ({ diag: { ...q.diag, pre: { ...q.diag.pre, [k]: rec(k, true) } } }));
  state.markDone('s1_diag'); state.closePanel(); frame(60);
  assert.equal(getHud().navName, 'Sensor de nivel', 'al completar un objetivo la ruta se actualiza al siguiente'); ok('la ruta se actualiza al completar el objetivo');
  state.openScreen('journal'); frame(3); assert.equal(state.getState().tutorialStep, 7, 'diario'); state.closeScreen(); frame(3);
  // dron: no atraviesa personaje ni colliders, y señala
  let minD = 99, inCol = 0;
  for (let i = 0; i < 400; i++) { game.input.keys.add(i % 120 < 60 ? 'w' : 'd'); frame(1); const r = game.drone.root.position; minD = Math.min(minD, Math.hypot(r.x - game.pos.x, r.z - game.pos.z)); if (cols.some((b) => r.y < (b.maxy ?? 9) + 0.2 && r.x > b.minx && r.x < b.maxx && r.z > b.minz && r.z < b.maxz)) inCol++; }
  game.input.keys.clear();
  assert.ok(minD > 1.0, 'el dron mantiene distancia del personaje (' + minD.toFixed(2) + ')'); assert.equal(inCol, 0, 'el dron no atraviesa instrumentos ni muros');
  ok('SINU-01: distancia al personaje y sin atravesar sólidos');
  // completar estación → objetivo vagoneta → subir con animación → acelerar y frenar
  for (const id of state.STATION_ITEMS[0]) { state.recordCheck(id, true); state.markDone(id); }
  game.pos.set(ST[0].cx, ST[0].y, ST[0].cz + 6); frame(40);
  assert.equal(getHud().navName, 'Vagoneta');
  game.input.pulse('board'); frame(5);
  assert.equal(state.getState().mode, 'driving'); const v0 = game.main.v; frame(20); assert.equal(game.main.v, v0, 'no se conduce durante la animación de subida'); frame(60);
  assert.equal(state.getState().tutorialStep, 8, 'subir a la vagoneta');
  game.input.keys.add('w'); frame(90); game.input.keys.delete('w'); game.input.keys.add('s'); frame(30); game.input.keys.clear();
  assert.equal(state.getState().tutorialStep, 9, 'acelerar y frenar'); assert.ok(state.getState().progress.tutorialDone);
  assert.ok(getHud().navKind === 'rail', 'en conducción la guía usa los rieles y la baliza'); assert.ok(getHud().navName);
  ok('tutorial completo: ruta, instrumento, diario, vagoneta, aceleración y freno');
  game.destroy();

  /* ---------- seis estaciones: interactuables alcanzables por A* ---------- */
  const g2 = new Game(); await g2.init(canvas, () => {});
  const fr2 = (n: number) => { for (let i = 0; i < n; i++) (g2.engine.updaters as any).forEach((u: any) => u(1 / 60, (g2.engine.time += 1 / 60))); };
  g2.begin(false);
  for (let k = 0; k < 6; k++) {
    g2.travelTo(k, true); fr2(5);
    const z = g2.zones.get(k)!; const grid = new NavGrid(z.st.bounds, z.st.colliders, 0.62, 0.5);
    for (const it of z.st.interactables) {
      const path = grid.find({ x: ST[k].cx, z: ST[k].cz + 6 }, { x: it.pos.x, z: it.pos.z });
      assert.ok(path && path.length >= 2, `estación ${k + 1}: ruta a «${it.label}»`);
      const last = path![path!.length - 1];
      assert.ok(Math.hypot(last.x - it.pos.x, last.z - it.pos.z) < it.r, `estación ${k + 1}: la ruta termina dentro del radio de «${it.label}»`);
    }
    assert.ok(projectOnPath([{ x: 0, z: 0 }, { x: 10, z: 0 }], { x: 5, z: 2 }).dist === 2);
  }
  ok('seis estaciones: todos los instrumentos son alcanzables por la ruta calculada');
  g2.setQuality('light'); fr2(10); g2.setQuality('high'); fr2(10);
  assert.ok(g2.route.group.parent, 'la ruta sobrevive al cambio de calidad'); ok('modo ligero y alto conservan la ruta');
  g2.destroy();
  console.log('\nPruebas V2 superadas');
  process.exit(0);
};

run().catch((e) => { console.error('FALLO', e); process.exit(1); });
