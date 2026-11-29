import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ARG, GRAFICA_ERR, LECTURA, PRACTICE_SERIES, RANGO, TASA, TOPICS, checkArg, checkClasses, checkCompletar, checkLectura, checkModelo, checkOrden, checkPlano, checkRango, checkTasa,
  describeQuad, expectedClasses, ORDEN_SHUFFLE, PLANO, snapPoint, wrongGraph, relacionar,
} from '../src/data/contents';
import { OFFICIAL_CM, variations } from '../src/data/riverData';
import { JSDOM } from 'jsdom';

// entorno de navegador mínimo ANTES de cargar el estado (usa window y localStorage)
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, location: dom.window.location });
const { mergeProgress, freshProgress, getState, patchProgress, recordContent, devSimulate, devResetItems, discover, SCHEMA } = await import('../src/core/state');
const { voice } = await import('../src/audio/voice');
const { audio, SFX_NAMES } = await import('../src/audio/audio');

const ok = (m: string) => console.log('ok - ' + m);

/* ---------- contenidos: respuestas derivadas de los datos ---------- */
{
  assert.equal(TOPICS.length, 8);
  for (const t of TOPICS) { assert.ok(t.objective.length > 15); assert.ok(t.explain.length >= 1); }
  assert.equal(TOPICS.filter((t) => t.level === 'profundización').length, 1);
  assert.ok(checkLectura(LECTURA.answer)); assert.equal(OFFICIAL_CM[LECTURA.answer], Math.max(...OFFICIAL_CM)); assert.ok(!checkLectura(0));
  assert.deepEqual(snapPoint(3.2, 304), { day: 3, cm: 300 }); assert.deepEqual(snapPoint(9, 9999), { day: 6, cm: 10000 });
  assert.ok(checkPlano({ day: PLANO.day, cm: PLANO.cm })); assert.ok(!checkPlano({ day: 2, cm: PLANO.cm }));
  const wg = wrongGraph(); assert.deepEqual(wg.map((v, i) => (v !== OFFICIAL_CM[i] ? i : -1)).filter((i) => i >= 0), [GRAFICA_ERR.idx]);
  const exp = expectedClasses(); assert.ok(exp.includes('aumento') && exp.includes('disminucion') && exp.includes('sin-variacion'), 'la serie de práctica incluye las tres clases');
  assert.ok(checkClasses(exp)); assert.ok(!checkClasses(exp.map((_, i) => (i === 0 ? 'disminucion' : exp[i]))));
  assert.equal(variations(PRACTICE_SERIES).length, 6);
  assert.equal(RANGO.cm, 120); assert.ok(checkRango('1,2') && checkRango('1.2') && !checkRango('1,3') && !checkRango(''));
  assert.ok(Math.abs(TASA.mPerDay - 0.15) < 1e-9); assert.ok(checkTasa('0,15') && checkTasa('0.15') && !checkTasa('0,3') && !checkTasa(''));
  assert.equal(checkArg([0, 2]), 'ok'); assert.equal(checkArg([0, 1, 2]), 'ok'); assert.equal(checkArg([0]), 'falta'); assert.equal(checkArg([0, 2, 5]), 'sobra'); assert.deepEqual(ARG.needs, [0, 2]);
  assert.ok(checkModelo('3,5') && !checkModelo('3,2'));
  assert.ok(checkOrden([0, 1, 2, 3, 4, 5, 6]) && !checkOrden(ORDEN_SHUFFLE)); assert.deepEqual([...ORDEN_SHUFFLE].sort(), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(relacionar().length, 4); assert.ok(checkCompletar('Viernes', '3,6') && !checkCompletar('Lunes', '3,6'));
  ok('contenidos: objetivos, prácticas y respuestas derivadas de OFFICIAL_CM');
  // descripción dinámica: cambia con los parámetros (no es texto fijo)
  const q = describeQuad({ a: -0.1, b: 0.6, c: 2 }).join(' ');
  assert.ok(q.includes('abajo') && q.includes('x = 3') && q.includes('2,9'));
  const up = describeQuad({ a: 0, b: 0.3, c: 2 }).join(' '); assert.ok(up.includes('aumenta') && up.includes('0,3'));
  const down = describeQuad({ a: 0, b: -0.3, c: 2 }).join(' '); assert.ok(down.includes('disminuye'));
  assert.ok(describeQuad({ a: 0, b: 0, c: 2.5 }).join(' ').includes('constante'));
  assert.ok(describeQuad({ a: 0.2, b: 0, c: 1 }).join(' ').includes('arriba'));
  ok('modelación: la retroalimentación se recalcula con los parámetros reales');
}

/* ---------- estado: migración, registro de contenidos y aislamiento del modo desarrollador ---------- */
{
  const v4 = { ...freshProgress(), schema: 4 } as Partial<ReturnType<typeof freshProgress>>;
  delete (v4 as Record<string, unknown>).contents; delete (v4 as Record<string, unknown>).discoveries;
  const m = mergeProgress(v4);
  assert.equal(m.schema, SCHEMA); assert.deepEqual(m.contents, {}); assert.deepEqual(m.discoveries, []);
  ok('estado: una partida V4 se migra a V5 sin perder datos');
  recordContent('lectura');
  assert.equal(getState().progress.contents.lectura.beforeDiag, true);
  assert.equal(getState().progress.studiedBeforeDiag, true, 'consultar antes del diagnóstico queda registrado');
  patchProgress((p) => ({ items: { ...p.items, s1_diag: { checks: 1, wrong: 0, hints: 0, done: true } } }));
  recordContent('plano', { demo: true });
  assert.equal(getState().progress.contents.plano.beforeDiag, false);
  recordContent('lectura', { practice: true });
  assert.equal(getState().progress.contents.lectura.beforeDiag, true, 'beforeDiag no se sobrescribe al repasar');
  assert.equal(getState().progress.contents.lectura.practice, true);
  assert.ok(discover('registros')); assert.ok(!discover('registros'));
  ok('estado: registro de contenidos antes/después del diagnóstico y bitácora idempotente');
  const before = JSON.stringify(getState().progress.items);
  devSimulate(5); devResetItems(['s1_diag']);
  assert.equal(JSON.stringify(getState().progress.items), before, 'fuera de ?debug=1 las herramientas de desarrollo no hacen nada');
  const src = fs.readFileSync('src/core/state.ts', 'utf8');
  assert.match(src, /DEBUG \? 'sinuquest\.debug\.v1' : 'sinuquest\.v1'/);
  assert.match(src, /export function devSimulate\(k: number\) \{\n  if \(!DEBUG\) return;/);
  ok('modo desarrollador: almacenamiento independiente y herramientas inertes en partidas normales');
}

/* ---------- narración, audio ---------- */
{
  voice._reset(); voice.configure({ minimal: true, enabled: false });
  void voice.say('Texto de panel', { priority: 1, topic: 'panel' });
  assert.equal(voice.busy, false, 'en modo mínimo no se narran mensajes de prioridad baja');
  void voice.say('Instrucción esencial', { priority: 3, force: true });
  assert.equal(voice.busy, true);
  voice._reset(); voice.configure({ minimal: false });
  void voice.say('Texto de panel', { priority: 1, key: 'n1' });
  assert.equal(voice.busy, true);
  voice._reset();
  ok('narración: modo mínimo filtra mensajes secundarios y conserva las instrucciones esenciales');
  audio.sfx('ok'); audio.step('wood'); audio.setRiver(0, 0, 0, 1); audio.setListener(0, 0, 0, 0);
  assert.equal(new Set(SFX_NAMES).size, SFX_NAMES.length); assert.ok(SFX_NAMES.includes('thud') && SFX_NAMES.includes('valve'));
  const asrc = fs.readFileSync('src/audio/audio.ts', 'utf8');
  assert.ok(!/type = 'square'|'square'/.test(asrc.replace(/\/\*[\s\S]*?\*\//g, '')), 'sin ondas cuadradas estridentes');
  ok('audio: API segura sin contexto, nombres únicos y sin ondas cuadradas');
}


dom.window.close();
