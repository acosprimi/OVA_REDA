import { DAYS, OFFICIAL_CM, computeStats, meanRate, parseMetersToCm, trendOf, variations, type Trend } from './riverData';
import { EX_LINEAR, evalQ, kindOf, concavity, r2, type Quad } from './functions';

/**
 * V5 · Contenidos consultables sin iniciar la expedición.
 * Todas las respuestas de práctica se DERIVAN de OFFICIAL_CM / functions.ts (una sola fuente de datos):
 * no hay números de respuesta escritos a mano. Los datos son simulados, no mediciones del río Sinú.
 */
export type TopicId = 'lectura' | 'plano' | 'graficas' | 'variaciones' | 'extremos' | 'tasa' | 'argumentacion' | 'modelacion';

export interface Topic {
  id: TopicId;
  title: string;
  /** objetivo de aprendizaje identificable */
  objective: string;
  /** explicación breve (párrafos cortos) */
  explain: string[];
  /** estación donde se aplica */
  station: string;
  /** nivel esperado: 'base' (décimo) o 'profundización' (opcional) */
  level: 'base' | 'profundización';
}

export const TOPICS: Topic[] = [
  { id: 'lectura', title: 'Lectura e interpretación de datos', objective: 'Leer una tabla y una gráfica y decir qué valor corresponde a cada día.', explain: ['Una tabla guarda cada dato en una fila: un día y un nivel del agua. Una gráfica muestra los mismos datos con posición.', 'Leer es relacionar: ¿qué día es?, ¿cuánto vale?, ¿en qué unidad? Aquí el nivel está en metros (m).'], station: 'Base Sinú', level: 'base' },
  { id: 'plano', title: 'Plano cartesiano y coordenadas', objective: 'Ubicar y leer pares (día; nivel) en un plano con dos ejes.', explain: ['El eje horizontal representa el tiempo (días). El eje vertical representa el nivel del agua (m).', 'Una coordenada es un par ordenado: primero el valor horizontal y luego el vertical. (Miércoles; 3,3 m) se lee «el miércoles, 3,3 metros».'], station: 'Taller de coordenadas', level: 'base' },
  { id: 'graficas', title: 'Representación mediante gráficas', objective: 'Construir y revisar una gráfica de líneas: puntos primero, segmentos después.', explain: ['Primero se ubican los puntos medidos. Luego se unen los consecutivos con segmentos para ver cómo cambia el nivel.', 'No se agregan valores intermedios que no se midieron: los segmentos solo ayudan a ver la tendencia.'], station: 'Taller de coordenadas', level: 'base' },
  { id: 'variaciones', title: 'Variaciones positivas, negativas y nulas', objective: 'Calcular variación = valor final − valor inicial e interpretar su signo.', explain: ['Positiva: el nivel aumentó. Negativa: disminuyó. Nula (0): quedó igual.', 'El signo cuenta una historia; el tamaño dice cuánto cambió.'], station: 'Circuito de variaciones', level: 'base' },
  { id: 'extremos', title: 'Valores máximos, mínimos y rango', objective: 'Identificar máximo y mínimo y calcular rango = máximo − mínimo.', explain: ['El máximo es el valor más alto; el mínimo, el más bajo. El rango los resume en una sola medida de dispersión.', 'Un rango pequeño significa niveles parecidos; uno grande, niveles muy distintos durante la semana.'], station: 'Circuito de variaciones y Sector de calibración', level: 'base' },
  { id: 'tasa', title: 'Tasas medias de cambio', objective: 'Calcular la tasa media = variación del nivel ÷ tiempo transcurrido, en m/día.', explain: ['La tasa media dice cuánto cambió el nivel por cada día, en promedio, entre dos momentos.', 'No es lo mismo que el cambio total: dos intervalos con igual cambio pueden tener distinta tasa si duraron distinto.'], station: 'Circuito de variaciones', level: 'base' },
  { id: 'argumentacion', title: 'Interpretación y argumentación matemática', objective: 'Respaldar una afirmación con datos concretos de la tabla o la gráfica.', explain: ['Una conclusión necesita evidencia: valores, intervalos y operaciones que se puedan comprobar.', 'Además, los datos son simulados: la conclusión habla de este ejercicio, no del río real.'], station: 'Observatorio del Sinú', level: 'base' },
  { id: 'modelacion', title: 'Introducción a la modelación mediante funciones', objective: 'Relacionar parámetros de una función con su gráfica y sus valores.', explain: ['Una función describe una regla: a cada día x le corresponde un nivel y. Constante, lineal y cuadrática son tres familias.', 'En y = ax² + bx + c, cambiar a, b o c transforma la gráfica. Esta parte es de profundización y es opcional.'], station: 'Centro de modelación (opcional)', level: 'profundización' },
];

