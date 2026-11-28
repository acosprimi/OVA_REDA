/**
 * V4 · Trazador matemático de la vagoneta.
 *
 * La vagoneta actúa como un lápiz: mientras recorre los rieles reales (el tramo de datos del
 * circuito oficial o el circuito experimental del laboratorio) su posición se traduce a
 * TIEMPO MATEMÁTICO (días 0..6) y ALTURA (metros), y se traza progresivamente la gráfica.
 *
 * Tres magnitudes diferenciadas:
 *  - distancia física recorrida por el vehículo (m del riel),
 *  - velocidad del vehículo (km/h),
 *  - tiempo matemático representado (días) y altura (m): lo que dibuja la gráfica.
 *
 * El núcleo (tracerStep) es una función pura exportada para pruebas; el almacén y las acciones
 * viven aquí sin depender de three.js (la visualización 3D está en world/tracerVisual.ts).
 */
import { useSyncExternalStore } from 'react';
import { type IntervalKind, kindOfRate } from '../data/functions';

export interface TracerCheckpoint {
  predictAt: number; // día a partir del cual se abre la predicción
  target: number; // día cuya altura hay que predecir
  prediction: number | null; // m registrados por el estudiante
  status: 'espera' | 'abierto' | 'resuelta';
  ok: boolean | null;
}

export interface TracerSeg {
  kind: IntervalKind | null;
  rate: number | null; // m/día entre los nodos del intervalo
  done: boolean; // la vagoneta completó el intervalo
}

export interface TracerSample {
  day: number;
  h: number;
}

export interface TracerMark {
  day: number;
  h: number;
}

export interface TracerState {
  active: boolean;
  source: 'oficial' | 'experimental' | null;
  /** valores exactos de los nodos en metros (7 días); la tabla se llena con ellos, no con lecturas ruidosas */
  nodes: number[];
  samples: TracerSample[];
  day: number | null;
  h: number | null;
  vKmh: number; // velocidad física del vehículo
  distM: number; // distancia física recorrida sobre el riel (m)
  table: (number | null)[]; // altura (m) registrada al pasar cada día
  segs: TracerSeg[];
  a: TracerMark | null;
  b: TracerMark | null;
  rateAB: number | null;
  checkpoints: TracerCheckpoint[];
  done: boolean; // recorrido completo (día 6 alcanzado)
  panelOpen: boolean;
  everActive: boolean;
}

export const TRACER_TOL = 0.051; // tolerancia (m) para las predicciones de altura

export const freshTracer = (): TracerState => ({
  active: false,
  source: null,
  nodes: [],
  samples: [],
  day: null,
  h: null,
  vKmh: 0,
  distM: 0,
  table: Array(7).fill(null),
  segs: Array.from({ length: 6 }, () => ({ kind: null, rate: null, done: false })),
  a: null,
  b: null,
  rateAB: null,
  checkpoints: [],
  done: false,
  panelOpen: false,
  everActive: false,
});

export const defaultCheckpoints = (): TracerCheckpoint[] => [
  { predictAt: 1, target: 2, prediction: null, status: 'espera', ok: null },
  { predictAt: 3, target: 5, prediction: null, status: 'espera', ok: null },
];

/**
 * Paso puro del trazador: recibe el estado y la posición actual (día matemático, altura en m,
 * velocidad física km/h, dt físico en s, avance físico en m) y devuelve el estado nuevo.
 */
