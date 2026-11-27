/**
 * Autoverificación matemática de Sinú Quest (se ejecuta en pruebas y desde el menú «Docentes»).
 * Recalcula cada propiedad por un camino independiente y comprueba coherencia entre datos, preguntas y geometría.
 */
import {
  DAYS, EXPERIMENTS, OFFICIAL_CM, OFFICIAL_STATS, claimRefutation, computeStats, constantIntervals, fmtM, meanRate, parseMetersToCm, variations, weekSummary,
} from './riverData';
import { POST_CM, TASK_KINDS, buildTask, checkAnswer, type Phase } from './assessment';
import { CIRCUIT, circuitY, dataRailNodes } from '../world/layout';

export interface CheckResult {
  name: string;
  ok: boolean;
  detail?: string;
}

/** Geometría de un riel (polilínea): x constante entre vértices de datos, y proporcional a los cm y sin extremos nuevos. */
export function checkRailGeometry(pts: { x: number; y: number }[], levels: readonly number[], tol = 1e-6): CheckResult[] {
  const nodes = dataRailNodes(levels);
  const res: CheckResult[] = [];
  const dxs = nodes.slice(1).map((n, i) => n.x - nodes[i].x);
  res.push({ name: 'rieles: separación horizontal constante', ok: dxs.every((d) => Math.abs(d - CIRCUIT.spacing) < tol), detail: dxs.join(',') });
  // escala vertical uniforme: dy/dcm constante
  const scales = nodes.slice(1).flatMap((n, i) => (levels[i + 1] !== levels[i] ? [(n.y - nodes[i].y) / (levels[i + 1] - levels[i])] : []));
  res.push({ name: 'rieles: escala vertical uniforme', ok: scales.every((s) => Math.abs(s - CIRCUIT.yScale / 100) < tol), detail: scales.join(',') });
  if (pts.length) {
    const inRange = pts.every((p) => {
      if (p.x < nodes[0].x - tol || p.x > nodes[nodes.length - 1].x + tol) return true;
      const k = Math.min(nodes.length - 2, Math.max(0, Math.floor((p.x - nodes[0].x) / CIRCUIT.spacing)));
      const a = nodes[k].y;
      const b = nodes[k + 1].y;
      const t = (p.x - nodes[k].x) / CIRCUIT.spacing;
      return Math.abs(p.y - (a + (b - a) * t)) < 1e-3;
    });
    res.push({ name: 'rieles: sin interpolación que invente extremos (tramos rectos)', ok: inRange });
    const ys = pts.filter((p) => p.x >= nodes[0].x - tol && p.x <= nodes[nodes.length - 1].x + tol).map((p) => p.y);
    const lo = Math.min(...nodes.map((n) => n.y));
    const hi = Math.max(...nodes.map((n) => n.y));
    res.push({ name: 'rieles: máximo y mínimo del riel = máximo y mínimo de los datos', ok: Math.abs(Math.max(...ys) - hi) < 1e-3 && Math.abs(Math.min(...ys) - lo) < 1e-3 });
  }
  return res;
}