export const topicById = (id: string) => TOPICS.find((t) => t.id === id);

/* ------------------------------ Datos derivados ------------------------------ */
const OFF = computeStats(OFFICIAL_CM);

/** Lectura: ¿qué día tuvo el nivel más alto? (respuesta derivada de los datos) */
export const LECTURA = { question: '¿Qué día se registró el nivel más alto? Toca ese punto en la gráfica.', answer: OFF.maxIdx[0] };
export const checkLectura = (i: number) => i === LECTURA.answer;

/** Plano: punto objetivo (índice de día y nivel en cm) tomado de los datos. */
export const PLANO = { day: 3, cm: OFFICIAL_CM[3] };
/** Ajusta un clic al día entero más cercano y al nivel con paso de 0,1 m. */
export const snapPoint = (dayF: number, cmF: number) => ({ day: Math.min(6, Math.max(0, Math.round(dayF))), cm: Math.round(cmF / 10) * 10 });
export const checkPlano = (p: { day: number; cm: number }) => p.day === PLANO.day && p.cm === PLANO.cm;

/** Gráficas: se muestra una gráfica con UN punto mal ubicado respecto de la tabla; hay que encontrarlo. */
export const GRAFICA_ERR = { idx: 4, shift: -60 };
export const wrongGraph = (): number[] => OFFICIAL_CM.map((v, i) => (i === GRAFICA_ERR.idx ? v + GRAFICA_ERR.shift : v));
export const checkGrafica = (i: number) => i === GRAFICA_ERR.idx;

/** Variaciones: otra semana simulada (con una variación nula) para clasificar los seis tramos. */
export const PRACTICE_SERIES: readonly number[] = [250, 290, 290, 260, 260, 310, 340];
export const expectedClasses = (levels: readonly number[] = PRACTICE_SERIES): Trend[] => variations(levels).map(trendOf);
export const checkClasses = (given: (Trend | null)[], levels: readonly number[] = PRACTICE_SERIES) => expectedClasses(levels).every((t, i) => given[i] === t);

/** Extremos: rango de la semana (en cm). */
export const RANGO = { cm: OFF.range, question: 'Calcula el rango del nivel del agua de la semana (máximo − mínimo), en metros.' };
export const checkRango = (text: string) => { const v = parseMetersToCm(text); return Number.isFinite(v) && Math.abs(v - RANGO.cm) < 1; };

/** Tasa: tasa media entre Miércoles (2) y Viernes (4), en m/día. */
export const TASA = { i: 2, j: 4, mPerDay: meanRate(OFFICIAL_CM, 2, 4) / 100 };
const num = (t: string) => Number(t.replace(',', '.').trim());
export const checkTasa = (text: string) => { const v = num(text); return text.trim() !== '' && Number.isFinite(v) && Math.abs(v - TASA.mPerDay) < 0.005; };

/** Argumentación: evidencia que respalda «el nivel subió entre el lunes y el miércoles». */
export const ARG = { claim: 'El nivel del agua subió entre el lunes y el miércoles.', needs: [0, 2], allowed: [0, 1, 2] };
export function checkArg(sel: number[]): 'ok' | 'falta' | 'sobra' {
  if (!ARG.needs.every((i) => sel.includes(i))) return 'falta';
  return sel.every((i) => ARG.allowed.includes(i)) ? 'ok' : 'sobra';
}

