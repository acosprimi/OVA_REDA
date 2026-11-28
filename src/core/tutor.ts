/**
 * V4 · SINU-01 como mediador pedagógico: ayuda escalonada en tres niveles.
 *
 *  1. Orientación mediante preguntas (sin dar la respuesta).
 *  2. Pista conceptual (la idea matemática, aplicada en general).
 *  3. Ejemplo guiado CON OTROS NÚMEROS, diferente del ejercicio actual.
 *
 * Reglas: durante el primer intento nunca se revela la respuesta; el nivel 3 se ofrece solo
 * después de un fallo o de pedirlo dos veces. Las intervenciones se adaptan al patrón de
 * dificultad observado (signo de la variación, división por el tiempo, confusión de unidades).
 */

export interface HelpTier {
  q: string; // 1 · pregunta orientadora
  hint: string; // 2 · pista conceptual
  example: string; // 3 · ejemplo guiado diferente del ejercicio actual
}

export const HELP: Record<string, HelpTier> = {
  tracer: {
    q: 'Mientras conduces, fíjate en el panel: ¿qué le pasa a la altura (eje vertical) cuando el tiempo en días (eje horizontal) avanza?',
    hint: 'La tasa media de un intervalo es (altura final − altura inicial) ÷ días transcurridos. Se mide en m/día. Un intervalo es creciente si esa tasa es positiva, decreciente si es negativa y constante si es cero.',
    example: 'Ejemplo con otros números: si un riel pasa de 1,50 m (día 0) a 2,70 m (día 4), la variación es +1,20 m en 4 días: tasa media = 1,20 ÷ 4 = +0,30 m/día. No significa que subiera exactamente 0,30 cada día: es el promedio del tramo.',
  },
  s7_n1: {
    q: 'Si el recorrido es completamente plano, ¿cuánto cambia la altura al pasar de un día a otro?',
    hint: 'La tasa de variación es variación ÷ tiempo. Si la altura final y la inicial son iguales, la variación es 0 y la tasa también, sin importar qué par de días elijas.',
    example: 'Ejemplo diferente: un recorrido plano a 1,80 m entre los días 1 y 5: variación = 1,80 − 1,80 = 0 m; tasa = 0 ÷ 4 = 0 m/día. Cambiar la altura inicial mueve todo el recorrido arriba o abajo, pero la tasa sigue siendo 0.',
  },
  s7_n2: {
    q: 'En h(x) = b·x + c, ¿qué parte de la fórmula controla cuánto sube cada día y qué parte controla dónde empieza?',
    hint: 'b es la pendiente: el cambio de altura por cada día (m/día). c es la altura inicial: el valor cuando x = 0. La tasa media entre CUALQUIER par de días de una función lineal es siempre b.',
    example: 'Ejemplo diferente: con g(x) = 0,50x + 1,20, el día 0 está a 1,20 m y cada día suma 0,50 m. Día 4: 0,50·4 + 1,20 = 3,20 m. Tasa entre los días 1 y 3: (2,70 − 1,70) ÷ 2 = 0,50 m/día: la misma pendiente.',
  },
  s7_n3: {
    q: 'Los siete registros son los únicos puntos medidos. ¿Qué representa entonces la línea recta entre dos días consecutivos?',
    hint: 'Unir registros con segmentos es una representación por tramos: los valores intermedios son INTERPOLACIONES (lecturas sobre el segmento), no registros adicionales. La tasa de cada tramo se calcula con los dos registros que lo forman.',
    example: 'Ejemplo diferente: registros 2,0 y 3,0 en los días 0 y 2. El valor del día 1 (2,50 m) se lee sobre el segmento: es interpolación. Tasa del tramo = (3,0 − 2,0) ÷ 2 = +0,50 m/día.',
  },
  s7_n4: {
    q: 'Antes de mover nada: si a es negativo la curva abre hacia abajo. ¿Dónde esperas que esté el punto más alto: en un extremo del dominio o en el vértice?',
    hint: 'El vértice está en x = −b/(2a). La pendiente instantánea (tangente) allí es 0, pero las tasas medias de los intervalos vecinos NO son 0: una tasa media pertenece a un intervalo completo, la pendiente instantánea a un solo punto.',
    example: 'Ejemplo diferente: g(x) = −0,20x² + 0,80x + 1,00 tiene vértice en x = 2. Tasa media en [1,2]: (2,20 − 1,60) ÷ 1 = +0,60; en [2,3]: (2,20 − 2,20… calcula g(3) = 1,60): (1,60 − 2,20) ÷ 1 = −0,60. En x = 2 la tangente es horizontal (pendiente 0) aunque los tramos vecinos suban y bajen.',
  },
  s7_n5: {
    q: 'Mira los errores por día de cada modelo: ¿dónde se equivoca más el lineal? ¿Y el cuadrático? ¿Basta tener más parámetros para equivocarse menos?',
    hint: 'El error absoluto medio (MAE) promedia |modelo − dato| por día. Compara modelos por sus errores, no por su número de parámetros. Describir es contar los datos; interpolar es estimar ENTRE datos; extrapolar es proyectar MÁS ALLÁ de los datos (y exige mucha más cautela).',
    example: 'Ejemplo diferente: si un modelo predice [2,1; 2,9; 3,4] y los datos son [2,0; 3,0; 3,0], los errores son +0,1; −0,1; +0,4 y el MAE = (0,1 + 0,1 + 0,4) ÷ 3 = 0,20 m. Otro modelo con MAE 0,15 m describe mejor ESOS datos, aunque ninguno garantiza nada sobre días no medidos.',
  },
};

/** Nivel de ayuda para una actividad según los intentos fallidos observados (0 = aún sin ayuda). */
export function helpLevelFor(fails: number, asks: number): 1 | 2 | 3 {
  if (fails >= 1 && asks >= 2) return 3;
  if (asks >= 1) return 2;
  return 1;
}

export function helpText(id: string, level: 1 | 2 | 3): string {
  const t = HELP[id];
  if (!t) return 'Observa con calma lo que cambia en la escena y vuelve a intentarlo.';
  if (level === 1) return t.q;
  if (level === 2) return t.hint;
  return t.example;
}

/** Adaptación al patrón de dificultad observado: refuerzos breves según el tipo de error. */
export function adaptNudge(kind: 'signo' | 'division' | 'unidades' | 'prediccion'): string {
  switch (kind) {
    case 'signo':
      return 'Fíjate en el signo: final − inicial. Si el resultado es positivo el nivel subió; si es negativo, bajó.';
    case 'division':
      return 'La tasa reparte la variación entre los días: variación ÷ número de días del intervalo.';
    case 'unidades':
      return 'La altura se mide en metros (m) y la tasa en metros por día (m/día): son magnitudes distintas.';
    case 'prediccion':
      return 'Predecir y equivocarse hace parte del método: registra tu idea y deja que el recorrido la ponga a prueba.';
  }
}
