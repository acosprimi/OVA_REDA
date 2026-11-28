/**
 * V4 · Estación 7 · Centro de modelación matemática.
 *
 * Definición de los cinco desafíos progresivos (función constante, lineal, por tramos, cuadrática
 * y modelación crítica) con el ciclo pedagógico Predecir → Observar → Explicar → Aplicar.
 *
 * Reglas didácticas codificadas aquí:
 *  - los siete registros del río son SIMULADOS y permanecen inmutables;
 *  - los valores intermedios de la representación por tramos son interpolaciones, no registros;
 *  - la tasa media pertenece a un intervalo; la pendiente instantánea, a un punto;
 *  - un modelo con más parámetros NO es necesariamente mejor: se compara por errores.
 */
import { OFFICIAL_CM } from './riverData';
import {
  evalFn, extremaOnDomain, fitLinear, fitQuadratic, meanAbsError, perDayErrors, sampleFn, vertex,
  type FnParams,
} from './functions';

/** Registros simulados del río en METROS (derivados de los centímetros enteros oficiales). */
export const RIVER_M: readonly number[] = OFFICIAL_CM.map((cm) => cm / 100);
export const DOMAIN: [number, number] = [0, 6];

export const L2_DEFAULT: FnParams = { kind: 'lineal', a: 0, b: 0.3, c: 2.0 };
export const L4_DEFAULT: FnParams = { kind: 'cuadratica', a: -0.1, b: 0.6, c: 2.0 };

/** Rangos seguros de los coeficientes para la geometría del escenario (evitan rieles absurdos). */
export const RANGES = {
  h0: { min: 1.5, max: 4.0, step: 0.1 }, // altura inicial (constante y lineal)
  slope: { min: -0.6, max: 0.6, step: 0.05 }, // pendiente lineal
  a: { min: -0.3, max: 0.0, step: 0.05 }, // coeficiente cuadrático (0 incluido: caso degenerado)
  b: { min: 0.0, max: 1.2, step: 0.05 },
  c: { min: 1.5, max: 3.0, step: 0.1 },
};

/* ------------------------------ Ciclo pedagógico ------------------------------ */

export type PredKind = 'choice' | 'number';

export interface Challenge {
  id: string;
  title: string;
  /** 1 · PREDECIR: se registra antes de mostrar cualquier resultado (se permite fallar). */
  predict: { q: string; kind: PredKind; options?: string[]; correct?: number; answer?: number; tol?: number; unit?: string };
  /** 2 · OBSERVAR: qué debe ejecutar/mirar el estudiante para contrastar su predicción. */
  observe: string;
  /** 3 · EXPLICAR: pregunta abierta (no se califica automáticamente). */
  explain?: string;
  /** 4 · APLICAR: tarea de transferencia comprobable. */
  apply?: { q: string; kind: PredKind; options?: string[]; correct?: number; answer?: number; tol?: number; unit?: string };
  /** Retroalimentación que se revela SOLO después de observar. */
  feedback: string;
}

export interface LevelDef {
  id: 'n1' | 'n2' | 'n3' | 'n4' | 'n5';
  num: number;
  name: string;
  short: string;
  intro: string;
  challenges: Challenge[];
}

