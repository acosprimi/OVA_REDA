/**
 * Diagnóstico inicial y verificación final: tareas EQUIVALENTES generadas a partir de los datos.
 * Nada está codificado: enunciados, respuestas y explicaciones se derivan de la serie.
 * Los datos de la fase «post» son una serie simulada distinta (no oficial) con las mismas propiedades estructurales.
 */
import { DAYS, OFFICIAL_CM, computeStats, fmtM, intervalName, meanRate, variations } from './riverData';

export type SkillId =
  | 'coordenadas' | 'comparacion' | 'extremos' | 'variaciones' | 'diferencias' | 'tasa' | 'tendencias' | 'argumentacion';

export const SKILL_NAMES: Record<SkillId, string> = {
  coordenadas: 'Interpretación de coordenadas',
  comparacion: 'Comparación de valores',
  extremos: 'Reconocimiento de extremos',
  variaciones: 'Aumentos y disminuciones',
  diferencias: 'Cálculo de diferencias',
  tasa: 'Tasas de variación',
  tendencias: 'Interpretación de tendencias',
  argumentacion: 'Argumentación basada en datos',
};
export const SKILL_IDS = Object.keys(SKILL_NAMES) as SkillId[];

export type Phase = 'pre' | 'post';
export type TaskKind = 'compare' | 'locate' | 'interval' | 'rate' | 'conclusion';
export const TASK_KINDS: TaskKind[] = ['compare', 'locate', 'interval', 'rate', 'conclusion'];
export const TASK_SKILLS: Record<TaskKind, SkillId[]> = {
  compare: ['comparacion', 'diferencias'],
  locate: ['coordenadas'],
  interval: ['variaciones', 'tendencias'],
  rate: ['tasa'],
  conclusion: ['argumentacion', 'extremos'],
};

/** Serie simulada de la verificación final (equivalente estructural a la oficial: un máximo, un mínimo y una mayor disminución únicos). */
export const POST_CM: readonly number[] = [270, 340, 300, 330, 410, 350, 360];
export const seriesFor = (phase: Phase): readonly number[] => (phase === 'pre' ? OFFICIAL_CM : POST_CM);

export interface Statement {
  text: string;
  true: boolean;
  /** índices de día que constituyen evidencia válida */
  evidence: number[];
}

export interface TaskSpec {
  kind: TaskKind;
  phase: Phase;
  levels: readonly number[];
  title: string;
  prompt: string;
  /** compare */
  a?: number; // índice de día
  b?: number;
  answerCm: number; // compare: |diferencia|; locate: valor a ubicar; interval: índice del tramo; rate: tasa media en cm/día; conclusion: índice de afirmación correcta
  day?: number; // locate
  statements?: Statement[]; // conclusion
  explain: string;
  skills: SkillId[];
}

