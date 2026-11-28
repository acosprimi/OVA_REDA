/**
 * V4 · Módulo matemático independiente (sin React ni Three.js).
 * Funciones constantes, lineales y cuadráticas h(x) = a·x² + b·x + c, con x en DÍAS y h en METROS.
 *
 *  - Los registros originales siguen siendo centímetros enteros (riverData.ts). Aquí se convierten a metros
 *    solo para calcular (cm / 100) y NUNCA se modifican.
 *  - Los cálculos conservan toda la precisión de coma flotante; el redondeo ocurre solo al presentar (fmt2, fmtRate2…).
 *  - Las curvas se generan por evaluación directa de la función (sin interpolaciones que alteren sus propiedades).
 */
import { OFFICIAL_CM } from './riverData';

const MINUS = '\u2212';
export const EPS = 1e-9;

/** h(x) = a·x² + b·x + c */
export interface Quad { a: number; b: number; c: number }
export type FnKind = 'constante' | 'lineal' | 'cuadratica';
export type Trend = 'aumento' | 'disminucion' | 'constante';

/** Dominio del ejercicio: días 0 a 6 (siete registros, seis intervalos). */
export const FN_DOMAIN: { readonly x0: number; readonly x1: number } = { x0: 0, x1: 6 };
/** Escala del riel matemático (coincide con CIRCUIT de world/layout.ts; una prueba lo verifica). */
export const RAIL = { spacing: 9, yScale: 6, hRef: 2.4 } as const;

export const EX_CONSTANT: Quad = { a: 0, b: 0, c: 2.5 };
export const EX_LINEAR: Quad = { a: 0, b: 0.3, c: 2 };
export const EX_QUAD: Quad = { a: -0.1, b: 0.6, c: 2 };
export const EX_LINEAR_VALUES = [2.0, 2.3, 2.6, 2.9, 3.2, 3.5, 3.8] as const;
export const EX_QUAD_VALUES = [2.0, 2.5, 2.8, 2.9, 2.8, 2.5, 2.0] as const;

/** Rangos seguros de los reguladores: la curva completa debe caber en la maqueta (alturas entre H_MIN y H_MAX metros). */
export const SAFE = { a: [-0.3, 0.3], b: [-1.5, 1.5], c: [1, 5], hMin: 0.5, hMax: 5.5 } as const;

/** Normaliza un parámetro a centésimas (evita acumular error de coma flotante al mover reguladores). */
export const r2 = (v: number) => Math.round(v * 100 + 1e-9 * Math.sign(v)) / 100;

/* ------------------------------------------------------------------ evaluación ------------------------------------------------------------------ */
/** Elimina el ruido de coma flotante (1e-12) sin alterar valores representables: −0,6 ÷ (2·−0,1) = 3 y no 2,9999999999999996. */
const tidy = (v: number) => Math.round(v * 1e12) / 1e12;
export const evalQ = (q: Quad, x: number) => (q.a * x + q.b) * x + q.c;
export const kindOf = (q: Quad): FnKind => (Math.abs(q.a) > EPS ? 'cuadratica' : Math.abs(q.b) > EPS ? 'lineal' : 'constante');
export const concavity = (q: Quad): 'arriba' | 'abajo' | 'ninguna' => (q.a > EPS ? 'arriba' : q.a < -EPS ? 'abajo' : 'ninguna');
export const trendOfRate = (r: number, eps = 1e-9): Trend => (r > eps ? 'aumento' : r < -eps ? 'disminucion' : 'constante');

/** Tasa media de variación en [x1, x2] (m/día): (h(x2) − h(x1)) / (x2 − x1). */
export function meanRateQ(q: Quad, x1: number, x2: number): number {
  if (x1 === x2) throw new RangeError('La tasa media necesita dos instantes distintos');
  return (evalQ(q, x2) - evalQ(q, x1)) / (x2 - x1);
}
/** Pendiente INSTANTÁNEA (derivada) en x: h′(x) = 2a·x + b. No es la tasa media de ningún intervalo. */
export const slopeAt = (q: Quad, x: number) => 2 * q.a * x + q.b;
/** Identidad exacta: la tasa media en [x1,x2] de una cuadrática es a·(x1+x2) + b (= pendiente instantánea en el punto medio). */
export const meanRateExactQ = (q: Quad, x1: number, x2: number) => q.a * (x1 + x2) + q.b;

