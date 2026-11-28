/**
 * V4 · Lógica pura de la «vagoneta trazadora de funciones» (sin React ni Three.js).
 *
 * Tres magnitudes DISTINTAS que la interfaz nunca mezcla:
 *   · distancia física  → metros recorridos por el riel (longitud de arco);
 *   · velocidad         → km/h del vehículo (cuánto rápido conduce el estudiante);
 *   · tiempo matemático → «día x» que representa la POSICIÓN HORIZONTAL del riel (1 día = 9 unidades de riel).
 * Conducir más rápido NO hace pasar los días más rápido: el día solo depende de dónde está la vagoneta.
 */
import { DAYS_SHORT } from './riverData';
import { RAIL, evalQ, fmt2, fmtDay, fmtRate2, interpAtCm, meanRateQ, monotonicIntervals, sampleFn, slopeAt, trendOfRate, type Pt, type Quad, type Trend } from './functions';

export type PlanKind = 'data' | 'model';
export interface TracerPlan {
  id: string;
  kind: PlanKind;
  title: string;
  domain: [number, number];
  /** puntos en días enteros (m) */
  nodes: Pt[];
  /** polilínea densa que se traza (datos: los nodos; modelo: evaluación directa de la función) */
  curve: Pt[];
  yLo: number;
  yHi: number;
  q?: Quad;
  formula?: string;
  note: string;
}

export const TIME_NOTE = 'Distancia física (m por el riel) ≠ velocidad (km/h) ≠ tiempo matemático (días). El día depende solo de la posición horizontal de la vagoneta: acelerar no hace pasar los días más rápido.';
export const PLAN_NOTE: Record<PlanKind, string> = {
  data: 'Riel de DATOS: une con segmentos rectos los registros simulados; entre registros no hay datos adicionales.',
  model: 'Riel de MODELO: curva de una función matemática; no son registros del río.',
};

const pad = (lo: number, hi: number) => {
  const span = Math.max(0.5, hi - lo);
  return [Math.floor((lo - span * 0.15) * 2) / 2, Math.ceil((hi + span * 0.15) * 2) / 2] as const;
};

/** Plan a partir de registros en centímetros (los originales no se tocan: solo se leen). */
export function dataPlan(cm: readonly number[], id: string, title: string): TracerPlan {
  const nodes = cm.map((v, i) => ({ x: i, y: v / 100 }));
  const [yLo, yHi] = pad(Math.min(...nodes.map((n) => n.y)), Math.max(...nodes.map((n) => n.y)));
  return { id, kind: 'data', title, domain: [0, cm.length - 1], nodes, curve: nodes.map((n) => ({ ...n })), yLo, yHi, note: PLAN_NOTE.data };
}
/** Plan de un modelo: la curva sale de evaluar la función directamente. */
export function modelPlan(q: Quad, id: string, title: string, formula?: string, domain: [number, number] = [0, 6]): TracerPlan {
  const nodes = Array.from({ length: domain[1] - domain[0] + 1 }, (_, i) => ({ x: domain[0] + i, y: evalQ(q, domain[0] + i) }));
  const curve = sampleFn(q, domain[0], domain[1], 12);
  const [yLo, yHi] = pad(Math.min(...curve.map((n) => n.y)), Math.max(...curve.map((n) => n.y)));
  return { id, kind: 'model', title, domain, nodes, curve, yLo, yHi, q, formula, note: PLAN_NOTE.model };
}

/** Altura (m) que traza la vagoneta en el día `day` (datos: segmentos; modelo: evaluación directa). */
export function hAt(plan: TracerPlan, day: number): number {
  const d = Math.max(plan.domain[0], Math.min(plan.domain[1], day));
  if (plan.q) return evalQ(plan.q, d);
  return interpAtCm(plan.nodes.map((n) => Math.round(n.y * 100)), d - plan.domain[0]);
}