export function buildTask(kind: TaskKind, phase: Phase): TaskSpec {
  const l = seriesFor(phase);
  const st = computeStats(l);
  const vars = variations(l);
  const skills = TASK_SKILLS[kind];
  if (kind === 'compare') {
    // dos depósitos: el día del máximo y un día cuyo valor sea claramente menor (el del mínimo)
    const a = st.maxIdx[0];
    const b = st.minIdx[0];
    const d = l[a] - l[b];
    return {
      kind, phase, levels: l, skills, a, b, answerCm: d,
      title: 'Compara dos depósitos',
      prompt: `El depósito del ${DAYS[a].toLowerCase()} marca ${fmtM(l[a])} y el del ${DAYS[b].toLowerCase()} marca ${fmtM(l[b])}. Mueve la marca de diferencia hasta indicar cuánto más alto está uno que el otro.`,
      explain: `La diferencia es el valor mayor menos el menor: ${fmtM(l[a], { unit: false })} − ${fmtM(l[b], { unit: false })} = ${fmtM(d)}.`,
    };
  }
  if (kind === 'locate') {
    // un día intermedio que no sea extremo
    const cand = [1, 2, 3, 4, 5].filter((i) => !st.maxIdx.includes(i) && !st.minIdx.includes(i));
    const day = cand[phase === 'pre' ? cand.length - 1 : 0];
    return {
      kind, phase, levels: l, skills, day, answerCm: l[day],
      title: 'Ubica un registro en la gráfica',
      prompt: `Registro: ${DAYS[day]} = ${fmtM(l[day])}. Arrastra el punto sobre la columna del ${DAYS[day].toLowerCase()} hasta su posición correcta.`,
      explain: `El punto se ubica en la columna de ${DAYS[day]} (eje horizontal) y a la altura de ${fmtM(l[day])} (eje vertical): es el par (${DAYS[day].slice(0, 3)}, ${fmtM(l[day], { unit: false })}).`,
    };
  }
  if (kind === 'interval') {
    const i = st.maxDecIdx as number;
    return {
      kind, phase, levels: l, skills, answerCm: i,
      title: 'Identifica un intervalo de disminución',
      prompt: 'Toca el tramo de la gráfica donde el nivel disminuye más de un día al siguiente.',
      explain: `Entre ${intervalName(i)} el nivel pasó de ${fmtM(l[i])} a ${fmtM(l[i + 1])}: variación = ${fmtM(vars[i], { sign: true })}. Es la mayor disminución porque ninguna otra variación negativa tiene un valor menor.`,
    };
  }
  if (kind === 'rate') {
    // intervalo de dos días con tasa exacta (cm/día entero): Miércoles → Viernes en ambas series (datos distintos)
    const a = 2;
    const b = 4;
    const r = meanRate(l, a, b);
    return {
      kind, phase, levels: l, skills, a, b, answerCm: r,
      title: 'Calcula una tasa media de variación',
      prompt: `Entre el ${DAYS[a].toLowerCase()} (${fmtM(l[a])}) y el ${DAYS[b].toLowerCase()} (${fmtM(l[b])}) pasaron ${b - a} días. Ajusta la pendiente hasta indicar cuántos metros cambió el nivel, en promedio, por cada día.`,
      explain: `Tasa media = variación ÷ tiempo = (${fmtM(l[b], { unit: false })} − ${fmtM(l[a], { unit: false })}) m ÷ ${b - a} días = ${fmtM(l[b] - l[a], { sign: true })} ÷ ${b - a} = ${(r / 100).toFixed(2).replace('.', ',')} m/día.`,
    };
  }
  // conclusión respaldada por datos
  const mx = st.maxIdx[0];
  const last = l.length - 1;
  const net = st.net;
  const good: Statement = {
    text: `El nivel más alto fue el del ${DAYS[mx].toLowerCase()} (${fmtM(l[mx])}); ningún otro día lo igualó.`,
    true: st.maxIdx.length === 1, evidence: [mx],
  };
  const bad1: Statement = {
    text: `El nivel aumentó todos los días de la semana.`, true: vars.every((v) => v > 0), evidence: [],
  };
  const bad2: Statement = {
    text: net > 0
      ? `Como el domingo fue mayor que el lunes, el nivel nunca disminuyó entre un día y el siguiente.`
      : `Como el domingo fue menor que el lunes, el nivel nunca aumentó entre un día y el siguiente.`,
    true: net > 0 ? vars.every((v) => v >= 0) : vars.every((v) => v <= 0), evidence: [],
  };
  const order = phase === 'pre' ? [1, 0, 2] : [2, 1, 0];
  const base = [good, bad1, bad2];
  const statements = order.map((k) => base[k]);
  return {
    kind, phase, levels: l, skills, statements, answerCm: statements.indexOf(good),
    title: 'Elige una conclusión respaldada por datos',
    prompt: 'Primero toca en la gráfica el día (o los días) que sirven como evidencia. Luego elige la conclusión que esos datos sí respaldan.',
    explain: `Solo una conclusión se puede comprobar con los registros: el máximo está en ${DAYS[mx]} (${fmtM(l[mx])}). Las otras ignoran los tramos de ${st.dec > 0 ? 'disminución' : 'aumento'} o generalizan desde un solo par de días (${DAYS[0]} y ${DAYS[last]}).`,
  };
}

