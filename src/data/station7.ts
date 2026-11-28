/**
 * V4 · Estación 7 opcional «Centro de modelación matemática»: contenido, progreso formativo y verificaciones (lógica pura).
 *
 * Es INDEPENDIENTE de la evaluación original: su progreso vive en progress.s7, no entra en STATION_ITEMS ni en GRADED,
 * no modifica el diagnóstico inicial/final ni las medallas de la expedición.
 * Ciclo de cada desafío: Predecir → Observar → Explicar → Aplicar.
 */
import { OFFICIAL_CM } from './riverData';
import {
  EX_LINEAR, EX_QUAD, FN_DOMAIN, concavity, evalQ, kindOf, maeOf, meanRateQ, vertex, fmt2, fmtMeters2, fmtRate2,
  fitLinearLS, fitQuadraticLS, type Quad,
} from './functions';

export type LevelId = 'l1' | 'l2' | 'l3' | 'l4' | 'l5';
export const LEVEL_IDS: LevelId[] = ['l1', 'l2', 'l3', 'l4', 'l5'];
export type Phase4 = 'predecir' | 'observar' | 'explicar' | 'aplicar';
export const PHASES: { id: Phase4; label: string }[] = [
  { id: 'predecir', label: '1 · Predecir' }, { id: 'observar', label: '2 · Observar' },
  { id: 'explicar', label: '3 · Explicar' }, { id: 'aplicar', label: '4 · Aplicar' },
];

/* ------------------------------------------------------------------ progreso ------------------------------------------------------------------ */
export interface TaskRec { done: boolean; attempts: number; wrong: number; firstTry: boolean | null; hints: number }
export interface PredRec { choice: number; ok: boolean; contrasted: boolean; initial?: Quad; observed?: Quad }
export interface S7Params { l1: Quad; l2: Quad; l4: Quad; l5: Quad; l5kind: 'lin' | 'quad' }
export interface S7Progress {
  visited: boolean;
  pred: Record<string, PredRec>;
  explain: Record<string, string>;
  task: Record<string, TaskRec>;
  /** etapa de ayuda de SINU-01 alcanzada por nivel (0 ninguna · 1 preguntas · 2 concepto · 3 ejemplo guiado) */
  help: Record<string, number>;
  /** etiquetas de dificultad observadas por nivel (para adaptar la ayuda) */
  errors: Record<string, Record<string, number>>;
  params: S7Params;
  /** rúbrica formativa (4 criterios × 0/1/2) de la reflexión del nivel 5; null = sin valorar */
  rubric: (0 | 1 | 2 | null)[];
  reflection: string;
  info: number[];
}
export const defaultParams = (): S7Params => ({
  l1: { a: 0, b: 0, c: 2.5 }, l2: { ...EX_LINEAR }, l4: { ...EX_QUAD }, l5: { a: 0, b: 0, c: 2 }, l5kind: 'lin',
});
export const freshS7 = (): S7Progress => ({
  visited: false, pred: {}, explain: {}, task: {}, help: {}, errors: {}, params: defaultParams(), rubric: [null, null, null, null], reflection: '', info: [],
});
/** Compatibilidad: completa lo que falte sin perder lo guardado. */
export function mergeS7(saved: Partial<S7Progress> | undefined): S7Progress {
  const f = freshS7();
  if (!saved || typeof saved !== 'object') return f;
  const params = { ...f.params, ...(saved.params ?? {}) } as S7Params;
  return {
    ...f, ...saved, params,
    pred: { ...(saved.pred ?? {}) }, explain: { ...(saved.explain ?? {}) }, task: { ...(saved.task ?? {}) },
    help: { ...(saved.help ?? {}) }, errors: { ...(saved.errors ?? {}) },
    rubric: Array.from({ length: 4 }, (_, i) => (saved.rubric?.[i] === 0 || saved.rubric?.[i] === 1 || saved.rubric?.[i] === 2 ? saved.rubric[i] : null)) as S7Progress['rubric'],
    info: Array.isArray(saved.info) ? [...saved.info] : [],
  };
}