/** Modelación: valor de y = 0,3x + 2 en x = 5 (se evalúa con evalQ). */
export const MODELO = { q: EX_LINEAR as Quad, x: 5, answer: r2(evalQ(EX_LINEAR, 5)) };
export const checkModelo = (text: string) => { const v = num(text); return text.trim() !== '' && Number.isFinite(v) && Math.abs(v - MODELO.answer) < 0.005; };

/** Características de una función a partir de SUS parámetros (nunca texto fijo). */
export function describeQuad(q: Quad): string[] {
  const k = kindOf(q);
  const out: string[] = [];
  const fmt = (v: number) => String(r2(v)).replace('.', ',');
  if (k === 'constante') out.push(`Función constante: y = ${fmt(q.c)} para todo x. La tasa de cambio es 0 m/día: el nivel no varía.`);
  else if (k === 'lineal') {
    out.push(`Función lineal: y = ${fmt(q.b)}x + ${fmt(q.c)}. La pendiente ${fmt(q.b)} es la tasa de cambio: el nivel ${q.b > 0 ? 'aumenta' : 'disminuye'} ${fmt(Math.abs(q.b))} m por día, siempre igual.`);
    out.push(`Corta el eje vertical en ${fmt(q.c)} m (nivel en x = 0).`);
  } else {
    const xv = -q.b / (2 * q.a);
    out.push(`Función cuadrática: y = ${fmt(q.a)}x² + ${fmt(q.b)}x + ${fmt(q.c)}. Abre hacia ${concavity(q) === 'abajo' ? 'abajo (tiene un máximo)' : 'arriba (tiene un mínimo)'}.`);
    out.push(`Vértice en x = ${fmt(xv)}, y = ${fmt(evalQ(q, xv))} m${xv < 0 || xv > 6 ? ' (fuera de los 7 días mostrados)' : ''}. A los lados del vértice la tasa de cambio cambia de signo.`);
  }
  out.push(`Valores: x = 0 → ${fmt(evalQ(q, 0))} m · x = 3 → ${fmt(evalQ(q, 3))} m · x = 6 → ${fmt(evalQ(q, 6))} m.`);
  return out;
}

/* ------------------------------ Biblioteca nativa ------------------------------ */
/** Ordenar: los registros desordenados deben quedar en orden cronológico. */
export const ORDEN_SHUFFLE = [4, 1, 6, 0, 3, 5, 2];
export const checkOrden = (order: number[]) => order.every((d, i) => d === i);
/** Relacionar: cada tramo con su variación (calculada). */
export const relacionar = (levels: readonly number[] = OFFICIAL_CM) => variations(levels).slice(0, 4).map((v, i) => ({ interval: `${DAYS[i]} → ${DAYS[i + 1]}`, cm: v }));
/** Completar: máximo y día del máximo. */
export const COMPLETAR = { maxDay: DAYS[OFF.maxIdx[0]], maxCm: OFF.max };
export const checkCompletar = (day: string, text: string) => day === COMPLETAR.maxDay && Number.isFinite(parseMetersToCm(text)) && Math.abs(parseMetersToCm(text) - COMPLETAR.maxCm) < 1;

/** Recursos externos REALES y verificables por URL; todos requieren internet y ninguno es necesario para la expedición. */
export const EXTERNAL: { name: string; url: string; why: string }[] = [
  { name: 'PhET · Pendiente e intersección', url: 'https://phet.colorado.edu/es/simulations/graphing-slope-intercept', why: 'Explorar y = mx + b con pendiente e intersección.' },
  { name: 'PhET · Funciones cuadráticas', url: 'https://phet.colorado.edu/es/simulations/graphing-quadratics', why: 'Comparar parámetros de y = ax² + bx + c.' },
  { name: 'GeoGebra · Calculadora gráfica', url: 'https://www.geogebra.org/graphing', why: 'Graficar tus propias funciones.' },
];
