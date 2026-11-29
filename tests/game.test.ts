/** Simulación de partida sin GPU: caminar, colisiones, interacción, conducción, frenado y bloqueos (npx tsx tests/game.test.ts). */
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
Object.defineProperty(g, 'navigator', { value: { userAgent: "Sinú Quest game test", hardwareConcurrency: 8 }, configurable: true, writable: true });
// Frame mocks are unconditional, including when Node already provides navigator.
g.requestAnimationFrame = () => 0;
g.cancelAnimationFrame = () => {};
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const run = async () => {
  const { rendererFactory } = await import('../src/engine/engine');
  rendererFactory.create = () => ({ shadowMap: { enabled: false, type: 0 }, setPixelRatio() {}, setSize() {}, render() {}, dispose() {}, forceContextLoss() {}, toneMapping: 0, toneMappingExposure: 1 } as any);
  const { Game } = await import('../src/game/game');
  const state = await import('../src/core/state');
  const { getHud, setHudThrottle } = await import('../src/game/hud'); setHudThrottle(0);
  const { ST } = await import('../src/world/layout');
  state.resetProgress();
  const game = new Game();
  const steps: number[] = [];
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = async url => new Response(new Uint8Array(await readFile(new URL(String(url)))));
  try {
    await game.init(canvas, (p) => steps.push(p));
  } finally {
    globalThis.fetch = fetchOriginal;
  }
  assert.equal(game.ch.footL.name, 'footL', 'se carga el personaje articulado de Blender');
  for (const mode of ['idle', 'walk', 'run'] as const) {
    for (let i = 0; i < 90; i++) {
      game.ch.pose(mode, 1 / 60, 4);
      game.ch.root.updateMatrixWorld(true);
      for (const foot of [game.ch.footL, game.ch.footR]) {
        const boot = foot.children[0] as import('three').Mesh;
        const bottom = boot.geometry.boundingBox!.clone().applyMatrix4(boot.matrixWorld).min.y;
        assert.ok(bottom >= -1e-6, 'la suela queda sobre el plano de apoyo');
      }
    }
  }
  for (let i = 0; i <= 32; i++) game.ch.pose('board', 1 / 30, 0, i / 32);
  assert.ok(game.ch.legL.rotation.x < -1.2, 'el clip de embarque llega a la postura sentada');
  for (let i = 0; i < 18; i++) game.ch.pose('sit', 1 / 30, 0);
  assert.ok(game.ch.shinL.rotation.x > 1 && game.ch.hips.position.y < .56, 'se mantiene la postura de conducción');
  for (let i = 0; i < 18; i++) game.ch.pose('idle', 1 / 30, 0);
  assert.ok(game.ch.hips.position.y > .89, 'al bajar se recupera la postura de pie');
  assert.equal(steps[steps.length - 1], 100); assert.ok(steps.every((v, i) => i === 0 || v >= steps[i - 1]), 'progreso de carga real y monótono');
  game.begin(true);
  assert.equal(state.getState().mode, 'intro', 'V2: una partida nueva empieza con la introducción');
  game.skipIntro();
  assert.equal(state.getState().mode, 'walking');
  assert.ok(state.getState().progress.introDone);
  const frame = (n: number) => { for (let i = 0; i < n; i++) (game.engine.updaters as any).forEach((u: any) => u(1 / 60, (game.engine.time += 1 / 60))); };
  frame(30);
  assert.ok(game.zones.has(0) && game.zones.has(1), 'zonas S1 y S2 cargadas progresivamente'); assert.ok(!game.zones.has(3), 'S4 no cargada aún');

  // movimiento + colisiones + límites
  const p0 = game.pos.clone();
  game.input.keys.add('d'); frame(60); game.input.keys.clear();
  assert.ok(game.pos.distanceTo(p0) > 2, 'el personaje se mueve');
  game.input.keys.add('s'); game.input.keys.add('shift'); frame(600); game.input.keys.clear();
  const b = game.col.bounds!; assert.ok(game.pos.z >= b.minz && game.pos.z <= b.maxz && game.pos.x >= b.minx && game.pos.x <= b.maxx, 'límites de la estación');
  // colisión contra el sensor (14, 9 local): caminar hacia él
  game.pos.set(ST[0].cx + 14, ST[0].y, ST[0].cz + 2.7); game.rig.yaw = 0; game.input.keys.add('w'); frame(240); game.input.keys.clear();
  const z = game.zones.get(0)!.st; const sensor = z.colliders.find((c) => Math.abs(c.minx + c.maxx - 2 * (ST[0].cx + 14)) < 0.1)!;
  assert.ok(sensor && game.pos.z < sensor.minz - 0.3, 'colisión con maquinaria: no atraviesa el sensor');

  // interacción contextual
  game.pos.set(ST[0].cx + 14, ST[0].y, ST[0].cz + 5.5); frame(5);
  assert.ok(getHud().prompt?.includes('Sensor'), 'prompt contextual: ' + getHud().prompt);
  game.input.pulse('interact'); frame(2);
  assert.equal(state.getState().panel, null, 'V3: sin diagnóstico inicial no se abre ninguna actividad de enseñanza');
  state.markDone('s1_diag');
  game.input.pulse('interact'); frame(2);
  assert.equal(state.getState().panel, 's1_sensor'); assert.equal(state.getState().mode, 'interacting');
  game.input.keys.add('w'); const pp = game.pos.clone(); frame(30); assert.ok(game.pos.distanceTo(pp) < 0.01, 'con una consola abierta el personaje no se mueve'); game.input.keys.clear();
  state.closePanel(); assert.equal(state.getState().mode, 'walking');

  // cambio de cámara
  game.input.pulse('cam'); frame(2); assert.equal(state.getState().camera, 'first'); game.input.pulse('cam'); frame(2); assert.equal(state.getState().camera, 'third');

  // subir bloqueado antes de completar
  game.pos.set(ST[0].cx, ST[0].y, ST[0].cz + 3.5); frame(3); game.input.pulse('board'); frame(3);
  assert.equal(state.getState().mode, 'walking', 'no se puede subir con la estación incompleta');

  // completar S1 → subir → conducir
  for (const id of ['s1_diag', 's1_sensor', 's1_ruler', 's1_records', 's1_terminal']) { state.recordCheck(id, true); state.markDone(id); }
  frame(5); assert.equal(state.getState().progress.unlocked, 1);
  game.input.pulse('board'); frame(3); assert.equal(state.getState().mode, 'driving');
  const stops = game.mt.stops;
  // a mitad del tramo: frenar, detenerse y retroceder de forma controlada
  game.input.keys.add('w'); frame(60 * 4); game.input.keys.clear(); game.input.keys.add('s');
  frame(60 * 3); assert.ok(Math.abs(game.main.v) < 0.5 || game.main.v < 0, 'frenado hasta detenerse');
  const sMid = game.main.s; frame(120); assert.ok(game.main.v < 0 && game.main.s < sMid, 'retroceso controlado en tramo permitido'); assert.ok(game.main.v >= -5.01, 'retroceso limitado');
  game.input.keys.clear(); game.input.keys.add('s'); frame(60 * 60); game.input.keys.clear();
  assert.ok(game.main.s >= stops[0] - 1e-6 && Math.abs(game.main.s - stops[0]) < 0.1, 'el retroceso se detiene en la estación de origen');
  game.input.keys.add('w'); let maxV = 0; let f = 0;
  while (f++ < 60 * 90 && !(getHud().docked && game.main.v === 0 && game.main.s > stops[0] + 5)) { frame(1); maxV = Math.max(maxV, Math.abs(game.main.v)); assert.ok(game.main.s <= stops[1] + 1e-6, 'nunca rebasa la estación bloqueada'); }
  assert.ok(Math.abs(game.main.s - stops[1]) < 0.1, `frenado automático en S2 (s=${game.main.s.toFixed(2)} vs ${stops[1].toFixed(2)})`);
  assert.ok(maxV > 5 && maxV <= 16.01, 'aceleración gradual con límite: ' + maxV.toFixed(1));
  console.log('ok - S1→S2 en', (f / 60).toFixed(1), 's, vmax', maxV.toFixed(1), 'm/s');
  frame(120); assert.ok(game.main.s <= stops[1] + 1e-6, 'bloqueada tras S2');
  game.input.keys.clear();
  // descender en S2
  game.input.pulse('board'); frame(3); assert.equal(state.getState().mode, 'walking'); assert.equal(state.getState().station, 1);
  console.log('ok - descenso en S2, estación', state.getState().station + 1);

  // completar S2 → circuito → S3
  for (const id of ['s2_axes', 's2_points']) { state.recordCheck(id, true); state.markDone(id); }
  state.patchProgress(() => ({ s2Points: Array(7).fill(true) })); frame(5);
  game.input.pulse('board'); frame(3); game.input.keys.add('w'); let circ = false; f = 0; let minH = 1e9;
  while (f++ < 60 * 120 && !(game.main.v === 0 && game.main.s > stops[1] + 5)) { frame(1); if (getHud().circuitT !== null && getHud().circuitT! > 0.3 && getHud().circuitT! < 0.7) circ = true; minH = Math.min(minH, game.cart.root.position.y); }
  assert.ok(circ, 'HUD sincronizado con el circuito'); assert.ok(Math.abs(game.main.s - stops[2]) < 0.1, 'llegó a S3 por el circuito');
  game.input.keys.clear(); game.input.pulse('board'); frame(3); assert.equal(state.getState().station, 2);
  console.log('ok - circuito de datos recorrido hasta S3, cache de zonas:', [...game.zones.keys()].join(','));
  assert.ok(!game.zones.has(5), 'S6 no cargada (carga progresiva)');

  // calidad en caliente
  game.setQuality('light'); frame(10); assert.ok(game.zones.size >= 2); game.setQuality('high'); frame(10);
  // travel y pausa
  game.travelTo(0); frame(5); assert.equal(state.getState().station, 0);
  game.pause(); assert.equal(state.getState().mode, 'paused'); game.resume(); assert.equal(state.getState().mode, 'walking');
  game.destroy();
  console.log('ok - calidad en caliente, viaje, pausa y destrucción');
  process.exit(0);
};
run().catch((e) => { console.error('FALLO', e); process.exit(1); });