export const buildPhase = (phase: Phase) => TASK_KINDS.map((k) => buildTask(k, phase));

/** Evalúa una respuesta (sin explicaciones). Devuelve si es correcta. */
export function checkAnswer(t: TaskSpec, ans: { value?: number; interval?: number; statement?: number; evidence?: number[] }): boolean {
  if (t.kind === 'compare' || t.kind === 'locate' || t.kind === 'rate') return ans.value === t.answerCm;
  if (t.kind === 'interval') return ans.interval === t.answerCm;
  const s = t.statements?.[ans.statement ?? -1];
  return !!s && s.true && evidenceOk(s.evidence, ans.evidence ?? []);
}

/**
 * V3 · La evidencia es válida solo si TODOS los días elegidos son pertinentes y se incluyen todos los necesarios.
 * (La V2 usaba some(): marcar los siete días «contenía» el día correcto y se aceptaba cualquier selección.)
 */
export function evidenceOk(required: readonly number[], chosen: readonly number[]): boolean {
  const set = new Set(chosen);
  if (set.size === 0 || required.length === 0) return false;
  return set.size === required.length && required.every((e) => set.has(e));
}

/** Etiqueta de la respuesta registrada para el docente (texto legible). */
export function describeAnswer(t: TaskSpec, ans: { value?: number; interval?: number; statement?: number; evidence?: number[] }): string {
  if (t.kind === 'rate') return ans.value === undefined ? '—' : `${(ans.value / 100).toFixed(2).replace('.', ',')} m/día`;
  if (t.kind === 'compare' || t.kind === 'locate') return ans.value === undefined ? '—' : fmtM(ans.value);
  if (t.kind === 'interval') return ans.interval === undefined ? '—' : intervalName(ans.interval);
  const ev = (ans.evidence ?? []).map((i) => DAYS[i]).join(', ') || 'sin evidencia';
  return `«${t.statements?.[ans.statement ?? -1]?.text ?? '—'}» · evidencia: ${ev}`;
}

export type Level = 'apoyo' | 'desarrollo' | 'seguro';
export const LEVEL_LABEL: Record<Level, string> = {
  apoyo: 'Necesita apoyo', desarrollo: 'En desarrollo', seguro: 'Seguro',
};
export interface TaskRecord {
  firstAnswer: string;
  firstCorrect: boolean;
  attempts: number;
  correct: boolean;
  hints: number;
  evidence?: number[];
  /** el estudiante hizo el diagnóstico después de empezar actividades de enseñanza */
  afterInstruction?: boolean;
  /** terminó viendo la explicación sin acierto propio */
  assisted?: boolean;
  /** V3 · la respuesta quedó registrada (el diagnóstico es a ciegas: no se revela nada hasta terminar los cinco retos) */
  answered?: boolean;
  /** V3 · respuesta correcta o no en el registro (el diagnóstico no corrige durante la prueba) */
  wrongAnswers?: number;
}
export type PhaseRecord = Partial<Record<TaskKind, TaskRecord>>;

/** Nivel de punto de partida derivado SOLO de las acciones registradas (no es una calificación). */
export function levelOf(r: TaskRecord | undefined): Level | null {
  if (!r) return null;
  if (r.firstCorrect && r.hints === 0) return 'seguro';
  if (r.correct && !r.assisted) return 'desarrollo';
  return 'apoyo';
}

export function phaseLevels(rec: PhaseRecord | undefined): Partial<Record<SkillId, Level>> {
  const out: Partial<Record<SkillId, Level>> = {};
  const rank: Record<Level, number> = { apoyo: 0, desarrollo: 1, seguro: 2 };
  for (const k of TASK_KINDS) {
    const lv = levelOf(rec?.[k]);
    if (!lv) continue;
    for (const s of TASK_SKILLS[k]) if (out[s] === undefined || rank[lv] < rank[out[s]!]) out[s] = lv;
  }
  return out;
}