export function runMathSelfCheck(railPts: { x: number; y: number }[] = []): CheckResult[] {
  const r: CheckResult[] = [];
  const L = [...OFFICIAL_CM];
  const add = (name: string, ok: boolean, detail?: string) => r.push({ name, ok, detail });

  // datos originales
  add('datos originales (cm enteros)', L.join() === '240,280,330,300,360,320,270' && L.every(Number.isInteger));
  add('formato: 240 → «2,4 m»', fmtM(240) === '2,4 m' && fmtM(-50, { sign: true }) === '\u22120,5 m' && fmtM(5) === '0,05 m');
  add('formato: lectura de decimales con coma y punto', parseMetersToCm('2,4') === 240 && parseMetersToCm('+0.35') === 35 && Number.isNaN(parseMetersToCm('abc')));

  // extremos y empates, recalculados independientemente
  const st = computeStats(L);
  const sorted = [...L].sort((a, b) => a - b);
  add('máximo y mínimo', st.max === sorted[6] && st.min === sorted[0] && st.maxIdx.join() === '4' && st.minIdx.join() === '0');
  const tie = computeStats([100, 300, 300, 200, 100, 150, 150]);
  add('empates detectados', tie.maxIdx.join() === '1,2' && tie.minIdx.join() === '0,4');
  add('rango = máximo − mínimo', st.range === 120 && st.range === sorted[6] - sorted[0]);

  // variaciones
  const v = variations(L);
  add('variaciones consecutivas', v.join() === '40,50,-30,60,-40,-50');
  add('variación neta = suma de variaciones = domingo − lunes', st.net === v.reduce((a, b) => a + b, 0) && st.net === L[6] - L[0] && st.net === 30);
  add('aumentos/disminuciones contados', st.inc === 3 && st.dec === 3 && st.zero === 0);
  add('mayor incremento y mayor disminución', st.maxIncIdx === 3 && st.maxIncVal === 60 && st.maxDecIdx === 5 && st.maxDecVal === -50);

  // tasas
  add('tasa media: Lun→Mié = 0,45 m/día (45 cm/día)', meanRate(L, 0, 2) === 45);
  add('tasa media ≠ variación total en intervalos largos', meanRate(L, 0, 6) === 5 && L[6] - L[0] === 30);
  add('tasa en 1 día = variación', L.slice(1).every((_, i) => meanRate(L, i, i + 1) === v[i]));

  // intervalos constantes
  add('intervalos constantes (oficiales: ninguno)', constantIntervals(L).length === 0);
  add('intervalos constantes (sintético)', constantIntervals([100, 100, 120, 120, 120, 90, 90]).join() === '0,2,3,5');

  // separación de datos oficiales y experimentales
  const exp = [...L];
  exp[2] = 450;
  add('datos oficiales independientes de los experimentales', OFFICIAL_CM[2] === 330 && OFFICIAL_STATS.max === 360);
  add('experimentos: los datos oficiales no cumplen todos', EXPERIMENTS.some((e) => !e.check(L)));
  add('experimentos: cada uno es alcanzable (solución construida)', EXPERIMENTS.every((e) => e.check(solveExperiment(e.id))));

  // coherencia preguntas/respuestas (diagnóstico y verificación final)
  for (const ph of ['pre', 'post'] as Phase[]) {
    const tasks = TASK_KINDS.map((k) => buildTask(k, ph));
    const [cmp, loc, itv, rat, con] = tasks;
    const s = computeStats(tasks[0].levels);
    add(`tareas ${ph}: comparación derivada de los datos`, cmp.answerCm === s.max - s.min && cmp.answerCm > 0);
    add(`tareas ${ph}: ubicación coherente con el registro`, loc.answerCm === loc.levels[loc.day!] && checkAnswer(loc, { value: loc.answerCm }) && !checkAnswer(loc, { value: loc.answerCm + 10 }));
    add(`tareas ${ph}: la mayor disminución es única`, itv.answerCm === s.maxDecIdx && variations(itv.levels).filter((x) => x === s.maxDecVal).length === 1);
    add(`tareas ${ph}: tasa media derivada (variación ÷ días)`, rat.answerCm === (rat.levels[rat.b!] - rat.levels[rat.a!]) / (rat.b! - rat.a!) && checkAnswer(rat, { value: rat.answerCm }) && !checkAnswer(rat, { value: rat.answerCm + 5 }) && !checkAnswer(rat, { value: rat.levels[rat.b!] - rat.levels[rat.a!] }));
    add(`tareas ${ph}: la evidencia exige el día pertinente (no vale marcar todos)`, !checkAnswer(con, { statement: con.answerCm, evidence: [0, 1, 2, 3, 4, 5, 6] }) && !checkAnswer(con, { statement: con.answerCm, evidence: [] }) && !checkAnswer(con, { statement: con.answerCm, evidence: [(s.maxIdx[0] + 1) % 7] }) && !checkAnswer(con, { statement: con.answerCm, evidence: [s.maxIdx[0], (s.maxIdx[0] + 1) % 7] }));
    const trues = con.statements!.filter((x) => x.true).length;
    add(`tareas ${ph}: exactamente una conclusión verdadera`, trues === 1 && con.statements![con.answerCm].true);
    add(`tareas ${ph}: respuestas correctas aceptadas e incorrectas rechazadas`,
      checkAnswer(cmp, { value: cmp.answerCm }) && !checkAnswer(cmp, { value: cmp.answerCm - 10 }) && checkAnswer(itv, { interval: itv.answerCm }) &&
      !checkAnswer(itv, { interval: (itv.answerCm + 1) % 6 }) && checkAnswer(con, { statement: con.answerCm, evidence: [s.maxIdx[0]] }) && !checkAnswer(con, { statement: (con.answerCm + 1) % 3, evidence: [s.maxIdx[0]] }));
  }
  const pre = TASK_KINDS.map((k) => buildTask(k, 'pre'));
  const post = TASK_KINDS.map((k) => buildTask(k, 'post'));
  add('equivalencia pre/post: misma estructura y distintos valores', pre.every((t, i) => t.kind === post[i].kind) && POST_CM.join() !== L.join() &&
    computeStats(POST_CM).maxIdx.length === 1 && computeStats(POST_CM).minIdx.length === 1);

  // textos derivados
  add('resumen derivado contiene máximo, mínimo y neto', /máximo 3,6 m/.test(weekSummary()) && /mínimo 2,4 m/.test(weekSummary()) && /\+0,3 m/.test(weekSummary()));
  add('refutación derivada de los datos', /neto de 0,3 m/.test(claimRefutation()) && /3 intervalos de disminución/.test(claimRefutation()));
  add('nombres de días', DAYS.length === 7 && DAYS[0] === 'Lunes' && DAYS[6] === 'Domingo');

  // geometría de los rieles
  add('layout: yScale 6 u/m y separación 9 u', CIRCUIT.yScale === 6 && CIRCUIT.spacing === 9);
  add('layout: circuitY(2,4 m)=base; +1 m = +yScale', circuitY(240) === CIRCUIT.yBase && Math.abs(circuitY(340) - circuitY(240) - CIRCUIT.yScale) < 1e-9);
  r.push(...checkRailGeometry(railPts, L));
  return r;
}

/** Construye una serie que cumple cada experimento (demuestra que son alcanzables). */
export function solveExperiment(id: string): number[] {
  switch (id) {
    case 's4_e1': return [200, 240, 280, 320, 360, 400, 440];
    case 's4_e2': return [240, 280, 400, 300, 360, 320, 270];
    case 's4_e3': return [240, 400, 330, 400, 360, 320, 270];
    case 's4_e4': return [240, 280, 280, 300, 360, 320, 270];
    case 's4_e5': return [300, 400, 250, 380, 200, 350, 300];
    default: return [...OFFICIAL_CM];
  }
}
