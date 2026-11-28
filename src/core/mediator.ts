/**
 * V4 · SINU-01 como mediador pedagógico: ayuda ESCALONADA y adaptada a las dificultades observadas.
 *   Etapa 1 · orientación mediante preguntas  →  Etapa 2 · pista conceptual  →  Etapa 3 · ejemplo guiado DISTINTO del ejercicio actual.
 * Nunca entrega la respuesta en el primer intento: el ejemplo guiado solo se ofrece después de haber intentado al menos una vez.
 * Conserva el sistema de voz/subtítulos existente (say → voice.say).
 */
import { getState, patchS7, say } from './state';
import { LEVEL_BY_ID, tasksOf, type LevelId, type S7Progress } from '../data/station7';

export interface HelpPack { questions: { tag?: string; text: string }[]; concept: string; example: string }
export type HelpId = LevelId | 'tracer';

export const HELP: Record<HelpId, HelpPack> = {
  l1: {
    questions: [
      { tag: 'tasa-vs-valor', text: '¿Cambia la altura entre el día A y el día B? Si no cambia, ¿cuánto vale la resta final − inicial?' },
      { tag: 'parametro', text: '¿Qué regulador mueve el riel hacia arriba o abajo sin inclinarlo?' },
    ],
    concept: 'Función constante: h(x) = c. Todos los días tienen la misma altura, así que la variación es 0 y la tasa de variación (variación ÷ días) también es 0. Cambiar c solo traslada el riel.',
    example: 'Ejemplo guiado distinto: un riel plano a 1,80 m. Entre el día 1 y el día 4 la variación es 1,80 − 1,80 = 0 m y pasaron 3 días: 0 ÷ 3 = 0 m/día. Ahora aplícalo a tu riel.',
  },
  l2: {
    questions: [
      { tag: 'tiempo', text: 'Mira la tabla: ¿cuánto cambia la altura de una fila a la siguiente? ¿Es siempre lo mismo?' },
      { tag: 'signo', text: 'Si el riel baja, ¿la pendiente debe ser positiva o negativa?' },
      { tag: 'parametro', text: '¿Qué número de la fórmula es la altura en el día 0 y cuál es lo que cambia por día?' },
    ],
    concept: 'En h(x) = m·x + c, m es la pendiente (cambio de altura por día, igual en todo el dominio) y c es la altura en el día 0. En la tabla, cada fila suma m; en la gráfica, m es qué tan inclinado está el riel; en la fórmula, m multiplica a x.',
    example: 'Ejemplo guiado distinto: g(x) = 0,50x + 1,00. Tabla: 1,00; 1,50; 2,00… cada día suma 0,50. Para saber cuándo g vale 3,00 resuelve 0,50x + 1,00 = 3,00 → x = 4. Haz lo mismo con tu riel.',
  },
  l3: {
    questions: [
      { tag: 'interpolacion', text: '¿En qué días hay registros? ¿Alguien midió el nivel en el día 1,5?' },
      { tag: 'tasa-vs-valor', text: '¿Qué dos registros usarías para la tasa media de un tramo y cómo se calcula?' },
      { tag: 'signo', text: 'Compara dos registros consecutivos: ¿el segundo es mayor o menor? Eso te dice si el tramo sube o baja.' },
    ],
    concept: 'Los datos son siete registros en días enteros. El riel une registros consecutivos con segmentos rectos: lo que hay entre ellos es una interpolación (estimación), no un registro. La tasa media de un tramo = variación ÷ días.',
    example: 'Ejemplo guiado distinto: si el día 2 hay 1,0 m y el día 3 hay 2,0 m, la estimación del día 2,5 es el punto medio: 1,5 m. Es interpolación: nadie midió ese valor.',
  },
  l4: {
    questions: [
      { tag: 'concavidad', text: '¿El signo de a dice hacia dónde abre la curva? Prueba a > 0 y a < 0 y observa.' },
      { tag: 'pendiente-inst', text: '¿Qué diferencia hay entre «cuánto cambió en un intervalo» y «qué inclinación tiene la curva exactamente en un punto»?' },
      { tag: 'simetria', text: 'Si el eje de simetría es x = 3, ¿qué día es el «espejo» del día 1?' },
      { tag: 'vertice', text: '¿Dónde cambia la curva de subir a bajar? Ese punto es el vértice: x = −b ÷ (2a).' },
    ],
    concept: 'h(x) = a·x² + b·x + c. a decide la concavidad (a < 0 abre hacia abajo y hay máximo; a > 0, mínimo). El vértice está en x = −b ÷ (2a) y por ahí pasa el eje de simetría. La TASA MEDIA de un intervalo es la pendiente de la secante; la PENDIENTE INSTANTÁNEA en un punto es h′(x) = 2a·x + b (la tangente). En el vértice h′ = 0, pero las tasas medias de los intervalos vecinos no son cero.',
    example: 'Ejemplo guiado distinto: p(x) = −0,20x² + 1,20x + 1,00. Vértice: x = −1,20 ÷ (2·(−0,20)) = 3 y p(3) = 2,80. Tasa media en [2;3]: (2,80 − 2,60) ÷ 1 = +0,20; en [3;4]: (2,60 − 2,80) ÷ 1 = −0,20. Pendiente instantánea en el vértice: p′(3) = −0,40·3 + 1,20 = 0.',
  },
  l5: {
    questions: [
      { tag: 'modelo', text: '¿En qué días está más lejos tu modelo de los registros? ¿Qué parámetro podría acercarlo?' },
      { tag: 'extrapolacion', text: '¿El día que consultas está dentro o fuera de los días con registros (0 a 6)?' },
      { tag: 'limites', text: '¿Qué tendrías que saber del río REAL (no simulado) para confiar en una predicción?' },
    ],
    concept: 'Error por día = modelo − dato. El error absoluto medio (EAM) es el promedio de los errores sin signo. Describir usa los datos; interpolar estima entre registros; extrapolar sale del dominio y es más arriesgado. Un modelo con más parámetros no es mejor por ese solo hecho.',
    example: 'Ejemplo guiado distinto: datos 1; 2; 2 en los días 0, 1, 2 y el modelo m(x) = 0,5x + 1,2 da 1,2; 1,7; 2,2. Errores (modelo − dato): +0,2; −0,3; +0,2. EAM = (0,2 + 0,3 + 0,2) ÷ 3 ≈ 0,23 m.',
  },
  tracer: {
    questions: [
      { tag: 'tiempo', text: '¿Qué te dice el día en pantalla: lo rápido que vas o dónde estás en el riel?' },
      { tag: 'tasa-vs-valor', text: '¿Cuánto cambió la altura entre A y B y cuántos días pasaron? ¿Qué operación las relaciona?' },
    ],
    concept: 'La vagoneta es un lápiz: su posición horizontal es el día y su altura es el nivel. La tasa media entre A y B es (altura B − altura A) ÷ (día B − día A). Distancia recorrida, velocidad y día son cosas distintas.',
    example: 'Ejemplo guiado distinto: una vagoneta pasa del día 1 (2,0 m) al día 3 (3,0 m). Variación +1,0 m en 2 días: tasa media +0,5 m/día. No significa que cada día subiera exactamente 0,5.',
  },
};

