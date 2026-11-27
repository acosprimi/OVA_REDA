/**
 * Fuente única de datos y cálculos matemáticos de Sinú Quest.
 * Todos los valores son SIMULADOS con fines educativos; no son mediciones reales del río Sinú.
 * Las cantidades se manejan en centímetros enteros para evitar errores de coma flotante.
 */
export const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] as const;
export const DAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
export const OFFICIAL_CM: readonly number[] = [240, 280, 330, 300, 360, 320, 270];
export const SIM_NOTICE =
  'Datos simulados con fines educativos. No representan mediciones reales del río Sinú.';
export const SLIDER_MIN = 150;
export const SLIDER_MAX = 450;
export const SLIDER_STEP = 10;

export const officialLevels = (): number[] => [...OFFICIAL_CM];

const MINUS = '\u2212';

/** Formatea centímetros como metros con coma decimal (es-CO). */
export function fmtM(cm: number, opts: { sign?: boolean; unit?: boolean } = {}): string {
  const { sign = false, unit = true } = opts;
  const abs = Math.abs(cm);
  const digits = abs % 10 === 0 ? 1 : 2;
  let s = (abs / 100).toFixed(digits).replace('.', ',');
  if (sign) s = (cm > 0 ? '+' : cm < 0 ? MINUS : '') + s;
  else if (cm < 0) s = MINUS + s;
  return unit ? `${s} m` : s;
}

/** Interpreta texto decimal (coma o punto, signo + − -) y devuelve centímetros, o NaN. */
export function parseMetersToCm(text: string): number {
  const t = text.trim().replace(/\s+/g, '').replace(/m$/i, '').replace(MINUS, '-').replace(',', '.');
  if (!/^[+-]?\d+(\.\d+)?$/.test(t) && !/^[+-]?\.\d+$/.test(t)) return NaN;
  return Math.round(parseFloat(t) * 100);
}

/** Variación = valor final − valor inicial */
export const variation = (a: number, b: number) => b - a;

export function variations(levels: readonly number[]): number[] {
  return levels.slice(1).map((v, i) => v - levels[i]);
}

/** Tasa media de variación (cm por día) entre los índices i<j */
export function meanRate(levels: readonly number[], i: number, j: number): number {
  return (levels[j] - levels[i]) / (j - i);
}

export type Trend = 'aumento' | 'disminucion' | 'sin-variacion';
export const trendOf = (v: number): Trend => (v > 0 ? 'aumento' : v < 0 ? 'disminucion' : 'sin-variacion');
export const trendLabel = (t: Trend) =>
  t === 'aumento' ? 'Aumento' : t === 'disminucion' ? 'Disminución' : 'Sin variación';

export interface Stats {
  max: number;
  maxIdx: number[];
  min: number;
  minIdx: number[];
  range: number;
  net: number;
  vars: number[];
  inc: number;
  dec: number;
  zero: number;
  maxIncIdx: number | null; // índice del intervalo i (día i -> i+1)
  maxIncVal: number;
  maxDecIdx: number | null;
  maxDecVal: number;
}

export function computeStats(levels: readonly number[]): Stats {
  const max = Math.max(...levels);
  const min = Math.min(...levels);
  const vars = variations(levels);
  let maxIncIdx: number | null = null;
  let maxDecIdx: number | null = null;
  let maxIncVal = 0;
  let maxDecVal = 0;
  vars.forEach((v, i) => {
    if (v > maxIncVal) {
      maxIncVal = v;
      maxIncIdx = i;
    }
    if (v < maxDecVal) {
      maxDecVal = v;
      maxDecIdx = i;
    }
  });
  return {
    max,
    maxIdx: levels.flatMap((v, i) => (v === max ? [i] : [])),
    min,
    minIdx: levels.flatMap((v, i) => (v === min ? [i] : [])),
    range: max - min,
    net: levels[levels.length - 1] - levels[0],
    vars,
    inc: vars.filter((v) => v > 0).length,
    dec: vars.filter((v) => v < 0).length,
    zero: vars.filter((v) => v === 0).length,
    maxIncIdx,
    maxIncVal,
    maxDecIdx,
    maxDecVal,
  };
}

