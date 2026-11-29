/** Pruebas V6: Ribera íntegra, sin transporte acuático, introducción de cuatro escenas, mirador y sendero peatonal, gestos y libreta (npx tsx tests/v6.test.ts). */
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
Object.defineProperty(g, 'navigator', { value: { userAgent: 'Sinú Quest v6 test', hardwareConcurrency: 8 }, configurable: true, writable: true });
// Frame mocks are unconditional, including when Node already provides navigator.
g.requestAnimationFrame = () => 0;
g.cancelAnimationFrame = () => {};
import assert from 'node:assert/strict';

const ok = (m: string) => console.log('ok -', m);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const run = async () => {
  const { rendererFactory } = await import('../src/engine/engine');
  rendererFactory.create = () => ({ shadowMap: { enabled: false, type: 0 }, setPixelRatio() {}, setSize() {}, render() {}, dispose() {}, forceContextLoss() {}, toneMapping: 0, toneMappingExposure: 1 } as any);
  const fs = await import('node:fs');
  const crypto = await import('node:crypto');
  const state = await import('../src/core/state');
  const { Game } = await import('../src/game/game');
  const { ST } = await import('../src/world/layout');
  const { MIRADOR, onMiradorNetwork } = await import('../src/world/stations/mirador');
  const { terrainHeight } = await import('../src/world/terrain');
  const { NavGrid } = await import('../src/engine/nav');
  const { getHud } = await import('../src/game/hud');
  const sha = (f: string) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

  /* ---------- 1 · Ribera íntegra ---------- */
  assert.equal(sha('src/assets/ribera.glb'), '03de39ef0536fc4c0d02b622f453b4c01c222880a0d81435066e2ae1ddf87ebc', 'ribera.glb es el original (V5.1)');
  assert.equal(sha('art/Ribera.blend'), 'fb55ec82865556b79b66917084cf86276cacce91a17750d05ce56a2c210bd661', 'Ribera.blend es el original (V5.1)');
  for (const f of ['art/Ribera.blend1', 'art/Ribera.png', 'art/Ribera-en-movimiento.gif']) assert.ok(fs.existsSync(f), `se conserva ${f}`);
  ok('Ribera: GLB y fuentes de Blender idénticos a la V5.1');

  /* ---------- 2 · sin transporte acuático ---------- */
  const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e: any) => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
  const banned = /\b(barco|barcos|lancha|lanchas|canoa|canoas|balsa|balsas|bote|botes|embarcadero|embarcaderos|muelle de abordaje|zarpar|navegaci[oó]n acu[aá]tica)\b/i;
  const hits: string[] = [];
  for (const f of walk('src').filter((x) => /\.(ts|tsx)$/.test(x))) fs.readFileSync(f, 'utf8').split('\n').forEach((ln, i) => { const code = ln.replace(/^\s*(\/\/|\*|\/\*).*/, ''); if (banned.test(code.replace(/d !== 'lancha'/, ''))) hits.push(`${f}:${i + 1}: ${ln.trim().slice(0, 80)}`); });
  assert.deepEqual(hits, [], 'ninguna mecánica ni texto de transporte acuático en el código');
  ok('sin barcos, lanchas, canoas, balsas ni embarcaderos en el código fuente');

  /* ---------- 3 · introducción de cuatro escenas ---------- */
  state.resetProgress();
  const { readFile } = await import('node:fs/promises');
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = (async (url: any) => new Response(new Uint8Array(await readFile(new URL(String(url)))))) as any;
  const game = new Game();
  await game.init(canvas, () => {});
  globalThis.fetch = fetchOriginal;
  const frame = (n: number) => { for (let i = 0; i < n; i++) (game.engine.updaters as any).forEach((u: any) => u(1 / 60, (game.engine.time += 1 / 60))); };
  // las escenas encadenan promesas: se cede el hilo entre bloques de fotogramas
  const tick = async (n: number) => { for (let i = 0; i < n; i++) { frame(1); await sleep(0); } };
  game.begin(true);
  assert.equal(state.getState().mode, 'intro'); frame(10);
  assert.equal(getHud().introScene, 1, 'escena 1 · el mirador');
  const camStart = game.engine.camera.position.clone(); await tick(100);
  assert.ok(game.engine.camera.position.distanceTo(camStart) > 20, 'la cámara baja desde la vista del río hasta el mirador'); await tick(140);
  assert.equal(getHud().introScene, 2, 'escena 2 · la anomalía (≈4 s)');
  await tick(40); // el gesto anterior se desvanece antes de entrar el nuevo (sin saltos)
  assert.equal(game.ch.gestureState().name, 'curious', 'Ribera reacciona con curiosidad');
  await tick(200); assert.equal(getHud().introScene, 3, 'escena 3 · la misión (≈5 s)');
  assert.equal(game.ch.gestureState().name === null || game.ch.gestureState().name === 'listen' || game.ch.gestureState().name === 'curious', true);
  const snap = (await import('../src/audio/voice')).getVoiceSnapshot();
  assert.equal(snap.speaker, 'SINU-01', 'SINU-01 interviene en la escena 3');
  assert.match(snap.text, /siete registros del río/);
  await tick(320); // 5 s + margen
  assert.equal(state.getState().mode, 'walking', 'escena 4 · el control vuelve al estudiante');
  assert.ok(state.getState().progress.introDone && getHud().introScene === 0);
  assert.ok(onMiradorNetwork(game.pos.x, game.pos.z), 'el estudiante comienza en el mirador, no dentro de la Base');
  assert.ok(game.pos.x < -60, 'lejos de la Base Sinú');
  ok('introducción: 4 escenas, cámara, gesto de curiosidad, SINU-01 y entrega del control en el mirador');

  /* ---------- omisión y continuar ---------- */
  state.resetProgress(); game.begin(true); frame(30); game.skipIntro();
  assert.equal(state.getState().mode, 'walking'); assert.ok(state.getState().progress.introDone);
  state.patchProgress(() => ({ introDone: false, started: true })); game.begin(false);
  assert.equal(state.getState().mode, 'walking', 'continuar una partida no reproduce la cinemática'); assert.ok(state.getState().progress.introDone);
  ok('la cinemática se puede omitir y «Continuar» no la repite');

  /* ---------- 4 · sendero peatonal: conectividad, colisiones y terreno ---------- */
  state.resetProgress(); game.begin(true); game.skipIntro(); frame(10);
  const z0 = game.zones.get(0)!;
  const grid = new NavGrid(z0.st.bounds, z0.st.colliders, 0.62, 0.5);
  const mir = z0.st.interactables.find((i) => i.id === 'mirador')!;
  assert.ok(mir && mir.pos.x < -70, 'el instrumento está en el mirador');
  const route = grid.find({ x: ST[0].cx - 20, z: ST[0].cz + 12 }, { x: mir.pos.x, z: mir.pos.z });
  assert.ok(route && route.length >= 2, 'ruta peatonal desde la Base hasta el mirador');
  assert.ok(route!.every((p) => onMiradorNetwork(p.x, p.z, 0.2) || (p.x >= -43.6 && p.z >= 2.4)), 'la ruta sigue el sendero (no atraviesa terreno libre)');
  const back = grid.find({ x: mir.pos.x, z: mir.pos.z }, { x: -7, z: 8.9 });
  assert.ok(back && back.length >= 2, 'ruta de regreso del mirador a la terminal de diagnóstico');
  // el sendero es 100 % transitable y lo que queda fuera se bloquea
  for (let i = 0; i < MIRADOR.path.length - 1; i++) {
    const [ax, az] = MIRADOR.path[i], [bx, bz] = MIRADOR.path[i + 1];
    for (let k = 0; k <= 40; k++) { const p = new (await import('three')).Vector3(ax + (bx - ax) * k / 40, 0, az + (bz - az) * k / 40); const q = p.clone(); game.col.resolve(q, 0.5); assert.ok(q.distanceTo(p) < 1e-6, `tramo ${i}: transitable en (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`); }
  }
  for (const [x, z] of [[-66, -5], [-75, 5], [-54, 20], [-90, -3]] as [number, number][]) { const q = new (await import('three')).Vector3(x, 0, z); game.col.resolve(q, 0.5); assert.ok(Math.hypot(q.x - x, q.z - z) > 0.4, `(${x}, ${z}) fuera del sendero queda bloqueado`); }
  // el terreno no tapa las tablas (la cubierta está a ST[0].y)
  let maxH = -9; for (let x = -98; x <= -43; x += 1.5) for (let z = -28; z <= 13; z += 1.5) if (onMiradorNetwork(x, z)) maxH = Math.max(maxH, terrainHeight(x, z));
  console.log(`  (terreno máximo bajo el sendero: ${maxH.toFixed(2)} m · cubierta: ${ST[0].y} m)`);
  assert.ok(maxH < ST[0].y - 0.05, 'el terreno queda por debajo de las tablas del sendero');
  ok('sendero: conectividad por A*, colisiones, bloqueo del exterior y terreno bajo la cubierta');

  /* ---------- 5 · activación del instrumento y libreta ---------- */
  game.pos.set(mir.pos.x, ST[0].y, mir.pos.z + 0.4); frame(5);
  assert.equal(getHud().prompt, 'Activar el instrumento de monitoreo');
  game.input.pulse('interact'); frame(2);
  assert.ok(state.getState().progress.discoveries.includes('registros'), 'el instrumento se activa');
  frame(90); // 1,5 s: manos al instrumento → libreta
  assert.equal(game.ch.gestureState().name === 'write' || game.ch.gestureState().name === 'interact', true);
  frame(60);
  const gs = game.ch.gestureState(); assert.equal(gs.name, 'write'); assert.ok(gs.weight > 0.7, 'gesto de escritura bien mezclado');
  let nb = false; game.ch.foreL.traverse((o: any) => { if (o.visible && o.children?.length === 1 && o.position?.y === -0.3) nb = true; }); assert.ok(nb, 'la libreta de campo aparece en la mano');
  frame(150); assert.equal(game.ch.gestureState().name, null, 'el gesto termina y el control se devuelve');
  game.input.keys.add('w'); frame(20); game.input.keys.clear();
  ok('instrumento: animación contextual, libreta de campo y ruta hacia la Base');

  /* ---------- 6 · calidad de los gestos (sin saltos) ---------- */
  game.ch.gesture('cheer'); let prev = game.ch.gestureState().weight, maxStep = 0;
  for (let i = 0; i < 60; i++) { game.ch.pose('idle', 1 / 60, 0); const w = game.ch.gestureState().weight; maxStep = Math.max(maxStep, Math.abs(w - prev)); prev = w; }
  assert.ok(maxStep < 0.08, `el peso del gesto cambia con suavidad (máx. ${maxStep.toFixed(3)} por fotograma)`);
  const armUp = Math.abs(game.ch.armR.rotation.z); game.ch.gesture(null); for (let i = 0; i < 60; i++) game.ch.pose('idle', 1 / 60, 0);
  assert.ok(armUp > 1.2 && Math.abs(game.ch.armR.rotation.z) < 0.3, 'al celebrar levanta los brazos y luego vuelve al reposo');
  const hy = game.ch.hips.position.y; assert.ok(hy > 0.85 && hy < 1.0, 'escala y apoyo de pies correctos en reposo');
  ok('gestos de Ribera: mezcla suave, brazos y retorno al reposo, apoyo correcto');

  game.destroy();
  console.log('\nPruebas V6 superadas');
  process.exit(0);
};
run().catch((e) => { console.error(e); process.exit(1); });