export function vertex(q: Quad): { x: number; y: number } | null {
  if (Math.abs(q.a) <= EPS) return null;
  const x = tidy(-q.b / (2 * q.a));
  return { x, y: evalQ(q, x) };
}
/** Eje de simetría x = −b/(2a); null si no es cuadrática. */
export const axisOfSymmetry = (q: Quad): number | null => (Math.abs(q.a) <= EPS ? null : tidy(-q.b / (2 * q.a)));
/** Imagen especular de x respecto del eje de simetría (h(x) = h(2·xv − x)). */
export function mirrorX(q: Quad, x: number): number | null {
  const ax = axisOfSymmetry(q);
  return ax === null ? null : 2 * ax - x;
}

export interface Extremum { x: number; y: number }
/** Máximo y mínimo ABSOLUTOS dentro del dominio cerrado [x0, x1] (candidatos: extremos del dominio y vértice interior). */
export function extremaInDomain(q: Quad, x0 = FN_DOMAIN.x0, x1 = FN_DOMAIN.x1): { max: Extremum; min: Extremum } {
  const xs = [x0, x1];
  const v = vertex(q);
  if (v && v.x > x0 + EPS && v.x < x1 - EPS) xs.push(v.x);
  const pts = xs.map((x) => ({ x, y: evalQ(q, x) }));
  return {
    max: pts.reduce((m, p) => (p.y > m.y + EPS ? p : m)),
    min: pts.reduce((m, p) => (p.y < m.y - EPS ? p : m)),
  };
}

export interface TrendInterval { from: number; to: number; trend: Trend }
/** Intervalos de crecimiento / decrecimiento / constancia dentro del dominio (se parte en el vértice si queda adentro). */
export function monotonicIntervals(q: Quad, x0 = FN_DOMAIN.x0, x1 = FN_DOMAIN.x1): TrendInterval[] {
  const cuts = [x0];
  const v = vertex(q);
  if (v && v.x > x0 + EPS && v.x < x1 - EPS) cuts.push(v.x);
  cuts.push(x1);
  const out: TrendInterval[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const mid = (cuts[i] + cuts[i + 1]) / 2;
    out.push({ from: cuts[i], to: cuts[i + 1], trend: trendOfRate(slopeAt(q, mid)) });
  }
  return out;
}

/** ¿La curva cabe en la maqueta? (altura entre hMin y hMax en todo el dominio; basta revisar extremos y vértice). */
export function withinBand(q: Quad, x0 = FN_DOMAIN.x0, x1 = FN_DOMAIN.x1): boolean {
  const e = extremaInDomain(q, x0, x1);
  return e.min.y >= SAFE.hMin - EPS && e.max.y <= SAFE.hMax + EPS;
}
export function clampParam(key: 'a' | 'b' | 'c', v: number): number {
  const [lo, hi] = SAFE[key];
  return r2(Math.min(hi, Math.max(lo, v)));
}
/**
 * Aplica un cambio de parámetro dentro de su rango seguro (a ∈ [−0,30; 0,30], b ∈ [−1,5; 1,5], c ∈ [1; 5]).
 * Los tres reguladores son INDEPENDIENTES: cualquier combinación es válida porque la maqueta 3D se reescala de forma uniforme
 * (misma proporción 9 u/día : 6 u/m en ambos ejes) para que quepa todo el riel; la curva nunca se recorta ni se deforma.
 */
export function tryParam(q: Quad, key: 'a' | 'b' | 'c', v: number): { q: Quad; ok: boolean; reason?: 'rango' } {
  const [lo, hi] = SAFE[key];
  const val = r2(v);
  if (val < lo - EPS || val > hi + EPS) return { q, ok: false, reason: 'rango' };
  return { q: { ...q, [key]: val }, ok: true };
}
/** Escala uniforme de la maqueta para que un riel con alturas en [hLo, hHi] quepa en `room` unidades de alto (máx. `base`). */
export function fitScale(hLo: number, hHi: number, base = 0.4, room = 11): number {
  const spread = Math.max(1e-9, (hHi - hLo) * RAIL.yScale);
  return Math.min(base, room / spread);
}

/* ------------------------------------------------------------------ muestreo ------------------------------------------------------------------ */
export interface Pt { x: number; y: number }
/** Muestreo por evaluación directa: `perDay` subdivisiones por día; añade el vértice exacto si cae dentro del dominio. */
export function sampleFn(q: Quad, x0 = FN_DOMAIN.x0, x1 = FN_DOMAIN.x1, perDay = 12): Pt[] {
  const n = Math.max(1, Math.round((x1 - x0) * perDay));
  const xs: number[] = [];
  for (let i = 0; i <= n; i++) xs.push(x0 + ((x1 - x0) * i) / n);
  const v = vertex(q);
  if (v && v.x > x0 + EPS && v.x < x1 - EPS && !xs.some((x) => Math.abs(x - v.x) < 1e-12)) {
    xs.push(v.x);
    xs.sort((a, b) => a - b);
  }
  return xs.map((x) => ({ x, y: evalQ(q, x) }));
}
/** Valores en los días enteros del dominio (tabla). */
export const dailyValues = (q: Quad, x0 = FN_DOMAIN.x0, x1 = FN_DOMAIN.x1): Pt[] => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y: evalQ(q, x0 + i) }));
/** Tasas medias consecutivas (m/día) entre días enteros. */
export const consecutiveRatesQ = (q: Quad, x0 = FN_DOMAIN.x0, x1 = FN_DOMAIN.x1): number[] => Array.from({ length: x1 - x0 }, (_, i) => meanRateQ(q, x0 + i, x0 + i + 1));