/* ------------------------------------------------------------------ definición de desafíos ------------------------------------------------------------------ */
export interface ModelState { q: Quad }
export type ApplyTask =
  | { id: string; type: 'build'; prompt: string; check: (q: Quad) => { ok: boolean; hint: string }; tag: string }
  | { id: string; type: 'num'; prompt: string; unit: string; answer: number; tol: number; tag: string; explain: string; wrong?: (v: number) => string | null }
  | { id: string; type: 'select'; prompt: string; options: string[]; answer: number; tag: string; explain: string }
  | { id: string; type: 'classify'; prompt: string; options: string[]; items: { text: string; answer: number }[]; tag: string; explain: string }
  | { id: string; type: 'multi'; prompt: string; options: { text: string; good: boolean; why: string }[]; minGood: number; tag: string; explain: string };

export interface Level7 {
  id: LevelId;
  n: number;
  title: string;
  short: string;
  predict: { q: string; options: string[]; correct: number; why: string };
  observe: string;
  explainPrompt: string;
  starters: string[];
  apply: ApplyTask[];
}

const RIVER = OFFICIAL_CM;
const ERR_TXT = 'Revisa el cálculo con calma: escribe primero qué dos instantes comparas.';
export const LEVELS7: Level7[] = [
  {
    id: 'l1', n: 1, title: 'Función constante', short: 'Un riel plano',
    predict: {
      q: 'Imagina un riel plano a 2,50 m de altura entre los días 0 y 6. ¿Cuánto vale la tasa de variación entre dos días cualesquiera?',
      options: ['0 m/día: la altura no cambia', '2,50 m/día: es la altura del riel', 'Depende de qué dos días se escojan'], correct: 0,
      why: 'La altura es la misma todos los días: la variación es 0 m, y 0 m ÷ (días transcurridos) = 0 m/día. El 2,50 m es una altura, no una tasa.',
    },
    observe: 'Mueve el regulador de altura inicial. El riel sube o baja entero, pero sigue plano. Mira la tabla, la gráfica y marca dos instantes A y B con la vagoneta trazadora.',
    explainPrompt: 'Explica con tus palabras: ¿por qué la tasa de variación de una función constante es cero aunque la altura sea grande?',
    starters: ['Como la altura en el día A y en el día B es…', 'La variación es… y los días transcurridos son…', 'Cambiar la altura inicial solo…'],
    apply: [
      { id: 'l1_build', type: 'build', tag: 'parametro', prompt: 'Construye un riel plano a 3,20 m de altura (usa el regulador de altura inicial).', check: (q) => ({ ok: kindOf(q) === 'constante' && Math.abs(q.c - 3.2) < 1e-6, hint: kindOf(q) !== 'constante' ? 'El riel debe quedar plano: sin pendiente.' : 'La altura inicial todavía no es la pedida.' }) },
      { id: 'l1_rate', type: 'num', tag: 'tasa-vs-valor', unit: 'm/día', answer: 0, tol: 1e-9, prompt: 'Con ese riel plano a 3,20 m, ¿cuál es la tasa media de variación entre el día 2 y el día 6?', explain: 'Variación = 3,20 − 3,20 = 0 m en 4 días → 0 m/día.', wrong: (v) => (Math.abs(v - 3.2) < 0.01 ? 'Ese 3,20 m es la altura, no la tasa. La tasa compara cuánto cambia la altura.' : null) },
    ],
  },
  {
    id: 'l2', n: 2, title: 'Función lineal o afín', short: 'h(x) = 0,30x + 2,00',
    predict: {
      q: 'En h(x) = 0,30x + 2,00 (x en días, h en metros), ¿qué significa el número 0,30?',
      options: ['La altura inicial, en el día 0', 'Cuánto aumenta la altura por cada día que pasa', 'La altura al final del día 6'], correct: 1,
      why: '0,30 m/día es la pendiente: la tasa de variación, igual en todo el dominio. El 2,00 m es la altura del día 0. Al día 6: 0,30·6 + 2,00 = 3,80 m.',
    },
    observe: 'Gira el regulador de pendiente y la palanca de altura inicial. El riel, la gráfica, la tabla y la fórmula cambian juntos. Compara cómo crece cada fila de la tabla.',
    explainPrompt: 'Explica: ¿qué hace la pendiente y qué hace la altura inicial sobre el riel? Apóyate en la tabla.',
    starters: ['Cada día la altura aumenta/disminuye…', 'Cuando cambio la altura inicial, la tabla…', 'Cuando cambio la pendiente, la tabla…'],
    apply: [
      { id: 'l2_inv1', type: 'build', tag: 'parametro', prompt: 'Descripción: «El riel arranca a 1,50 m y sube 0,40 m cada día». Constrúyelo.', check: (q) => ({ ok: kindOf(q) === 'lineal' && Math.abs(q.b - 0.4) < 1e-6 && Math.abs(q.c - 1.5) < 1e-6, hint: Math.abs(q.c - 1.5) > 1e-6 ? 'Revisa dónde empieza el riel (día 0).' : 'Revisa cuánto cambia la altura por día.' }) },
      { id: 'l2_inv2', type: 'build', tag: 'signo', prompt: 'Descripción: «Comienza a 4,20 m y baja 0,30 m por día». Constrúyelo.', check: (q) => ({ ok: kindOf(q) === 'lineal' && Math.abs(q.b + 0.3) < 1e-6 && Math.abs(q.c - 4.2) < 1e-6, hint: q.b >= 0 ? '«Baja» significa que la pendiente es negativa.' : 'Revisa la altura inicial o el tamaño de la pendiente.' }) },
      { id: 'l2_when', type: 'num', tag: 'tiempo', unit: 'día', answer: 5, tol: 1e-9, prompt: 'Para h(x) = 0,30x + 2,00: ¿en qué día la altura llega a 3,50 m?', explain: '0,30x + 2,00 = 3,50 → x = 1,50 ÷ 0,30 = 5. Está en la tabla: día 5 → 3,50 m.' },
    ],
  },
  {
    id: 'l3', n: 3, title: 'Representación por tramos', short: 'Los siete registros simulados',
    predict: {
      q: 'Entre el registro del martes (2,8 m) y el del miércoles (3,3 m), el riel de datos pasa por 3,05 m en el día 1,5. ¿Qué es ese valor?',
      options: ['Un registro adicional del río', 'Una interpolación lineal: una estimación, no un dato medido', 'El promedio de toda la semana'], correct: 1,
      why: 'Solo hay siete registros (días enteros). El riel une dos registros con un segmento recto; los valores intermedios son interpolaciones: estimaciones calculadas, no mediciones.',
    },
    observe: 'Conduce el riel de datos con la vagoneta trazadora. Selecciona un intervalo [A, B] y mira su tasa media. Mueve el cursor entre registros: se rotula como interpolación.',
    explainPrompt: 'Explica: ¿por qué los valores entre dos registros no son datos? ¿Qué te dice la tasa media de un tramo y qué no te dice?',
    starters: ['Solo hay registros en los días…', 'Entre dos registros, el valor es una estimación porque…', 'La tasa media de este tramo indica…, pero no indica…'],
    apply: [
      { id: 'l3_sel', type: 'select', tag: 'signo', prompt: '¿En qué intervalo de un día consecutivo hubo el MAYOR aumento?', options: ['Lun→Mar', 'Mar→Mié', 'Jue→Vie', 'Vie→Sáb'], answer: 2, explain: 'Jue→Vie: 3,0 → 3,6 m = +0,60 m/día, el mayor aumento. Vie→Sáb es una disminución.' },
      { id: 'l3_rate', type: 'num', tag: 'tasa-vs-valor', unit: 'm/día', answer: 0.05, tol: 0.005, prompt: 'Calcula la tasa media entre el día 0 y el día 6 con los registros (2,4 m y 2,7 m).', explain: '(2,70 − 2,40) ÷ 6 = +0,05 m/día. Es un promedio: el río subió y bajó en el medio.' },
      { id: 'l3_interp', type: 'num', tag: 'interpolacion', unit: 'm', answer: 3.3, tol: 0.005, prompt: 'Estima por interpolación lineal el nivel en el día 3,5 (entre jueves 3,0 m y viernes 3,6 m). Recuerda: será una estimación.', explain: 'Punto medio: (3,0 + 3,6) ÷ 2 = 3,30 m. Es una interpolación, no un registro: nadie midió el día 3,5.' },
    ],
  },
  {
    id: 'l4', n: 4, title: 'Función cuadrática', short: 'h(x) = −0,10x² + 0,60x + 2,00',
    predict: {
      q: 'En h(x) = −0,10x² + 0,60x + 2,00, ¿cómo cambian las tasas medias entre días consecutivos (de 0→1 hasta 5→6)?',
      options: ['Siempre valen lo mismo, como en una recta', 'Van decreciendo: pasan de positivas a negativas', 'Van creciendo: cada una es mayor que la anterior'], correct: 1,
      why: 'Las tasas consecutivas son +0,50; +0,30; +0,10; −0,10; −0,30; −0,50 m/día: bajan 0,20 en cada tramo (2a = −0,20). El vértice (3; 2,90) es donde deja de subir y empieza a bajar.',
    },
    observe: 'Mueve a, b y c por separado. Observa concavidad, vértice, eje de simetría y la tabla de tasas. Con el selector de intervalo compara la TASA MEDIA (secante) con la PENDIENTE INSTANTÁNEA (tangente).',
    explainPrompt: 'Explica: en el vértice, ¿cuánto vale la pendiente instantánea y por qué las tasas medias de los intervalos vecinos (+0,10 y −0,10) no son cero?',
    starters: ['La pendiente instantánea en un punto es…, mientras que la tasa media de un intervalo es…', 'Al cambiar a, la curva…', 'El eje de simetría pasa por…'],
    apply: [
      { id: 'l4_min', type: 'build', tag: 'concavidad', prompt: 'Construye una parábola cóncava hacia arriba (a > 0) cuyo MÍNIMO quede dentro del dominio, con vértice entre los días 2 y 4.', check: (q) => { const v = vertex(q); return { ok: q.a > 1e-9 && !!v && v.x >= 2 && v.x <= 4, hint: q.a <= 1e-9 ? 'Cóncava hacia arriba exige a positivo.' : 'El vértice (−b ÷ 2a) debe quedar entre el día 2 y el día 4.' }; } },
      { id: 'l4_max2', type: 'build', tag: 'vertice', prompt: 'Construye una parábola con su MÁXIMO en el día 2 (vértice en x = 2).', check: (q) => { const v = vertex(q); return { ok: q.a < -1e-9 && !!v && Math.abs(v.x - 2) < 0.05, hint: q.a >= -1e-9 ? 'Un máximo exige que la curva sea cóncava hacia abajo (a < 0).' : 'La posición del vértice es −b ÷ (2a): ajusta b respecto de a.' }; } },
      { id: 'l4_inst', type: 'num', tag: 'pendiente-inst', unit: 'm/día', answer: 0, tol: 1e-9, prompt: 'En el ejemplo h(x) = −0,10x² + 0,60x + 2,00, ¿cuánto vale la PENDIENTE INSTANTÁNEA en el vértice (x = 3)? (h′(x) = 2a·x + b)', explain: 'h′(3) = 2·(−0,10)·3 + 0,60 = 0. En el vértice la tangente es horizontal.', wrong: (v) => (Math.abs(Math.abs(v) - 0.1) < 0.005 ? 'Ese ±0,10 es la tasa media de un intervalo vecino, no la pendiente en el punto x = 3.' : null) },
      { id: 'l4_rate', type: 'num', tag: 'tasa-vs-valor', unit: 'm/día', answer: -0.1, tol: 0.005, prompt: 'Calcula la TASA MEDIA del intervalo [3; 4] del ejemplo (usa los valores de la tabla).', explain: '(h(4) − h(3)) ÷ 1 = (2,80 − 2,90) ÷ 1 = −0,10 m/día. Es media del intervalo; no es la pendiente exacta en el punto x = 3.' },
      { id: 'l4_sym', type: 'num', tag: 'simetria', unit: 'día', answer: 5, tol: 1e-9, prompt: 'En el ejemplo, h(1) = 2,50 m. Por simetría respecto del eje x = 3, ¿en qué OTRO día la altura vale 2,50 m?', explain: 'El eje es x = 3: la imagen de 1 es 2·3 − 1 = 5, y h(5) = 2,50 m.' },
    ],
  },
  {
    id: 'l5', n: 5, title: 'Modelación e interpretación crítica', short: 'Datos simulados frente a modelos',
    predict: {
      q: 'Vas a ajustar una recta y una parábola a los siete registros simulados. ¿Cuál tendrá siempre menos error?',
      options: ['La parábola, siempre, porque tiene más parámetros', 'No necesariamente: depende de los parámetros elegidos y de cómo se mida el error', 'Ninguna: un modelo no se puede comparar con los datos'], correct: 1,
      why: 'Más parámetros dan más flexibilidad, pero no garantizan un modelo mejor: con parámetros mal elegidos una parábola puede ajustar peor que una recta, y ajustar bien siete registros no asegura buenas predicciones fuera de ellos.',
    },
    observe: 'Superpón los registros simulados (puntos ámbar) y tu modelo (riel violeta). Ajusta los parámetros y mira el error de cada día y el error absoluto medio (EAM).',
    explainPrompt: 'Explica con evidencia: ¿qué modelo describe mejor los siete registros y por qué? ¿Qué no puedes concluir de esos registros?',
    starters: ['Mi modelo tiene un EAM de… m, lo que significa que…', 'El error es mayor en los días…', 'Con solo siete registros simulados no puedo afirmar que…'],
    apply: [
      { id: 'l5_lin', type: 'build', tag: 'modelo', prompt: 'Con una RECTA, logra un error absoluto medio menor o igual a 0,30 m.', check: (q) => { const e = maeOf(RIVER, q); return { ok: kindOf(q) === 'lineal' && e <= 0.3 + 1e-9, hint: kindOf(q) !== 'lineal' ? 'Esta meta pide un modelo lineal (a = 0 y b ≠ 0).' : `Tu EAM actual es ${fmt2(e)} m: busca que no pase de 0,30 m.` }; } },
      { id: 'l5_quad', type: 'build', tag: 'modelo', prompt: 'Con una PARÁBOLA, logra un error absoluto medio menor que 0,20 m.', check: (q) => { const e = maeOf(RIVER, q); return { ok: kindOf(q) === 'cuadratica' && e < 0.2, hint: kindOf(q) !== 'cuadratica' ? 'Esta meta pide a ≠ 0.' : `Tu EAM actual es ${fmt2(e)} m: busca que baje de 0,20 m.` }; } },
      { id: 'l5_class', type: 'classify', tag: 'extrapolacion', prompt: 'Clasifica cada situación como descripción, interpolación o extrapolación.', options: ['Descripción de los registros', 'Interpolación (entre registros)', 'Extrapolación (fuera de los registros)'],
        items: [{ text: 'Decir que entre el día 0 y el día 6 el nivel subió 0,30 m en total.', answer: 0 }, { text: 'Calcular con el modelo la altura en el día 3,5.', answer: 1 }, { text: 'Calcular con el modelo la altura en el día 9.', answer: 2 }], explain: 'Describir usa los registros tal como están; interpolar estima entre registros conocidos; extrapolar sale del dominio de los datos y es la más arriesgada.' },
      { id: 'l5_info', type: 'multi', tag: 'limites', minGood: 3, prompt: 'Para hacer predicciones sobre el río REAL, ¿qué información adicional sería necesaria? Marca todas las que apliquen.', explain: 'Hacen falta más datos reales y su contexto. El color de la vagoneta o el estilo del riel no aportan información sobre el río.',
        options: [
          { text: 'Mediciones reales durante muchos más días, no solo siete', good: true, why: 'Siete valores simulados no bastan para generalizar.' },
          { text: 'Lluvias y caudal aguas arriba del punto de medición', good: true, why: 'Explican por qué sube o baja el nivel.' },
          { text: 'Dónde y cómo se mide (ubicación del sensor, instrumentos, unidades)', good: true, why: 'Sin el contexto de la medición, los datos no son comparables.' },
          { text: 'Temporada del año y comportamiento histórico del río', good: true, why: 'Las crecientes dependen de la época.' },
          { text: 'El color del riel que representa el modelo', good: false, why: 'Es decoración: no aporta información sobre el río.' },
        ] },
    ],
  },
];
export const LEVEL_BY_ID = Object.fromEntries(LEVELS7.map((l) => [l.id, l])) as Record<LevelId, Level7>;