export interface TracerPoint {
  day: number;
  h: number;
  /** índice del intervalo [k, k+1] que se está recorriendo */
  seg: number;
  /** tasa media del intervalo en curso (m/día) */
  segRate: number;
  trend: Trend;
  /** pendiente instantánea (solo modelos con curvatura; en datos coincide con la tasa del segmento) */
  inst: number | null;
  onRecord: boolean;
}
export function tracerAt(plan: TracerPlan, dayRaw: number): TracerPoint {
  const [d0, d1] = plan.domain;
  const day = Math.max(d0, Math.min(d1, dayRaw));
  const seg = Math.min(d1 - d0 - 1, Math.max(0, Math.floor(day - d0 + 1e-9)));
  const a = plan.nodes[seg];
  const b = plan.nodes[seg + 1];
  const segRate = (b.y - a.y) / (b.x - a.x);
  return {
    day, h: hAt(plan, day), seg, segRate, trend: trendOfRate(segRate, 1e-9),
    inst: plan.q ? slopeAt(plan.q, day) : null,
    onRecord: Math.abs(day - Math.round(day)) < 0.02,
  };
}

/** Tolerancia con la que se considera que la vagoneta «llegó» a un día entero. */
export const ARRIVE = 0.03;
export interface TableRow { x: number; label: string; y: number | null; delta: number | null; rate: number | null; trend: Trend | null; reached: boolean }
/** Tabla de valores que se completa a medida que la vagoneta avanza. */
export function progressiveTable(plan: TracerPlan, day: number): TableRow[] {
  return plan.nodes.map((n, i) => {
    const reached = day >= n.x - ARRIVE;
    const prev = plan.nodes[i - 1];
    const delta = reached && prev ? n.y - prev.y : null;
    return {
      x: n.x, label: DAYS_SHORT[n.x] ?? `d${n.x}`, y: reached ? n.y : null, delta,
      rate: delta !== null ? delta / (n.x - prev!.x) : null, trend: delta !== null ? trendOfRate(delta, 1e-9) : null, reached,
    };
  });
}
/** Puntos de la traza ya dibujada hasta `day` (sincronizada con la posición real de la vagoneta). */
export function trail(plan: TracerPlan, day: number): Pt[] {
  const out = plan.curve.filter((p) => p.x <= day + 1e-9);
  const last = out[out.length - 1];
  if (!last || day - last.x > 1e-9) out.push({ x: Math.min(day, plan.domain[1]), y: hAt(plan, day) });
  return out;
}

export interface IntervalInfo { from: number; to: number; rate: number; trend: Trend }
export function intervalsOf(plan: TracerPlan): IntervalInfo[] {
  return plan.nodes.slice(1).map((n, i) => {
    const a = plan.nodes[i];
    const rate = (n.y - a.y) / (n.x - a.x);
    return { from: a.x, to: n.x, rate, trend: trendOfRate(rate, 1e-9) };
  });
}
export const TREND_SYMBOL: Record<Trend, string> = { aumento: '▲', disminucion: '▼', constante: '＝' };
export const TREND_WORD: Record<Trend, string> = { aumento: 'crece', disminucion: 'decrece', constante: 'constante' };
export const TREND_COLOR: Record<Trend, string> = { aumento: '#7ee08a', disminucion: '#ff9a6a', constante: '#9fd6ff' };

/** Resumen textual de intervalos (datos: une tramos consecutivos con el mismo signo; modelo: parte en el vértice). */
export function trendSummary(plan: TracerPlan): { from: number; to: number; trend: Trend }[] {
  if (plan.q) return monotonicIntervals(plan.q, plan.domain[0], plan.domain[1]);
  const out: { from: number; to: number; trend: Trend }[] = [];
  for (const it of intervalsOf(plan)) {
    const l = out[out.length - 1];
    if (l && l.trend === it.trend) l.to = it.to;
    else out.push({ from: it.from, to: it.to, trend: it.trend });
  }
  return out;
}

export interface AB { ya: number; yb: number; delta: number; days: number; rate: number | null }
/** Comparación entre dos marcas A y B (días enteros o fraccionarios) sobre la traza del plan. */
export function abAnalysis(plan: TracerPlan, a: number, b: number): AB {
  const ya = hAt(plan, a);
  const yb = hAt(plan, b);
  const days = b - a;
  return { ya, yb, delta: yb - ya, days, rate: days === 0 ? null : (yb - ya) / days };
}