/** Explicaciones breves sobre las relaciones entre tablas, gráficas, fórmulas, pendientes y parámetros. */
export const RELATIONS: string[] = [
  'La tabla, la gráfica, la fórmula y el riel son cuatro formas de mostrar lo mismo: si cambias uno, cambian los demás.',
  'En la tabla, la pendiente aparece como lo que se suma de una fila a la siguiente; en la gráfica, como la inclinación del riel.',
  'El parámetro c es la altura del día 0: sube o baja todo el riel sin cambiar su inclinación.',
  'El parámetro b controla la inclinación inicial; en una recta es la pendiente. El parámetro a curva el riel: su signo decide si abre hacia arriba o hacia abajo.',
];

const TAG_NOTE: Record<string, string> = {
  signo: 'Recuerda: si la altura sube, la variación es positiva; si baja, es negativa.',
  tiempo: 'Ojo: el día lo marca la posición de la vagoneta en el riel, no la velocidad ni la distancia que lleva recorrida.',
  'tasa-vs-valor': 'No confundas la altura (en metros) con la tasa de variación (en metros por día), ni la variación total con la tasa media.',
  'pendiente-inst': 'La tasa media es de un intervalo; la pendiente instantánea es de un punto. No se calculan igual ni significan lo mismo.',
  interpolacion: 'Entre dos registros solo hay estimaciones: se rotulan como interpolación y no cuentan como datos.',
  extrapolacion: 'Fuera de los días con registros, un modelo solo extrapola: puede ser muy distinto de lo que ocurriría de verdad.',
  parametro: 'Cada parámetro tiene un efecto distinto: cámbialos de a uno y observa qué cambia en la tabla.',
  concavidad: 'El signo de a decide la concavidad.',
  vertice: 'El vértice está en x = −b ÷ (2a).',
  simetria: 'Los puntos simétricos están a la misma distancia del eje, a lados opuestos.',
  modelo: 'Compara el error de cada día antes de cambiar parámetros.',
  limites: 'Que un modelo se parezca a los siete registros no prueba que sirva para el río real.',
};