/* ------------------------------------------------------------------ evaluación formativa de tareas ------------------------------------------------------------------ */
export const tasksOf = (id: LevelId) => LEVEL_BY_ID[id].apply;
export const taskDone = (s: S7Progress, taskId: string) => !!s.task[taskId]?.done;
export const EXPLAIN_MIN = 20;
export const levelPhaseState = (s: S7Progress, id: LevelId) => {
  const pred = !!s.pred[id];
  const observed = !!s.pred[id]?.contrasted;
  const explained = (s.explain[id] ?? '').trim().length >= EXPLAIN_MIN;
  const applied = tasksOf(id).every((t) => taskDone(s, t.id));
  return { pred, observed, explained, applied, done: pred && observed && explained && applied };
};
export const levelDone = (s: S7Progress, id: LevelId) => levelPhaseState(s, id).done;
/** Los desafíos son progresivos: el nivel n se abre al completar el n−1 (se puede REVISAR cualquiera ya completado). */
export const levelUnlocked = (s: S7Progress, id: LevelId) => {
  const i = LEVEL_IDS.indexOf(id);
  return i === 0 || levelDone(s, LEVEL_IDS[i - 1]);
};
/** La estación 7 se abre al terminar el recorrido principal (las seis estaciones). */
export const S7_REQUIRES = 'Completa las seis estaciones del recorrido principal para abrir esta estación opcional.';
export function s7Summary(s: S7Progress) {
  const done = LEVEL_IDS.filter((id) => levelDone(s, id));
  const tasks = LEVELS7.flatMap((l) => l.apply.map((t) => t.id));
  const closed = tasks.filter((id) => s.task[id]?.done);
  const firstTry = closed.filter((id) => s.task[id].firstTry === true);
  const predOk = LEVEL_IDS.filter((id) => s.pred[id]?.ok);
  return {
    levelsDone: done.length, levelsTotal: LEVEL_IDS.length, tasksDone: closed.length, tasksTotal: tasks.length,
    /** tareas cerradas al primer intento, sin error previo (NO equivale a «completada»). */
    firstTry: firstTry.length, retried: closed.length - firstTry.length,
    predictionsRight: predOk.length, predictionsMade: LEVEL_IDS.filter((id) => s.pred[id]).length,
    helpRequests: Object.values(s.help).reduce((a, b) => a + b, 0),
    hints: Object.values(s.task).reduce((a, t) => a + t.hints, 0),
  };
}

