/**
 * V4 · Módulo matemático independiente de Sinú Quest.
 *
 * Funciones constantes, lineales (afines) y cuadráticas: evaluación directa (sin interpolaciones
 * arbitrarias), tasas medias de variación, vértice y simetría, máximos/mínimos dentro de un dominio,
 * clasificación de intervalos, representación por tramos, ajustes por mínimos cuadrados y errores
 * de modelación.
 *
 * Convención: h(x) = a·x² + b·x + c  (cuadrática) · h(x) = b·x + c (lineal) · h(x) = c (constante).
 * x representa el tiempo matemático en días; h, la altura en metros.
 *
 * IMPORTANTE: los cálculos conservan toda la precisión de coma flotante; el redondeo
 * (roundDisplay / fmtNum) se usa ÚNICAMENTE para la presentación en la interfaz.
 */

export type FnKind = 'constante' | 'lineal' | 'cuadratica';

export interface FnParams {
  kind: FnKind;
  a: number; // coeficiente cuadrático (solo cuadrática)
  b: number; // pendiente / coeficiente lineal
  c: number; // altura inicial (ordenada al origen)
}

export interface Pt {
  x: number;
  y: number;
}

export const fnConst = (c: number): FnParams => ({ kind: 'constante', a: 0, b: 0, c });
export const fnLin = (b: number, c: number): FnParams => ({ kind: 'lineal', a: 0, b, c });
export const fnQuad = (a: number, b: number, c: number): FnParams => ({ kind: 'cuadratica', a, b, c });

/** Evaluación directa de la función (las cuadráticas NUNCA se interpolan: se evalúan). */
export function evalFn(p: FnParams, x: number): number {
  if (p.kind === 'cuadratica') return p.a * x * x + p.b * x + p.c;
  if (p.kind === 'lineal') return p.b * x + p.c;
  return p.c;
}

/**
 * Pendiente instantánea (derivada): la pendiente exacta de la tangente en un punto.
 * NO es lo mismo que la tasa media de un intervalo: en h(x) = −0,10x² + 0,60x + 2,00 la pendiente
 * instantánea en el vértice (x = 3) es 0, mientras que las tasas medias de los intervalos
 * adyacentes [2,3] y [3,4] son +0,10 y −0,10 m/día.
 */
export function slopeAt(p: FnParams, x: number): number {
  if (p.kind === 'cuadratica') return 2 * p.a * x + p.b;
  if (p.kind === 'lineal') return p.b;
  return 0;
}

/** Tasa media de variación de p en [x0, x1]: (h(x1) − h(x0)) / (x1 − x0), en m/día. */
export function meanRateFn(p: FnParams, x0: number, x1: number): number {
  if (x1 === x0) return NaN; // sin tiempo transcurrido no hay tasa
  return (evalFn(p, x1) - evalFn(p, x0)) / (x1 - x0);
}

/** Tasa media entre dos puntos cualesquiera. */
export const meanRatePts = (a: Pt, b: Pt): number => (b.y - a.y) / (b.x - a.x);

/** Muestreo por evaluación directa en días enteros (dominio por defecto 0..6). */
export function sampleFn(p: FnParams, x0 = 0, x1 = 6, step = 1): Pt[] {
  const out: Pt[] = [];
  const n = Math.round((x1 - x0) / step);
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * step;
    out.push({ x, y: evalFn(p, x) });
  }
  return out;
}

/* ------------------------------ Vértice y simetría ------------------------------ */

/** Vértice de la cuadrática; null si no es cuadrática o si a = 0 (caso degenerado lineal). */
export function vertex(p: FnParams): Pt | null {
  if (p.kind !== 'cuadratica' || p.a === 0) return null;
  const xv = -p.b / (2 * p.a);
  return { x: xv, y: evalFn(p, xv) };
}

/** Eje de simetría de la cuadrática (x del vértice); null si a = 0. */
export function axisOfSymmetry(p: FnParams): number | null {
  const v = vertex(p);
  return v ? v.x : null;
}

/** Compañero simétrico de x respecto al eje de simetría: x' = 2·xv − x. */
export function symmetryPartner(p: FnParams, x: number): number | null {
  const ax = axisOfSymmetry(p);
  return ax === null ? null : 2 * ax - x;
}