export const intervalName = (i: number) => `${DAYS[i]} a ${DAYS[i + 1].toLowerCase()}`;
export const OFFICIAL_STATS = computeStats(OFFICIAL_CM);

/** Descripción textual accesible de una gráfica de líneas. */
export function describeGraph(levels: readonly number[], title = 'Gráfica de nivel del agua por día'): string {
  const st = computeStats(levels);
  const pts = levels.map((v, i) => `${DAYS[i]} ${fmtM(v)}`).join('; ');
  const tr = st.vars
    .map((v, i) => `${DAYS_SHORT[i]}→${DAYS_SHORT[i + 1]}: ${trendLabel(trendOf(v)).toLowerCase()} (${fmtM(v, { sign: true })})`)
    .join('; ');
  return `${title}. Eje horizontal: días de la semana. Eje vertical: nivel del agua en metros (simulado). Puntos: ${pts}. Tramos: ${tr}. Máximo ${fmtM(st.max)}, mínimo ${fmtM(st.min)}, rango ${fmtM(st.range)}, variación neta ${fmtM(st.net, { sign: true })}.`;
}

/* ------------------------- Experimentos guiados (Estación 4) ------------------------- */
export interface Experiment {
  id: string;
  title: string;
  goal: string;
  predictionQ: string;
  options: string[];
  correct: number;
  explain: string;
  check: (l: readonly number[]) => boolean;
  hint: string;
}

export const EXPERIMENTS: Experiment[] = [
  {
    id: 's4_e1',
    title: 'Gráfica completamente creciente',
    goal: 'Ajusta los depósitos para que el nivel aumente en los seis intervalos consecutivos.',
    predictionQ: '¿Qué debe cumplirse para que la gráfica sea completamente creciente?',
    options: [
      'Las seis variaciones deben ser positivas',
      'Basta con que el domingo sea mayor que el lunes',
      'Debe haber tres aumentos y tres disminuciones',
    ],
    correct: 0,
    explain: 'Una gráfica es creciente en todo el recorrido cuando cada valor es mayor que el anterior: las seis variaciones son positivas.',
    check: (l) => variations(l).every((v) => v > 0),
    hint: 'Empieza por el lunes con un valor bajo y sube cada día un poco más que el anterior.',
  },
  {
    id: 's4_e2',
    title: 'El miércoles como día de mayor nivel',
    goal: 'Haz que el miércoles tenga un nivel estrictamente mayor que el de todos los demás días.',
    predictionQ: '¿Qué condición debe cumplir el valor del miércoles?',
    options: [
      'Ser mayor que el valor de cada uno de los otros seis días',
      'Ser mayor que el del martes únicamente',
      'Ser igual al valor del lunes',
    ],
    correct: 0,
    explain: 'El máximo es el valor más alto de todos los datos, no solo mayor que el día anterior.',
    check: (l) => l.every((v, i) => i === 2 || l[2] > v),
    hint: 'Sube el miércoles y revisa que ningún otro depósito lo alcance.',
  },
  {
    id: 's4_e3',
    title: 'Dos máximos iguales',
    goal: 'Construye una gráfica con exactamente dos días que compartan el nivel más alto.',
    predictionQ: 'Si hay dos máximos iguales, ¿qué ocurre en la gráfica?',
    options: [
      'Dos días distintos comparten el valor más alto',
      'El máximo desaparece',
      'El rango siempre vale 0',
    ],
    correct: 0,
    explain: 'El valor máximo puede repetirse en más de un día; el rango sigue siendo máximo − mínimo.',
    check: (l) => computeStats(l).maxIdx.length === 2,
    hint: 'Elige dos depósitos y déjalos exactamente en el mismo valor, el más alto de la semana.',
  },
  {
    id: 's4_e4',
    title: 'Un intervalo sin variación',
    goal: 'Genera al menos un intervalo en el que el nivel no cambie.',
    predictionQ: '¿Cuánto vale la variación en un intervalo sin cambio?',
    options: ['0,0 m', '1,0 m', 'No se puede calcular'],
    correct: 0,
    explain: 'Si valor final = valor inicial, entonces variación = final − inicial = 0. El tramo del circuito queda horizontal.',
    check: (l) => variations(l).some((v) => v === 0),
    hint: 'Deja dos días consecutivos con exactamente el mismo valor.',
  },
  {
    id: 's4_e5',
    title: 'Domingo igual a lunes, con cambios intermedios',
    goal: 'Haz que domingo y lunes tengan el mismo nivel, pero con al menos tres intervalos que sí varíen.',
    predictionQ: 'Si el domingo y el lunes tienen igual nivel, ¿cuánto vale la variación neta?',
    options: ['0 m, aunque haya variaciones intermedias', 'Siempre hay aumento', 'Siempre hay disminución'],
    correct: 0,
    explain: 'La variación neta compara solo el final con el inicio. Los aumentos y disminuciones intermedios se compensan.',
    check: (l) => l[6] === l[0] && variations(l).filter((v) => v !== 0).length >= 3,
    hint: 'Fija lunes y domingo en el mismo valor y mueve los días intermedios hacia arriba o abajo.',
  },
];