/** Registra un intento sobre una tarea sin tocar ningún otro progreso. Función pura. */
export function recordTaskAttempt(s: S7Progress, taskId: string, ok: boolean): S7Progress {
  const prev: TaskRec = s.task[taskId] ?? { done: false, attempts: 0, wrong: 0, firstTry: null, hints: 0 };
  if (prev.done) return s;
  const attempts = prev.attempts + 1;
  const next: TaskRec = { ...prev, attempts, wrong: prev.wrong + (ok ? 0 : 1), done: ok, firstTry: prev.firstTry ?? ok };
  return { ...s, task: { ...s.task, [taskId]: next } };
}
export function tagError(s: S7Progress, level: string, tag: string): S7Progress {
  const cur = s.errors[level] ?? {};
  return { ...s, errors: { ...s.errors, [level]: { ...cur, [tag]: (cur[tag] ?? 0) + 1 } } };
}

/** Valida una tarea numérica. */
export function checkNum(t: Extract<ApplyTask, { type: 'num' }>, v: number) {
  return { ok: Number.isFinite(v) && Math.abs(v - t.answer) <= t.tol, special: Number.isFinite(v) ? t.wrong?.(v) ?? null : null };
}
export function checkClassify(t: Extract<ApplyTask, { type: 'classify' }>, picks: (number | null)[]) {
  return { ok: t.items.every((it, i) => picks[i] === it.answer), wrong: t.items.map((it, i) => picks[i] !== null && picks[i] !== it.answer) };
}
export function checkMulti(t: Extract<ApplyTask, { type: 'multi' }>, picks: number[]) {
  const goodN = t.options.filter((o) => o.good).length;
  const goodHit = new Set(picks.filter((i) => t.options[i]?.good)).size;
  const bad = picks.filter((i) => !t.options[i]?.good).length;
  return { ok: goodHit >= t.minGood && bad === 0, goodHit, bad, goodN };
}