export const S7_LEVELS: LevelDef[] = [
  {
    id: 'n1',
    num: 1,
    name: 'Función constante',
    short: 'Recorrido plano',
    intro: 'Construye un recorrido completamente plano y explica por qué su tasa de variación es cero en cualquier intervalo. Puedes modificar la altura inicial con la rueda reguladora.',
    challenges: [
      {
        id: 'n1_c1',
        title: 'La tasa de un recorrido plano',
        predict: { q: 'Con el recorrido plano a 2,50 m, ¿cuánto vale la tasa media entre los días 1 y 5?', kind: 'choice', correct: 1, options: ['+0,50 m/día', '0 m/día', '−2,50 m/día'] },
        observe: 'Pulsa «Recorrer riel»: la vagoneta avanza sin subir ni bajar. Revisa la tabla (todos los días marcan lo mismo) y la tasa del intervalo [1, 5] en el panel.',
        explain: '¿Por qué la tasa de variación es 0 sin importar qué par de días elijas? Escríbelo con tus palabras.',
        feedback: 'En un recorrido constante la altura final y la inicial son iguales: variación = 0, y 0 ÷ días = 0 m/día para CUALQUIER intervalo. La gráfica es una recta horizontal.',
      },
      {
        id: 'n1_c2',
        title: 'Construir a la altura pedida',
        predict: { q: 'Si subes la altura inicial de 2,50 m a 3,20 m, ¿qué pasa con la tasa de variación?', kind: 'choice', correct: 2, options: ['Aumenta a +0,70 m/día', 'Disminuye', 'Sigue siendo 0 m/día'] },
        observe: 'Gira la rueda de altura inicial hasta 3,20 m. El riel, la gráfica, la tabla y la fórmula se actualizan juntos. Recorre el riel de nuevo.',
        apply: { q: 'Deja el recorrido plano exactamente a 3,20 m y compruébalo.', kind: 'number', answer: 3.2, tol: 0.001 },
        feedback: 'Cambiar la altura inicial (c) traslada todo el recorrido arriba o abajo, pero no crea variación: la pendiente y la tasa siguen siendo 0. h(x) = c describe una función constante.',
      },
    ],
  },
  {
    id: 'n2',
    num: 2,
    name: 'Función lineal (afín)',
    short: 'Pendiente y altura inicial',
    intro: 'El riel de referencia sube según h(x) = 0,30x + 2,00 durante los días 0 a 6 (valores: 2,00; 2,30; 2,60; 2,90; 3,20; 3,50; 3,80 m). Modifica la pendiente y la altura inicial con los reguladores y observa cómo responden el riel, la gráfica, la tabla y la fórmula al tiempo.',
    challenges: [
      {
        id: 'n2_c1',
        title: 'Predecir con la fórmula',
        predict: { q: 'Con h(x) = 0,30x + 2,00, ¿qué altura marcará el día 6?', kind: 'number', answer: 3.8, tol: 0.001, unit: 'm' },
        observe: 'Recorre el riel y compara la lectura final con tu predicción. La tabla se completa día a día: 2,00; 2,30; 2,60; 2,90; 3,20; 3,50; 3,80 m.',
        feedback: 'h(6) = 0,30·6 + 2,00 = 3,80 m. Cada día suma exactamente 0,30 m: esa es la pendiente b, y también la tasa media de cualquier intervalo de una función lineal.',
      },
      {
        id: 'n2_c2',
        title: 'Desafío inverso: de la descripción a la función',
        predict: { q: '«El nivel comienza en 2,20 m y sube 0,40 m por día.» ¿Qué pendiente b tiene esa función?', kind: 'number', answer: 0.4, tol: 0.001, unit: 'm/día' },
        observe: 'Constrúyela: gira el regulador de altura inicial hasta 2,20 m y el de pendiente hasta 0,40 m/día. La fórmula debe quedar h(x) = 0,40x + 2,20.',
        apply: { q: 'Comprueba tu construcción (altura inicial 2,20 m, pendiente +0,40 m/día).', kind: 'number', answer: 0.4, tol: 0.001 },
        feedback: '«Sube 0,40 m por día» ES la pendiente (b = +0,40); «comienza en 2,20 m» ES la altura inicial (c = 2,20). Leer una descripción y escribir la función es el camino inverso de leer la fórmula.',
      },
      {
        id: 'n2_c3',
        title: 'Desafío inverso: descenso',
        predict: { q: '«Desde 3,80 m, el nivel baja 0,20 m por día.» ¿Qué signo tiene la pendiente?', kind: 'choice', correct: 0, options: ['Negativo: b = −0,20', 'Positivo: b = +0,20', 'Cero: es constante'] },
        observe: 'Construye el descenso: altura inicial 3,80 m y pendiente −0,20 m/día. Recorre el riel: ahora la vagoneta baja de manera uniforme.',
        apply: { q: '¿Cuánto marca el día 6 en tu descenso? (3,80 − 0,20·6)', kind: 'number', answer: 2.6, tol: 0.001, unit: 'm' },
        feedback: 'b = −0,20: la gráfica es decreciente en todo el dominio y la tasa media de cualquier intervalo es −0,20 m/día. h(6) = 3,80 − 1,20 = 2,60 m.',
      },
    ],
  },
  {
    id: 'n3',
    num: 3,
    name: 'Representación por tramos',
    short: 'Los siete registros del río',
    intro: 'Los siete registros SIMULADOS del río Sinú (2,4; 2,8; 3,3; 3,0; 3,6; 3,2; 2,7 m) se representan uniéndolos con segmentos rectos. Selecciona intervalos y calcula sus tasas; recuerda: los valores intermedios son interpolaciones, no registros adicionales.',
    challenges: [
      {
        id: 'n3_c1',
        title: '¿Registro o interpolación?',
        predict: { q: 'La gráfica marca 3,05 m en el día 2,5 (entre los registros 3,3 y 3,0). ¿Qué es ese valor?', kind: 'choice', correct: 1, options: ['Un octavo registro medido por la estación', 'Una interpolación: se lee sobre el segmento entre dos registros', 'Un error de la gráfica'] },
        observe: 'Toca el punto medio del tramo Mié→Jue en la gráfica: el cursor muestra 3,05 m, exactamente sobre el segmento. La tabla sigue teniendo solo siete registros.',
        explain: '¿Por qué unir puntos con segmentos no agrega información nueva sobre el río?',
        feedback: 'Solo hay siete registros. 3,05 m es una INTERPOLACIÓN: el valor que cae sobre el segmento que une (Mié, 3,3) con (Jue, 3,0). Sirve para leer entre datos, no es una medición adicional.',
      },
      {
        id: 'n3_c2',
        title: 'Tasas por tramo',
        predict: { q: '¿En qué intervalo el nivel subió más rápido?', kind: 'choice', correct: 2, options: ['Lun→Mar (+0,40 m/día)', 'Jue→Vie (+0,60 m/día)', 'Mar→Mié (+0,50 m/día)'] },
        observe: 'Selecciona cada intervalo en la gráfica: el panel muestra su tasa (variación ÷ 1 día). Recórrerlos con la vagoneta ilumina el tramo correspondiente.',
        apply: { q: 'Tasa media del intervalo Vie→Sáb (3,2 − 3,6 en 1 día):', kind: 'number', answer: -0.4, tol: 0.001, unit: 'm/día' },
        feedback: 'Tasas por tramo: +0,40; +0,50; −0,30; +0,60; −0,40; −0,50 m/día. Cada una describe SOLO su intervalo: el mayor ascenso es Jue→Vie (+0,60) y el mayor descenso Sáb→Dom (−0,50).',
      },
      {
        id: 'n3_c3',
        title: 'Interpolar con cuidado',
        predict: { q: 'Entre Vie (3,2 m) y Sáb (2,7 m), ¿cuánto marca el segmento en el día 5,5?', kind: 'number', answer: 2.95, tol: 0.001, unit: 'm' },
        observe: 'Mueve el cursor al día 5,5: la lectura 2,95 m cae a mitad del descenso. Es el punto medio del segmento, no un dato del río.',
        feedback: 'Interpolación lineal: 3,2 + (2,7 − 3,2)·0,5 = 2,95 m. Entre dos registros el segmento supone un cambio uniforme; es una representación, no una promesa sobre lo que hizo el río ese día.',
      },
    ],
  },
  {
    id: 'n4',
    num: 4,
    name: 'Función cuadrática',
    short: 'Vértice, simetría y pendientes',
    intro: 'El riel de referencia sigue h(x) = −0,10x² + 0,60x + 2,00 (días 0 a 6; valores: 2,00; 2,50; 2,80; 2,90; 2,80; 2,50; 2,00 m). Tasas medias consecutivas: +0,50; +0,30; +0,10; −0,10; −0,30; −0,50 m/día. Vértice: (3; 2,90). Modifica a, b y c de forma independiente dentro de rangos seguros.',
    challenges: [
      {
        id: 'n4_c1',
        title: 'Concavidad y máximo',
        predict: { q: 'Con a = −0,10 la curva abre hacia abajo. ¿Dónde está el máximo del dominio [0, 6]?', kind: 'choice', correct: 1, options: ['En el día 0 o en el día 6', 'En el vértice (día 3)', 'No tiene máximo'] },
        observe: 'Recorre el riel: la vagoneta sube hasta el día 3 (2,90 m) y luego baja. El panel marca el vértice (3; 2,90) y los extremos del dominio (2,00 m).',
        feedback: 'Con a < 0 el vértice es el punto más alto: máximo (3; 2,90) dentro del dominio; los mínimos están en los extremos x = 0 y x = 6 (2,00 m). Si a fuera positivo, la curva abriría hacia arriba y el vértice sería un mínimo.',
      },
      {
        id: 'n4_c2',
        title: 'Simetría alrededor del vértice',
        predict: { q: 'h(2) = 2,80 m. Por simetría, ¿cuánto vale h(4)?', kind: 'number', answer: 2.8, tol: 0.001, unit: 'm' },
        observe: 'Activa el espejo de simetría: los pares de días equidistantes del eje x = 3 (1↔5, 2↔4, 0↔6) se iluminan a la misma altura.',
        apply: { q: '¿Qué día es el compañero simétrico del día 1 respecto al eje x = 3?', kind: 'number', answer: 5, tol: 0.001 },
        feedback: 'La parábola es simétrica respecto a x = −b/(2a) = 3: h(3−d) = h(3+d). Por eso h(4) = h(2) = 2,80 m y h(5) = h(1) = 2,50 m.',
      },
      {
        id: 'n4_c3',
        title: 'Crecimiento, decrecimiento y pendientes que varían',
        predict: { q: '¿En qué intervalo la tasa media es +0,10 m/día?', kind: 'choice', correct: 2, options: ['[1, 2]', '[3, 4]', '[2, 3]'] },
        observe: 'Mira las tasas medias por intervalo: +0,50; +0,30; +0,10; −0,10; −0,30; −0,50. Crece hasta el vértice (día 3) y luego decrece: las pendientes se acercan a 0 y cambian de signo.',
        explain: 'Las tasas medias bajan de a poco (+0,50 → +0,10) en vez de ser iguales como en la función lineal. ¿Qué dice eso de la forma de la curva?',
        feedback: 'En una cuadrática la pendiente cambia en cada punto: la función es creciente en [0, 3] y decreciente en [3, 6], con tasas medias que disminuyen 0,20 m/día por intervalo (eso es 2a).',
      },
      {
        id: 'n4_c4',
        title: 'Tasa media ≠ pendiente instantánea',
        predict: { q: 'En el vértice (día 3) la pendiente instantánea es 0. ¿Cuánto valen las tasas medias de [2,3] y [3,4]?', kind: 'choice', correct: 0, options: ['+0,10 y −0,10 m/día (ninguna es 0)', '0 y 0 m/día', '+0,50 y −0,50 m/día'] },
        observe: 'Compara en el panel: tasa media de [2,3] = +0,10; tasa de [3,4] = −0,10; pendiente instantánea en x = 3 (tangente) = 0. La tangente dibujada en el vértice es horizontal.',
        explain: '¿Por qué un intervalo pegado al vértice puede tener tasa positiva si en el vértice la pendiente es 0?',
        feedback: 'La tasa media reparte el cambio de TODO el intervalo: [2,3] sube en promedio +0,10 m/día aunque termine plano. La pendiente instantánea describe un único punto: en el vértice la tangente es horizontal (0). Nunca presentes una tasa de intervalo como la pendiente exacta de un punto.',
      },
    ],
  },
  {
    id: 'n5',
    num: 5,
    name: 'Modelación e interpretación crítica',
    short: 'Modelos, errores y límites',
    intro: 'Superpón los registros simulados del río y modelos lineales o cuadráticos. Ajusta los parámetros a mano o calcula el ajuste de referencia por mínimos cuadrados, compara errores por día y discute qué puede (y qué no puede) predecir un modelo.',
    challenges: [
      {
        id: 'n5_c1',
        title: 'Ajustar y medir errores',
        predict: { q: '¿Qué modelo crees que tendrá menor error absoluto medio (MAE) con estos datos: uno lineal o uno cuadrático?', kind: 'choice', correct: 2, options: ['El lineal, siempre', 'El cuadrático, siempre', 'Depende de los datos: hay que calcularlo'] },
        observe: 'Pulsa «Ajuste de referencia (mínimos cuadrados)» en cada modelo: el panel fija los parámetros óptimos y muestra los errores por día y el MAE. Los cálculos son verificables: la suma de residuos ponderada por 1, x y x² es ≈ 0.',
        explain: 'El modelo cuadrático usa tres parámetros y el lineal dos. ¿El MAE más bajo del cuadrático garantiza que sea mejor modelo para el río? ¿Por qué?',
        feedback: 'Con estos siete puntos, el ajuste cuadrático reproduce casi exactamente la semana simulada (MAE ≈ 0) y el lineal deja errores grandes (los datos suben y bajan; una recta no puede). Pero eso describe ESTOS datos: más parámetros facilitan el ajuste, no garantizan mejores predicciones.',
      },
      {
        id: 'n5_c2',
        title: 'Descripción, interpolación, extrapolación',
        predict: { q: 'Usar el modelo para estimar el nivel en el día 3,5 (entre registros) es…', kind: 'choice', correct: 1, options: ['Descripción', 'Interpolación', 'Extrapolación'] },
        observe: 'Clasifica las tres tarjetas del panel: leer los registros medidos (describir), estimar entre datos (interpolar) y proyectar el día 9 (extrapolar). Cada tarjeta revela su categoría al comprobarla.',
        apply: { q: 'El modelo cuadrático extrapolado da h(9) = −0,10·81 + 0,60·9 + 2,00 = −0,60 m. ¿Qué problema tiene ese resultado para un nivel de agua?', kind: 'choice', correct: 0, options: ['Es negativo: fuera del dominio de los datos el modelo pierde sentido físico', 'Ninguno: los modelos siempre aciertan fuera de los datos', 'Solo falta redondearlo'] },
        feedback: 'Describir resume lo medido; interpolar estima DENTRO del rango de los datos; extrapolar proyecta MÁS ALLÁ, donde el modelo ya no está respaldado: h(9) = −0,60 m es un nivel imposible y muestra el riesgo de confiar en la fórmula fuera de su dominio.',
      },
      {
        id: 'n5_c3',
        title: '¿Qué haría falta para predecir el río real?',
        predict: { q: 'Para formular predicciones serias sobre el río Sinú real, ¿qué información adicional se necesitaría?', kind: 'choice', correct: 3, options: ['Solo más decimales en los mismos siete datos', 'Únicamente una fórmula más compleja', 'Nada: la simulación basta', 'Series largas de mediciones reales, lluvias, temporada y contexto de la cuenca'] },
        observe: 'Marca en el panel la lista de información adicional y compara: sin datos reales y contexto, cualquier predicción es solo un ejercicio con números simulados.',
        explain: 'Escribe qué le dirías a alguien que cree que esta gráfica permite predecir el nivel real del río la próxima semana.',
        feedback: 'Los datos son simulados; los segmentos intermedios, interpolaciones; y los modelos, simplificaciones. Predecir el río real exige mediciones reales prolongadas, registro de lluvias, estacionalidad y validación: la matemática organiza la evidencia, no la reemplaza.',
      },
    ],
  },
];