/** Coordenadas del riel (unidades de escena locales) a partir de (día, altura en m): misma escala horizontal y vertical en todos los rieles. */
export const railXY = (day: number, h: number) => ({ x: day * RAIL.spacing, y: (h - RAIL.hRef) * RAIL.yScale });

/* ------------------------------------------------------------------ datos simulados ------------------------------------------------------------------ */
/** Registros en metros (cm enteros / 100). No modifica el arreglo recibido. */
export const toMeters = (cm: readonly number[]): number[] => cm.map((v) => v / 100);
export const RIVER_M: readonly number[] = Object.freeze(toMeters(OFFICIAL_CM));
/** Interpolación lineal por tramos entre registros (m). Es una ESTIMACIÓN en días sin registro, no un dato medido. */
export function interpAtCm(cm: readonly number[], x: number): number {
  const p = Math.max(0, Math.min(cm.length - 1, x));
  const i = Math.min(cm.length - 2, Math.floor(p));
  return (cm[i] + (cm[i + 1] - cm[i]) * (p - i)) / 100;
}
export const isRecordDay = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;
/** Tasa media (m/día) entre dos días enteros de los registros. */
export const dataMeanRate = (cm: readonly number[], i: number, j: number) => (cm[j] - cm[i]) / 100 / (j - i);

/* ------------------------------------------------------------------ errores de modelación ------------------------------------------------------------------ */
export interface DayError { day: number; observed: number; model: number; error: number; abs: number }
/** Error por día = modelo − observado (m). Positivo: el modelo sobreestima. */
export function modelErrors(cm: readonly number[], q: Quad): DayError[] {
  return cm.map((v, day) => {
    const observed = v / 100;
    const model = evalQ(q, day);
    return { day, observed, model, error: model - observed, abs: Math.abs(model - observed) };
  });
}
export const mae = (e: readonly DayError[]) => e.reduce((s, r) => s + r.abs, 0) / e.length;
export const rmse = (e: readonly DayError[]) => Math.sqrt(e.reduce((s, r) => s + r.error * r.error, 0) / e.length);
export const sse = (e: readonly DayError[]) => e.reduce((s, r) => s + r.error * r.error, 0);
export const maxAbsError = (e: readonly DayError[]) => e.reduce((m, r) => Math.max(m, r.abs), 0);
export const maeOf = (cm: readonly number[], q: Quad) => mae(modelErrors(cm, q));

/* ------------------------------------------------------------------ ajuste por mínimos cuadrados (calculado por código) ------------------------------------------------------------------ */
/** Resuelve A·x = b por eliminación gaussiana con pivoteo parcial. */
export function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    if (Math.abs(M[piv][col]) < 1e-12) throw new Error('Sistema singular');
    [M[col], M[piv]] = [M[piv], M[col]];
    for (let r = col + 1; r < n; r++) {
      const f = M[r][col] / M[col][col];
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let c = i + 1; c < n; c++) s -= M[i][c] * x[c];
    x[i] = s / M[i][i];
  }
  return x;
}
/** Ajuste polinómico por mínimos cuadrados mediante las ecuaciones normales. Devuelve coeficientes [c0, c1, …, cd]. */
export function fitPoly(xs: readonly number[], ys: readonly number[], degree: number): number[] {
  const m = degree + 1;
  const S = (k: number) => xs.reduce((s, x) => s + x ** k, 0);
  const A = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) => S(i + j)));
  const b = Array.from({ length: m }, (_, i) => xs.reduce((s, x, k) => s + ys[k] * x ** i, 0));
  return solveLinearSystem(A, b);
}
const daysOf = (cm: readonly number[]) => cm.map((_, i) => i);
/** Recta de referencia: h(x) = m·x + h0 (mínimos cuadrados sobre los registros). */
export function fitLinearLS(cm: readonly number[]): Quad {
  const [c0, c1] = fitPoly(daysOf(cm), toMeters(cm), 1);
  return { a: 0, b: c1, c: c0 };
}
/** Parábola de referencia: h(x) = a·x² + b·x + c (mínimos cuadrados). */
export function fitQuadraticLS(cm: readonly number[]): Quad {
  const [c0, c1, c2] = fitPoly(daysOf(cm), toMeters(cm), 2);
  return { a: c2, b: c1, c: c0 };
}
/** Verificación matemática: en un ajuste por mínimos cuadrados los residuos son ortogonales a 1, x, …, x^degree. Devuelve la mayor |Σ rᵢ·xᵢᵏ|. */
export function normalEquationResidual(cm: readonly number[], q: Quad, degree: number): number {
  const e = modelErrors(cm, q);
  let worst = 0;
  for (let k = 0; k <= degree; k++) worst = Math.max(worst, Math.abs(e.reduce((s, r) => s + r.error * r.day ** k, 0)));
  return worst;
}