/* ------------------------------------------------------------------ cifras de nivel 5 calculadas por código ------------------------------------------------------------------ */
export function referenceFits() {
  const lin = fitLinearLS(RIVER);
  const quad = fitQuadraticLS(RIVER);
  return { lin, quad, maeLin: maeOf(RIVER, lin), maeQuad: maeOf(RIVER, quad) };
}

/* ------------------------------------------------------------------ rúbrica de cuatro criterios (0 · 1 · 2) ------------------------------------------------------------------ */
export const RUBRIC4: { id: string; name: string; levels: [string, string, string] }[] = [
  { id: 'exactitud', name: 'Exactitud de la afirmación', levels: ['La afirmación es incorrecta o contradice los datos.', 'La afirmación es parcialmente correcta o imprecisa.', 'La afirmación es correcta y precisa.'] },
  { id: 'evidencia', name: 'Pertinencia de la evidencia', levels: ['No cita datos o los que cita no sirven.', 'Cita datos, pero solo en parte pertinentes o sin día/valor.', 'Cita datos concretos (día y valor) que respaldan la afirmación.'] },
  { id: 'coherencia', name: 'Coherencia de la explicación', levels: ['La explicación no conecta evidencia y afirmación.', 'Conecta parcialmente; hay saltos o contradicciones.', 'Conecta cada dato con la afirmación de forma lógica.'] },
  { id: 'limites', name: 'Reconocimiento de los límites de los datos o del modelo', levels: ['No menciona límites (datos simulados, interpolación, extrapolación).', 'Menciona un límite de forma general.', 'Identifica límites concretos y qué no se puede concluir.'] },
];
export const RUBRIC_MAX = RUBRIC4.length * 2;
/** Suma de la rúbrica; null si algún criterio sigue sin valorar. NUNCA se calcula a partir del texto. */
export function rubricTotal(r: readonly (0 | 1 | 2 | null)[] | undefined): number | null {
  if (!r || r.length !== 4 || r.some((v) => v === null || v === undefined)) return null;
  return (r as number[]).reduce((a, b) => a + b, 0);
}
export const emptyRubric = (): (0 | 1 | 2 | null)[] => [null, null, null, null];