function levelAttempts(s: S7Progress, id: HelpId): number {
  if (id === 'tracer') return Object.keys(getState().progress.tracer).length;
  return tasksOf(id).reduce((a, t) => a + (s.task[t.id]?.attempts ?? 0), 0) + (s.pred[id]?.contrasted ? 1 : 0);
}
/** Etiqueta de dificultad más frecuente del nivel (para adaptar la pregunta o el refuerzo). */
export function topDifficulty(s: S7Progress, id: HelpId): string | null {
  const e = s.errors[id];
  if (!e) return null;
  const top = Object.entries(e).sort((a, b) => b[1] - a[1])[0];
  return top ? top[0] : null;
}

export interface HelpReply { stage: 1 | 2 | 3; text: string; blocked?: boolean }
/** Calcula la siguiente ayuda SIN registrarla (función pura; también la usan las pruebas). */
export function nextHelp(id: HelpId, s: S7Progress): HelpReply {
  const pack = HELP[id];
  const cur = s.help[id] ?? 0;
  const tag = topDifficulty(s, id);
  if (cur === 0) {
    const q = (tag && pack.questions.find((x) => x.tag === tag)) || pack.questions[0];
    return { stage: 1, text: `Pensemos juntos: ${q.text}` };
  }
  if (cur === 1) return { stage: 2, text: `${pack.concept}${tag && TAG_NOTE[tag] ? ' ' + TAG_NOTE[tag] : ''}` };
  if (levelAttempts(s, id) === 0) {
    return { stage: 2, blocked: true, text: 'Antes del ejemplo guiado, haz un intento con tus propias ideas: prueba, observa y vuelve a pedirme ayuda. Así el ejemplo te servirá más.' };
  }
  return { stage: 3, text: pack.example };
}
/** Pide ayuda: registra la etapa alcanzada y SINU-01 la dice (subtítulos + voz). */
export function requestHelp(id: HelpId): HelpReply {
  const s7 = getState().progress.s7;
  const r = nextHelp(id, s7);
  if (!r.blocked) patchS7((s) => ({ ...s, help: { ...s.help, [id]: Math.max(s.help[id] ?? 0, r.stage) } }));
  say(r.text, { topic: 'help', priority: 3, force: true, key: `help:${id}:${r.stage}:${Date.now()}`, speaker: 'SINU-01' });
  void LEVEL_BY_ID;
  return r;
}
let relIdx = 0;
/** SINU-01 enlaza lo que acaba de hacer el estudiante con una relación tabla–gráfica–fórmula (sin repetir en seguida). */
export function sayRelation(key: string) {
  const text = RELATIONS[relIdx++ % RELATIONS.length];
  say(text, { topic: 's7-relation', key: 'rel:' + key, cooldown: 45000, priority: 1 });
}