/** Afirmación final (Estación 6). */
export const CLAIM =
  'El río presentó una tendencia creciente durante toda la semana porque el domingo su nivel fue superior al del lunes.';

export const REFERENCES = [
  'Ministerio de Educación Nacional de Colombia (2006). Estándares Básicos de Competencias en Lenguaje, Matemáticas, Ciencias y Ciudadanas. Guía sobre lo que los estudiantes deben saber y saber hacer con lo que aprenden (pensamiento aleatorio y sistemas de datos). https://www.mineducacion.gov.co/1621/articles-116042_archivo_pdf.pdf — URL comprobada: devuelve un PDF cuyo título coincide.',
  'Ministerio de Educación Nacional de Colombia (2016). Derechos Básicos de Aprendizaje de Matemáticas, versión 2. https://www.mineducacion.gov.co/1759/articles-340021_recurso_1.pdf — la URL devuelve un PDF oficial del MEN; el DBA concreto de grado décimo no se verificó automáticamente: confirmar antes de citarlo en un informe formal.',
];

/* ------------------------- V2: derivados reutilizables ------------------------- */
/** Índices de intervalos sin variación (nivel constante entre días consecutivos). */
export const constantIntervals = (levels: readonly number[]): number[] =>
  variations(levels).flatMap((v, i) => (v === 0 ? [i] : []));

/** Tasa media (cm/día) de cada intervalo consecutivo. */
export const consecutiveRates = (levels: readonly number[]): number[] => variations(levels).map((v) => v);

/** Texto «+0,6 m» para una variación en cm. */
export const fmtVar = (cm: number) => fmtM(cm, { sign: true });

/** Resumen textual de la semana, derivado de los datos (informe, diario y retroalimentación). */
export function weekSummary(levels: readonly number[] = OFFICIAL_CM): string {
  const st = computeStats(levels);
  const nm = (idx: number[]) => idx.map((i) => DAYS[i].toLowerCase()).join(' y ');
  const inc = st.maxIncIdx === null ? '—' : `${DAYS[st.maxIncIdx].toLowerCase()}→${DAYS[st.maxIncIdx + 1].toLowerCase()} (${fmtVar(st.maxIncVal)})`;
  const dec = st.maxDecIdx === null ? '—' : `${DAYS[st.maxDecIdx].toLowerCase()}→${DAYS[st.maxDecIdx + 1].toLowerCase()} (${fmtVar(st.maxDecVal)})`;
  return `máximo ${fmtM(st.max)} (${nm(st.maxIdx)}); mínimo ${fmtM(st.min)} (${nm(st.minIdx)}); rango ${fmtM(st.range)}; variación neta ${fmtVar(st.net)}; ${st.inc} intervalos de aumento y ${st.dec} de disminución; mayor incremento ${inc}; mayor disminución ${dec}.`;
}

/** Texto de la afirmación final refutada: depende solo de los datos. */
export function claimRefutation(levels: readonly number[] = OFFICIAL_CM): string {
  const st = computeStats(levels);
  return `Domingo > lunes solo prueba un aumento neto de ${fmtM(st.net)}. Hubo ${st.dec} intervalos de disminución, así que la tendencia no fue creciente toda la semana.`;
}