/** Texto formativo para el informe docente (sin calificar el texto libre). */
export function s7ReportText(s: S7Progress): string {
  const sm = s7Summary(s);
  const lines = ['ESTACIÓN 7 · Centro de modelación (formativa, independiente de la evaluación original)',
    `- Niveles completados: ${sm.levelsDone}/${sm.levelsTotal}; tareas cerradas: ${sm.tasksDone}/${sm.tasksTotal}; cerradas al primer intento sin error previo: ${sm.firstTry}; con reintentos: ${sm.retried}.`,
    `- Predicciones: ${sm.predictionsMade} registradas, ${sm.predictionsRight} coincidieron con lo observado; solicitudes de ayuda a SINU-01: ${sm.helpRequests}.`];
  for (const l of LEVELS7) {
    const pr = s.pred[l.id];
    lines.push(`  · Nivel ${l.n} ${l.title}: predicción ${pr ? `«${l.predict.options[pr.choice]}» (${pr.ok ? 'coincidió' : 'no coincidió'})` : 'sin registrar'}; explicación del estudiante: ${(s.explain[l.id] ?? '').trim() || '(sin texto)'}`);
  }
  lines.push(`- Reflexión sobre límites (texto del estudiante, sin calificar): ${s.reflection.trim() || '(sin texto)'}`);
  const tot = rubricTotal(s.rubric);
  lines.push(`- Rúbrica (revisión docente o autoevaluación): ${tot === null ? 'sin completar' : `${tot}/${RUBRIC_MAX}`}; ${RUBRIC4.map((c, i) => `${c.name}: ${s.rubric[i] ?? '—'}`).join('; ')}.`);
  return lines.join('\n');
}

/** Cifras del ejemplo cuadrático para pantallas de texto y pruebas. */
export const QUAD_FACTS = {
  q: EX_QUAD, domain: FN_DOMAIN,
  rates: [0, 1, 2, 3, 4, 5].map((k) => meanRateQ(EX_QUAD, k, k + 1)),
  concavity: concavity(EX_QUAD), vertex: vertex(EX_QUAD)!, at: (x: number) => evalQ(EX_QUAD, x),
};
void fmtMeters2; void fmtRate2;