/* ------------------------------------------------------------------ formato (solo presentación) ------------------------------------------------------------------ */
export function fmt2(v: number, opts: { sign?: boolean; unit?: string } = {}): string {
  const rounded = Math.round(Math.abs(v) * 100 + 1e-9) / 100;
  let s = rounded.toFixed(2).replace('.', ',');
  const neg = v < 0 && rounded !== 0;
  if (opts.sign) s = (neg ? MINUS : rounded !== 0 ? '+' : '') + s;
  else if (neg) s = MINUS + s;
  return opts.unit ? `${s} ${opts.unit}` : s;
}
export const fmtMeters2 = (v: number, sign = false) => fmt2(v, { sign, unit: 'm' });
export const fmtRate2 = (v: number) => fmt2(v, { sign: true, unit: 'm/día' });
export const fmtDay = (x: number) => (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : x.toFixed(2).replace('.', ','));
const FNAME = 'h(x)';
/** Fórmula legible, p. ej. «h(x) = −0,10x² + 0,60x + 2,00». Omite los términos nulos. */
export function formulaText(q: Quad): string {
  const parts: string[] = [];
  const term = (v: number, suffix: string) => {
    const mag = fmt2(Math.abs(v)) + suffix;
    if (!parts.length) parts.push((v < 0 ? MINUS : '') + mag);
    else parts.push(`${v < 0 ? MINUS : '+'} ${mag}`);
  };
  if (Math.abs(q.a) > EPS) term(q.a, 'x²');
  if (Math.abs(q.b) > EPS) term(q.b, 'x');
  if (Math.abs(q.c) > EPS || !parts.length) term(q.c, '');
  return `${FNAME} = ${parts.join(' ')}`;
}
/** Descripción textual accesible de una función en su dominio. */
export function describeFn(q: Quad, x0 = FN_DOMAIN.x0, x1 = FN_DOMAIN.x1): string {
  const vals = dailyValues(q, x0, x1).map((p) => `día ${p.x}: ${fmtMeters2(p.y)}`).join('; ');
  const rates = consecutiveRatesQ(q, x0, x1).map((r) => fmtRate2(r)).join('; ');
  const v = vertex(q);
  const ex = extremaInDomain(q, x0, x1);
  const kind = kindOf(q);
  return `${formulaText(q)} (${kind}). Valores: ${vals}. Tasas medias consecutivas: ${rates}.` +
    (v ? ` Vértice (${fmtDay(Math.round(v.x * 1e6) / 1e6)}; ${fmtMeters2(v.y)}), concavidad hacia ${concavity(q)}.` : ' Sin vértice (no es cuadrática).') +
    ` Máximo en el dominio ${fmtMeters2(ex.max.y)} (día ${fmtDay(Math.round(ex.max.x * 1e6) / 1e6)}); mínimo ${fmtMeters2(ex.min.y)} (día ${fmtDay(Math.round(ex.min.x * 1e6) / 1e6)}).`;
}

/** Interpolación acotada de una polilínea ordenada por día. */
export function polylineHeight(pts: readonly Pt[], x: number): number {
  if (!pts.length) return 0;
  if (x <= pts[0].x) return pts[0].y;
  if (x >= pts[pts.length - 1].x) return pts[pts.length - 1].y;
  const i = Math.max(0, pts.findIndex(p => p.x > x) - 1);
  const A = pts[i], B = pts[i+1];
  return B.x === A.x ? A.y : A.y + (B.y-A.y)*(x-A.x)/(B.x-A.x);
}
/** Entrada decimal explícita: vacío, exponentes, hexadecimal y separadores internos no son respuestas. */
export function parseModelNumber(text: string): number {
  const s = text.trim().replace('−', '-').replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) return NaN;
  const value = Number(s); return Number.isFinite(value) ? value : NaN;
}
