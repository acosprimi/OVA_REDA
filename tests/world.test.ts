/** Prueba del grafo de escena sin GPU: construye, anima y libera todos los módulos 3D (npx tsx tests/world.test.ts). */
const g = globalThis as any;
const ctx2d = new Proxy({}, { get: () => () => ({ width: 10 }), set: () => true });
g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }), addEventListener() {}, removeEventListener() {}, hidden: false };
g.window = g; g.window.innerWidth = 1280; g.window.innerHeight = 720;
const store: Record<string, string> = {};
Object.defineProperty(g, 'localStorage', { value: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } }, configurable: true, writable: true });
g.matchMedia = () => ({ matches: false });
Object.defineProperty(g, 'navigator', { value: { hardwareConcurrency: 8 }, configurable: true, writable: true });
import assert from 'node:assert/strict';
import * as THREE from 'three';

const run = async () => {
  const { QUALITY } = await import('../src/core/config');
  const { buildTerrain, buildRiver, buildSky, terrainHeight } = await import('../src/world/terrain');
  const { buildMainTrack, buildTrackVisual } = await import('../src/world/track');
  const { DataCircuit } = await import('../src/world/circuit');
  const { buildCharacter, buildCart, buildDrone } = await import('../src/world/models');
  const { buildZoneScenery } = await import('../src/world/vegetation');
  const { OFFICIAL_CM } = await import('../src/data/riverData');
  const { CIRCUIT, circuitY, ST } = await import('../src/world/layout');
  const state = await import('../src/core/state');
  const { disposeTree } = await import('../src/engine/kit');
  const builders = [
    (await import('../src/world/stations/s1')).buildS1, (await import('../src/world/stations/s2')).buildS2, (await import('../src/world/stations/s3')).buildS3,
    (await import('../src/world/stations/s4')).buildS4, (await import('../src/world/stations/s5')).buildS5, (await import('../src/world/stations/s6')).buildS6,
  ];
  const scene = new THREE.Scene();

  for (const qn of ['high', 'light'] as const) {
    const q = QUALITY[qn];
    const t = buildTerrain(q); const r = buildRiver(q);
    assert.ok(t.mesh.geometry.attributes.position.count > 1000);
    r.update(1); t.dispose(); r.dispose();
    console.log('ok - terreno/río', qn);
  }
  buildSky();

  // vía principal
  const mt = buildMainTrack();
  assert.equal(mt.stops.length, 6);
  for (let i = 1; i < 6; i++) assert.ok(mt.stops[i] > mt.stops[i - 1] + 50, 'paradas ordenadas');
  const v = new THREE.Vector3();
  OFFICIAL_CM.forEach((cm, i) => {
    mt.track.at(mt.dayS[i], v);
    assert.ok(Math.abs(v.x - (CIRCUIT.x0 + i * CIRCUIT.spacing)) < 1e-6, 'separación horizontal constante');
    assert.ok(Math.abs(v.y - circuitY(cm)) < 1e-6, 'escala vertical uniforme');
  });
  // sin máximos/mínimos inexistentes en el tramo de datos
  let maxY = -1e9, minY = 1e9;
  for (let s = mt.dataRange[0]; s <= mt.dataRange[1]; s += 0.25) { mt.track.at(s, v); maxY = Math.max(maxY, v.y); minY = Math.min(minY, v.y); }
  assert.ok(maxY <= circuitY(360) + 1e-6 && maxY > circuitY(360) - 0.1 && minY >= circuitY(240) - 1e-6 && minY < circuitY(240) + 0.1, 'sin sobreimpulso');
  mt.stops.forEach((s, i) => { mt.track.at(s, v); assert.ok(Math.abs(v.z - ST[i].cz) < 1.0 && Math.abs(v.x - ST[i].cx) < 1.5, `parada ${i} alineada (${v.x.toFixed(1)},${v.z.toFixed(1)})`); assert.ok(Math.abs(v.y - ST[i].y) < 0.6, `altura parada ${i} ${v.y}`); });
  console.log('ok - vía principal: longitud', mt.track.length.toFixed(0), 'paradas', mt.stops.map((s) => s.toFixed(0)).join(','));
  const tv = buildTrackVisual(mt, true); scene.add(tv); disposeTree(tv);
  console.log('ok - rieles, traviesas, pilotes y puente');

  // circuito dinámico
  const c = new DataCircuit({ levels: [...OFFICIAL_CM] }); scene.add(c.group);
  c.setLevels([200, 220, 240, 260, 280, 300, 320]); for (let i = 0; i < 90; i++) c.update(1 / 60, i / 60);
  c.highlight(2); c.update(0.016, 1);
  const tr = c.toTrack(); assert.ok(tr.length > 50);
  c.dispose();
  console.log('ok - circuito dinámico y vía generada');

  // modelos
  const ch = buildCharacter(); for (const m of ['idle', 'walk', 'run', 'sit'] as const) for (let i = 0; i < 20; i++) ch.pose(m, 0.016, 3);
  buildCart().spin(2); const d = buildDrone(); d.state = 'scan'; d.update(0.016, 1);
  console.log('ok - personaje articulado, vagoneta y dron');

  // zonas
  const sparks: any[] = []; const sfx: string[] = [];
  const main = new DataCircuit({ levels: [...OFFICIAL_CM], postDepth: 6 });
  const ctx: any = { q: QUALITY.high, mainCircuit: main, setMainReveal: (p: boolean[]) => main.setReveal(p, Array.from({ length: 6 }, (_, i) => p[i] && p[i + 1])), sparks: (...a: any[]) => sparks.push(a), sfx: (n: string) => sfx.push(n), startRide: () => {}, droneMode: () => {} };
  for (const qn of ['high', 'light'] as const) {
    ctx.q = QUALITY[qn];
    builders.forEach((b, i) => {
      const st = b(ctx); const sc = buildZoneScenery(i, QUALITY[qn]); scene.add(st.group, sc.group);
      assert.ok(st.interactables.length >= 1, `estación ${i + 1} con interactivos`);
      assert.ok(st.colliders.length >= 1);
      for (let f = 0; f < 120; f++) { st.update(1 / 60, f / 60); sc.update(1 / 60, f / 60); }
      st.sync(true); st.sync(false);
      sc.dispose(); st.dispose();
    });
    console.log('ok - 6 estaciones y vegetación construidas, animadas y liberadas en', qn);
  }

  // estación 2: los brazos completan las tareas cuando se registran puntos
  ctx.q = QUALITY.high;
  const s2 = builders[1](ctx); scene.add(s2.group);
  state.patchProgress((p) => ({ s2Points: p.s2Points.map((_, i) => i < 3), s2Values: p.s2Values.map((_, i) => (i < 3 ? OFFICIAL_CM[i] : null)) }));
  s2.sync(true);
  for (let f = 0; f < 60 * 40; f++) { s2.update(1 / 60, f / 60); if (f % 600 === 0) console.log('  t=', f / 60, JSON.stringify((s2 as any).debug()), 'tgt', main.postTgt.join(''), 'rev', main.postRev.map((x:number)=>x.toFixed(1)).join(',')); }
  assert.ok(main.postTgt.slice(0, 3).every((x) => x === 1) && main.postTgt[3] === 0, 'solo se construyen los 3 puntos correctos');
  assert.ok(main.postRev[0] > 0.99, 'poste revelado por el brazo');
  assert.ok(sfx.includes('place'));
  console.log('ok - brazos robóticos ensamblan puntos correctos (reveal:', main.postRev.map((x) => x.toFixed(1)).join(','), ')');
  s2.dispose();

  // terreno bajo el circuito
  assert.ok(terrainHeight(CIRCUIT.x0, CIRCUIT.z) < circuitY(240) - 1);

  // persistencia y evaluación
  state.resetProgress();
  let p = state.getState().progress;
  assert.equal(state.computeReport(p).doneCount, 0);
  state.recordCheck('s5_c1', false); state.recordCheck('s5_c1', true); state.recordHint('s5_c1'); state.markDone('s5_c1');
  p = state.getState().progress; const rep = state.computeReport(p);
  assert.equal(rep.retries, 1); assert.equal(rep.hints, 1); assert.equal(rep.challengeFirstTry, 0); assert.equal(rep.challengeDone, 1);
  assert.equal(p.items.s5_c1.checks, 2);
  for (const id of state.GRADED) { state.recordCheck(id, true); state.markDone(id); }
  for (const id of state.STATION_ITEMS.flat()) state.markDone(id); // V2: incluye diagnóstico, explicación y verificación final
  p = state.getState().progress;
  assert.equal(p.unlocked, 5, 'todas las estaciones desbloqueadas progresivamente');
  const fin = state.computeReport(p);
  assert.equal(fin.doneCount, fin.total);
  assert.equal(fin.firstTry.done, fin.total); assert.ok(fin.complete, 'V2: informe completo cuando todo está cerrado');
  await new Promise((r) => setTimeout(r, 400));
  assert.ok(JSON.parse(store['sinuquest.v1']).items.s5_c1.done, 'guardado en localStorage');
  state.resetProgress();
  assert.equal(state.getState().progress.unlocked, 0);
  assert.deepEqual(state.getState().progress.exp, [...OFFICIAL_CM]);
  console.log('ok - evaluación, desbloqueo, guardado y reinicio');
  process.exit(0);
};
run().catch((e) => { console.error('FALLO', e); process.exit(1); });