/** ¿Están x1 y x2 a ambos lados del eje y a la misma distancia (con igual altura)? */
export function isSymmetricPair(p: FnParams, x1: number, x2: number, eps = 1e-9): boolean {
  const ax = axisOfSymmetry(p);
  if (ax === null) return false;
  return Math.abs(x1 + x2 - 2 * ax) < eps && Math.abs(evalFn(p, x1) - evalFn(p, x2)) < eps;
}

/* ------------------------------ Extremos en un dominio ------------------------------ */

export interface Extrema {
  max: Pt;
  min: Pt;
  /** puntos del dominio donde se alcanza cada extremo (puede incluir el vértice y los extremos) */
  maxAt: number[];
  minAt: number[];
}

/**
 * Máximo y mínimo de p dentro del dominio cerrado [x0, x1].
 * Candidatos: los extremos del dominio y el vértice (solo si cae dentro del dominio).
 * Para a < 0 el vértice es máximo; para a > 0 es mínimo.
 */
export function extremaOnDomain(p: FnParams, x0: number, x1: number): Extrema {
  const cands: Pt[] = [
    { x: x0, y: evalFn(p, x0) },
    { x: x1, y: evalFn(p, x1) },
  ];
  const v = vertex(p);
  if (v && v.x > x0 && v.x < x1) cands.push(v);
  let max = cands[0];
  let min = cands[0];
  for (const q of cands) {
    if (q.y > max.y) max = q;
    if (q.y < min.y) min = q;
  }
  const eq = (t: Pt, q: Pt) => Math.abs(t.y - q.y) < 1e-9;
  return {
    max,
    min,
    maxAt: cands.filter((q) => eq(q, max)).map((q) => q.x),
    minAt: cands.filter((q) => eq(q, min)).map((q) => q.x),
  };
}

/* ------------------------------ Intervalos ------------------------------ */

export type IntervalKind = 'creciente' | 'decreciente' | 'constante';

export interface IntervalInfo {
  x0: number;
  x1: number;
  kind: IntervalKind;
  rate: number; // tasa media del intervalo (m/día)
}

export function kindOfRate(rate: number, eps = 1e-9): IntervalKind {
  return rate > eps ? 'creciente' : rate < -eps ? 'decreciente' : 'constante';
}

/** Clasifica cada tramo entre puntos consecutivos (los puntos deben estar ordenados por x). */
export function classifyIntervals(pts: readonly Pt[], eps = 1e-9): IntervalInfo[] {
  const out: IntervalInfo[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const rate = b.x === a.x ? 0 : (b.y - a.y) / (b.x - a.x);
    out.push({ x0: a.x, x1: b.x, kind: kindOfRate(rate, eps), rate });
  }
  return out;
}

/**
 * Representación por tramos: interpola linealmente entre registros consecutivos.
 * Los valores intermedios son INTERPOLACIONES (lecturas del segmento), NO registros adicionales.
 */
export function interpPiecewise(levels: readonly number[], x: number): number {
  const n = levels.length - 1;
  const t = Math.max(0, Math.min(n, x));
  const i = Math.min(n - 1, Math.floor(t));
  return levels[i] + (levels[i + 1] - levels[i]) * (t - i);
}

/* ------------------------------ Modelación y errores ------------------------------ */

/** Errores por día (con signo): modelo − dato. */
export const perDayErrors = (model: readonly number[], data: readonly number[]): number[] =>
  data.map((d, i) => model[i] - d);

/** Error absoluto medio (MAE): promedio de |modelo − dato|, en la unidad de los datos (m). */
export function meanAbsError(errors: readonly number[]): number {
  if (!errors.length) return 0;
  return errors.reduce((s, e) => s + Math.abs(e), 0) / errors.length;
}

export interface FitResult {
  a: number;
  b: number;
  c: number;
  kind: FnKind;
  /** true si el ajuste cuadrático degeneró (a ≈ 0 o datos colineales): se reporta como lineal. */
  degenerate: boolean;
  errors: number[];
  mae: number;
}

const maeOf = (model: number[], data: readonly number[]) => meanAbsError(perDayErrors(model, data));