export function tracerStep(st: TracerState, day: number, h: number, vKmh: number, dt: number, dDist: number): TracerState {
  const d0 = Math.max(0, Math.min(6, day));
  const samples = st.samples;
  const last = samples[samples.length - 1];
  let nextSamples = samples;
  if (!last || d0 - last.day >= 0.015 || Math.abs(h - last.h) >= 0.005) {
    nextSamples = samples.length >= 800 ? [...samples.slice(samples.length - 700), { day: d0, h }] : [...samples, { day: d0, h }];
  }
  // tabla: al alcanzar cada día entero se registra su valor EXACTO del nodo
  let table = st.table;
  for (let d = 0; d < 7; d++) {
    if (table[d] === null && d0 >= d - 1e-6) {
      if (table === st.table) table = [...st.table];
      table[d] = st.nodes[d] ?? h;
    }
  }
  // intervalos: clasificación y tasa por nodo (no por inclinación física de la vagoneta)
  let segs = st.segs;
  for (let i = 0; i < 6; i++) {
    const complete = d0 >= i + 1 - 1e-6;
    const s = segs[i];
    if (complete && !s.done && table[i] !== null && table[i + 1] !== null) {
      if (segs === st.segs) segs = [...st.segs];
      const rate = table[i + 1]! - table[i]!; // m por 1 día
      segs[i] = { kind: kindOfRate(rate, 1e-9), rate, done: true };
    }
  }
  // puntos de control con predicciones
  let cps = st.checkpoints;
  for (let k = 0; k < cps.length; k++) {
    const cp = cps[k];
    if (cp.status === 'espera' && d0 >= cp.predictAt - 1e-6) {
      if (cps === st.checkpoints) cps = [...st.checkpoints];
      cps[k] = { ...cp, status: 'abierto' };
    } else if (cp.status === 'abierto' && d0 >= cp.target - 1e-6) {
      if (cps === st.checkpoints) cps = [...st.checkpoints];
      const actual = st.nodes[cp.target];
      cps[k] = { ...cp, status: 'resuelta', ok: cp.prediction === null ? null : Math.abs(cp.prediction - actual) <= TRACER_TOL };
    }
  }
  return {
    ...st,
    samples: nextSamples,
    day: d0,
    h,
    vKmh,
    distM: st.distM + Math.abs(dDist),
    table,
    segs,
    checkpoints: cps,
    done: st.done || d0 >= 6 - 1e-6,
  };
}

/** Resuelve una predicción registrada (independiente del recorrido: se puede predecir antes de llegar). */
export function tracerPredict(st: TracerState, idx: number, value: number): TracerState {
  const cps = [...st.checkpoints];
  const cp = cps[idx];
  if (!cp || cp.status !== 'abierto') return st;
  cps[idx] = { ...cp, prediction: value };
  return { ...st, checkpoints: cps };
}

/** Marca A/B en el día entero más cercano a la posición actual; la tasa usa los valores exactos de los nodos. */
export function tracerMark(st: TracerState, which: 'a' | 'b'): TracerState {
  if (st.day === null) return st;
  const d = Math.max(0, Math.min(6, Math.round(st.day)));
  const h = st.nodes[d];
  if (h === undefined) return st;
  const mk = { day: d, h };
  const a = which === 'a' ? mk : st.a;
  const b = which === 'b' ? mk : st.b;
  const rateAB = a && b && a.day !== b.day ? (b.h - a.h) / (b.day - a.day) : null;
  return { ...st, a, b, rateAB };
}

/* ------------------------------ Almacén (sin three.js) ------------------------------ */

let state: TracerState = freshTracer();
const ls = new Set<() => void>();
let lastNotify = 0;

const notify = (force = false) => {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (!force && now - lastNotify < 80) return;
  lastNotify = now;
  ls.forEach((l) => l());
};

export const getTracer = () => state;

function set(patch: Partial<TracerState>, force = true) {
  state = { ...state, ...patch };
  notify(force);
}

/** Inicia un trazado nuevo al entrar en un circuito (oficial o experimental). */
export function beginTracer(source: 'oficial' | 'experimental', nodesMeters: readonly number[]) {
  const keepOpen = state.panelOpen;
  state = { ...freshTracer(), active: true, source, nodes: [...nodesMeters], panelOpen: keepOpen, everActive: true };
  notify();
}

export function endTracer() {
  if (!state.active) return;
  set({ active: false, vKmh: 0 });
}

export function pushTracer(day: number, h: number, vKmh: number, dt: number, dDist: number) {
  state = tracerStep(state, day, h, vKmh, dt, dDist);
  notify(false);
}

export const markTracer = (which: 'a' | 'b') => set(tracerMark(state, which));
export const clearTracerMarks = () => set({ a: null, b: null, rateAB: null });
export const predictTracer = (idx: number, value: number) => set(tracerPredict(state, idx, value));
export const setTracerPanel = (open: boolean) => set({ panelOpen: open });
/** Borra el trazo y las lecturas sin mover la vagoneta (p. ej. para repetir el recorrido). */
export function resetTracerTrace() {
  const { source, nodes, panelOpen, everActive } = state;
  state = { ...freshTracer(), active: state.active, source, nodes, panelOpen, everActive };
  notify();
}
/** Libera la pista de muestras cuando el trazador ya no está activo (memoria). */
export function unloadTracerSamples() {
  if (!state.active && state.samples.length) set({ samples: [] });
}

export function useTracer(): TracerState {
  return useSyncExternalStore((l) => (ls.add(l), () => ls.delete(l)), () => state);
}