/* ------------------------------ Comprobadores puros (3D y modo accesible 2D comparten esto) ------------------------------ */

export const round2 = (v: number) => Math.round(v * 100) / 100;

/** ¿Los parámetros construidos coinciden con el objetivo (tolerancia de un paso de regulador)? */
export function paramsMatch(p: FnParams, target: { b?: number; c?: number; a?: number }, tol = 0.001): boolean {
  if (target.b !== undefined && Math.abs(p.b - target.b) > tol) return false;
  if (target.c !== undefined && Math.abs(p.c - target.c) > tol) return false;
  if (target.a !== undefined && Math.abs(p.a - target.a) > tol) return false;
  return true;
}

/** Valores de referencia del nivel 2 (días 0..6). */
export const l2Values = (p: FnParams = L2_DEFAULT): number[] => sampleFn(p, 0, 6).map((q) => q.y);

/** Valores de referencia del nivel 4 (días 0..6): 2,00; 2,50; 2,80; 2,90; 2,80; 2,50; 2,00 m. */
export const l4Values = (p: FnParams = L4_DEFAULT): number[] => sampleFn(p, 0, 6).map((q) => q.y);

/** Tasas medias consecutivas del nivel 4 (m/día). */
export function l4Rates(p: FnParams = L4_DEFAULT): number[] {
  const ys = sampleFn(p, 0, 6).map((q) => q.y);
  return ys.slice(1).map((y, i) => y - ys[i]);
}

/** Resultado completo de comparar un modelo con los registros simulados. */
export function compareModel(p: FnParams, data: readonly number[] = RIVER_M) {
  const model = sampleFn(p, 0, 6).map((q) => q.y);
  const errors = perDayErrors(model, data);
  return { model, errors, mae: meanAbsError(errors) };
}

/** Ajustes de referencia por mínimos cuadrados, calculados por código (y verificados en las pruebas). */
export function referenceFits(data: readonly number[] = RIVER_M) {
  const xs = data.map((_, i) => i);
  const lin = fitLinear(xs, [...data]);
  const quad = fitQuadratic(xs, [...data]);
  return { lin, quad };
}

export { evalFn, vertex, extremaOnDomain };