/** Ajuste lineal por mínimos cuadrados (ecuaciones normales, solución exacta en 2×2). */
export function fitLinear(xs: readonly number[], ys: readonly number[]): FitResult {
  const n = xs.length;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    sx += xs[i];
    sy += ys[i];
    sxx += xs[i] * xs[i];
    sxy += xs[i] * ys[i];
  }
  const den = n * sxx - sx * sx;
  let b = 0;
  let c = n ? sy / n : 0;
  if (Math.abs(den) > 1e-12) {
    b = (n * sxy - sx * sy) / den;
    c = (sy - b * sx) / n;
  }
  const model = xs.map((x) => b * x + c);
  return { a: 0, b, c, kind: 'lineal', degenerate: false, errors: perDayErrors(model, ys), mae: maeOf(model, ys) };
}

/** Resuelve un sistema 3×3 por regla de Cramer (suficiente y exacto para ecuaciones normales). */
function solve3(m: number[][], r: number[]): [number, number, number] | null {
  const det = (t: number[][]) =>
    t[0][0] * (t[1][1] * t[2][2] - t[1][2] * t[2][1]) -
    t[0][1] * (t[1][0] * t[2][2] - t[1][2] * t[2][0]) +
    t[0][2] * (t[1][0] * t[2][1] - t[1][1] * t[2][0]);
  const d = det(m);
  if (Math.abs(d) < 1e-12) return null;
  const rep = (col: number) => m.map((row, i) => row.map((v, j) => (j === col ? r[i] : v)));
  return [det(rep(0)) / d, det(rep(1)) / d, det(rep(2)) / d];
}

/**
 * Ajuste cuadrático por mínimos cuadrados (ecuaciones normales 3×3).
 * Si a ≈ 0 el ajuste se declara DEGENERADO y se reporta el ajuste lineal equivalente:
 * tener más parámetros no hace que un modelo sea necesariamente mejor.
 */
export function fitQuadratic(xs: readonly number[], ys: readonly number[]): FitResult {
  const n = xs.length;
  let s1 = n, sx = 0, sx2 = 0, sx3 = 0, sx4 = 0, sy = 0, sxy = 0, sx2y = 0;
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const x2 = x * x;
    sx += x;
    sx2 += x2;
    sx3 += x2 * x;
    sx4 += x2 * x2;
    sy += ys[i];
    sxy += x * ys[i];
    sx2y += x2 * ys[i];
  }
  const sol = solve3(
    [
      [sx4, sx3, sx2],
      [sx3, sx2, sx],
      [sx2, sx, s1],
    ],
    [sx2y, sxy, sy],
  );
  if (!sol) {
    const lin = fitLinear(xs, ys);
    return { ...lin, degenerate: true };
  }
  const [a, b, c] = sol;
  if (Math.abs(a) < 1e-9) {
    const lin = fitLinear(xs, ys);
    return { ...lin, degenerate: true };
  }
  const model = xs.map((x) => a * x * x + b * x + c);
  return { a, b, c, kind: 'cuadratica', degenerate: false, errors: perDayErrors(model, ys), mae: maeOf(model, ys) };
}

/* ------------------------------ Presentación (solo para la interfaz) ------------------------------ */

/** Redondeo EXCLUSIVO para presentación; nunca para cálculos. */
export function roundDisplay(v: number, digits = 2): number {
  const k = 10 ** digits;
  return Math.round((v + Number.EPSILON) * k) / k;
}

const MINUS = '\u2212';

/** Formatea un número con coma decimal (es-CO), solo para mostrar. */
export function fmtNum(v: number, digits = 2): string {
  const r = roundDisplay(v, digits);
  const s = Math.abs(r).toFixed(digits).replace('.', ',');
  return r < 0 ? MINUS + s : s;
}

const term = (v: number, suffix: string, first = false): string => {
  if (Math.abs(v) < 1e-9) return '';
  const num = `${fmtNum(Math.abs(v))}${suffix}`;
  if (first) return v < 0 ? `${MINUS}${num}` : num;
  return v < 0 ? ` ${MINUS} ${num}` : ` + ${num}`;
};

/** Fórmula legible: «h(x) = −0,10x² + 0,60x + 2,00». */
export function describeFn(p: FnParams): string {
  if (p.kind === 'constante' || (p.kind === 'lineal' && Math.abs(p.b) < 1e-9)) return `h(x) = ${fmtNum(p.c)}`;
  if (p.kind === 'lineal') {
    let s = term(p.b, 'x', true);
    s += term(p.c, '');
    return `h(x) = ${s}`;
  }
  let s = term(p.a, 'x²', true);
  s += term(p.b, 'x', !s);
  s += term(p.c, '', !s);
  return `h(x) = ${s || '0'}`;
}