/* ------------------------------------------------------------------ puntos de control ------------------------------------------------------------------ */
export interface Checkpoint {
  id: string;
  /** día (entero) en el que se pide la predicción */
  day: number;
  /** la respuesta se contrasta cuando la vagoneta llega a este día */
  revealDay: number;
  kind: 'direction' | 'rate';
  question: string;
  options: string[];
  answer: number;
  explain: string;
}
const dayName = (x: number) => `día ${x} (${DAYS_SHORT[x] ?? x})`;

/** Firma corta de los datos del plan: una predicción solo vale para ese conjunto de valores. */
export function planSig(plan: TracerPlan): string {
  let h = 7;
  for (const n of plan.nodes) h = (h * 31 + Math.round(n.y * 100) + 1000) % 1000003;
  return h.toString(36);
}
export function buildCheckpoints(plan: TracerPlan): Checkpoint[] {
  const out: Checkpoint[] = [];
  const sig = planSig(plan);
  const last = plan.domain[1];
  const nodes = plan.nodes;
  for (const d of [1, 3]) {
    if (d + 1 > last) continue;
    const r = (nodes[d + 1].y - nodes[d].y) / (nodes[d + 1].x - nodes[d].x);
    const t = trendOfRate(r, 1e-9);
    out.push({
      id: `${plan.id}:${sig}:dir${d}`, day: d, revealDay: d + 1, kind: 'direction',
      question: `Estás en el ${dayName(d)}. Antes de avanzar: ¿qué hará la vagoneta entre el día ${d} y el día ${d + 1}?`,
      options: ['Subirá (la altura aumenta)', 'Bajará (la altura disminuye)', 'Seguirá a la misma altura'],
      answer: t === 'aumento' ? 0 : t === 'disminucion' ? 1 : 2,
      explain: `Entre los días ${d} y ${d + 1} la altura pasa de ${fmt2(nodes[d].y)} m a ${fmt2(nodes[d + 1].y)} m: tasa media ${fmtRate2(r)} (${TREND_WORD[t]}).`,
    });
  }
  for (const d of [2, 4]) {
    if (d > last) continue;
    const delta = nodes[d].y - nodes[0].y;
    const rate = delta / d;
    const lastSeg = (nodes[d].y - nodes[d - 1].y);
    const pool = [rate, delta, lastSeg, -rate, rate + 0.1].filter((v, i, arr) => arr.findIndex((w) => Math.abs(w - v) < 0.005) === i);
    const wrong = pool.filter((v) => Math.abs(v - rate) >= 0.005).slice(0, 2);
    while (wrong.length < 2) wrong.push((wrong[wrong.length - 1] ?? rate) + 0.2);
    const opts = [wrong[0], wrong[1]];
    const pos = d % 3;
    opts.splice(pos, 0, rate);
    out.push({
      id: `${plan.id}:${sig}:rate${d}`, day: d, revealDay: d, kind: 'rate',
      question: `Desafío en el ${dayName(d)}: ¿cuál es la tasa media de variación entre el día 0 y el día ${d}?`,
      options: opts.map((v) => fmtRate2(v)), answer: pos,
      explain: `Tasa media = variación ÷ tiempo = (${fmt2(nodes[d].y)} − ${fmt2(nodes[0].y)}) ÷ ${d} = ${fmtRate2(rate)}. La variación total (${fmt2(delta, { sign: true, unit: 'm' })}) no es la tasa: hay que dividir entre los días.`,
    });
  }
  return out.sort((a, b) => a.day - b.day);
}
/** Punto de control pendiente al llegar a `day` (entero) si aún no tiene predicción registrada. */
export function pendingCheckpoint(cps: readonly Checkpoint[], day: number, answered: (id: string) => boolean): Checkpoint | null {
  return cps.find((c) => Math.abs(day - c.day) <= ARRIVE && !answered(c.id)) ?? null;
}
export const gradeCheckpoint = (cp: Checkpoint, choice: number) => ({ correct: choice === cp.answer, text: cp.explain });

/* ------------------------------------------------------------------ posición ↔ día ------------------------------------------------------------------ */
/** Día matemático a partir de la coordenada horizontal local del riel (el escalado de la maqueta se compensa antes). */
export const dayFromLocalX = (xLocal: number) => xLocal / RAIL.spacing;
export const dayFromWorldX = (x: number, x0: number, scale = 1) => (x - x0) / (RAIL.spacing * scale);
void fmtDay; void meanRateQ;
