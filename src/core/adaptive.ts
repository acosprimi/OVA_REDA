/**
 * Asistencia pedagógica adaptativa (reglas locales, sin IA externa).
 * Usa SOLO acciones registradas (primer intento del diagnóstico, errores, pistas) para decidir cuánta ayuda ofrecer.
 * No emite diagnósticos psicológicos ni clínicos: describe el apoyo que SINU-01 da en cada habilidad matemática.
 */
import type { Progress } from './state';
import { DAYS, OFFICIAL_CM, computeStats, fmtM, fmtVar, meanRate, variations } from '../data/riverData';
import { SKILL_IDS, SKILL_NAMES, phaseLevels, type Level, type SkillId } from '../data/assessment';

export const ITEM_SKILLS: Record<string, SkillId[]> = {
  s1_sensor: ['comparacion', 'variaciones'], s1_ruler: ['comparacion', 'coordenadas'], s1_records: ['coordenadas'], s1_terminal: ['coordenadas'],
  s2_axes: ['coordenadas'], s2_points: ['coordenadas'],
  s3_scan: ['variaciones', 'diferencias'], s3_extremes: ['extremos', 'variaciones'], s3_rate: ['tasa'],
  s4_e1: ['tendencias'], s4_e2: ['extremos'], s4_e3: ['extremos'], s4_e4: ['variaciones'], s4_e5: ['diferencias', 'tendencias'],
  s5_c1: ['extremos'], s5_c2: ['extremos'], s5_c3: ['variaciones', 'tendencias'], s5_c4: ['diferencias'], s5_c5: ['diferencias'],
  s6_claim: ['argumentacion', 'tendencias'], s6_explain: ['argumentacion'],
};

export type Support = 'alto' | 'medio' | 'minimo';

/** Nivel actual por habilidad: parte del diagnóstico y se ajusta con la evidencia de las actividades. */
export function skillLevels(p: Progress): Record<SkillId, Level | null> {
  const base = phaseLevels(p.diag?.pre);
  const out = {} as Record<SkillId, Level | null>;
  for (const s of SKILL_IDS) {
    const ids = Object.keys(ITEM_SKILLS).filter((id) => ITEM_SKILLS[id].includes(s));
    let wrong = 0, hints = 0, done = 0, clean = 0;
    for (const id of ids) {
      const it = p.items[id];
      if (!it) continue;
      wrong += it.wrong;
      hints += it.hints;
      if (it.done) {
        done++;
        if (it.wrong === 0 && it.hints === 0) clean++;
      }
    }
    let lv: Level | null = base[s] ?? null;
    if (wrong >= 2 || hints >= 3) lv = 'apoyo';
    else if (done > 0 && clean === done && done >= 1 && wrong === 0) lv = lv === 'apoyo' ? 'desarrollo' : 'seguro';
    out[s] = lv;
  }
  return out;
}

export function supportFor(itemId: string, p: Progress): Support {
  const lv = skillLevels(p);
  const ranks = (ITEM_SKILLS[itemId] ?? []).map((s) => lv[s]);
  if (ranks.includes('apoyo')) return 'alto';
  if (ranks.includes('desarrollo') || ranks.includes(null)) return 'medio';
  return 'minimo';
}

/** Ejemplos resueltos con datos de la semana (ejemplos adicionales / demostraciones). */
const dayName = (i: number) => DAYS[i].toLowerCase();
function example(skill: SkillId): string[] {
  const L = OFFICIAL_CM;
  const v = variations(L);
  const st = computeStats(L);
  switch (skill) {
    case 'coordenadas':
      return [
        `Ejemplo: el registro de ${dayName(1)} es ${fmtM(L[1])}. Se ubica en la columna de ${DAYS[1]} (horizontal) y a la altura de ${fmtM(L[1])} (vertical): es el par (${DAYS[1].slice(0, 3)}, ${fmtM(L[1], { unit: false })}).`,
        'Demostración: 1) busca el día en el eje horizontal; 2) sube hasta el valor en el eje vertical; 3) marca donde se cruzan las dos líneas.',
      ];
    case 'comparacion':
      return [
        `Ejemplo: ${DAYS[2]} (${fmtM(L[2])}) y ${DAYS[0]} (${fmtM(L[0])}). Como ${fmtM(L[2], { unit: false })} > ${fmtM(L[0], { unit: false })}, el depósito del ${dayName(2)} está más alto.`,
        'Demostración: alinea los dos niveles con la regla; el mayor llega más arriba. Para saber cuánto más, resta el menor al mayor.',
      ];
    case 'variaciones':
      return [
        `Ejemplo: de ${dayName(0)} a ${dayName(1)} el nivel pasó de ${fmtM(L[0])} a ${fmtM(L[1])}: variación = ${fmtM(L[1], { unit: false })} − ${fmtM(L[0], { unit: false })} = ${fmtVar(v[0])}. Es positiva, por eso hay aumento.`,
        `Demostración: de ${dayName(2)} a ${dayName(3)} el nivel pasó de ${fmtM(L[2])} a ${fmtM(L[3])}: variación ${fmtVar(v[2])}. Es negativa, por eso hay disminución (el riel baja).`,
      ];
    case 'diferencias':
      return [
        `Ejemplo: diferencia = valor final − valor inicial. De ${dayName(1)} a ${dayName(2)}: ${fmtM(L[2], { unit: false })} − ${fmtM(L[1], { unit: false })} = ${fmtVar(L[2] - L[1])}.`,
        `Demostración con rango: máximo − mínimo = ${fmtM(st.max, { unit: false })} − ${fmtM(st.min, { unit: false })} = ${fmtM(st.range)}.`,
      ];
    case 'extremos':
      return [
        `Ejemplo: para el máximo se compara el valor de TODOS los días, no solo el del día anterior. Aquí el mayor es ${fmtM(st.max)} (${dayName(st.maxIdx[0])}).`,
        'Demostración: recorre los siete valores guardando el mayor visto hasta el momento; al final queda el máximo. Haz lo mismo con el menor.',
      ];
    case 'tasa':
      return [
        `Ejemplo: de ${dayName(0)} a ${dayName(2)} el nivel cambió ${fmtVar(L[2] - L[0])} en 2 días. Tasa media = ${fmtVar(L[2] - L[0])} ÷ 2 días = ${fmtM(meanRate(L, 0, 2), { sign: true })} por día.`,
        'Demostración: la variación total responde «¿cuánto cambió?»; la tasa media responde «¿cuánto cambió por cada día?». Para pasar de una a la otra se divide entre los días transcurridos.',
      ];
    case 'tendencias':
      return [
        `Ejemplo: una tendencia creciente exige que TODAS las variaciones sean positivas. Aquí hay ${st.inc} aumentos y ${st.dec} disminuciones, así que no lo es.`,
        'Demostración: marca con ▲ o ▼ cada tramo según el signo de su variación y mira el patrón completo, no solo el primer y el último día.',
      ];
    case 'argumentacion':
      return [
        'Ejemplo de argumento: afirmación + dato + razón. «El máximo fue el viernes (3,6 m) porque ningún otro día alcanzó ese valor».',
        'Demostración: antes de afirmar algo, busca en la gráfica o la tabla el dato que lo respalda y cita el día y el valor.',
      ];
  }
}

/** Pistas adicionales para un ítem: más ejemplos si necesita apoyo; ninguna si ya demostró dominio. */
export function extraHints(itemId: string, p: Progress): string[] {
  const sup = supportFor(itemId, p);
  if (sup === 'minimo') return [];
  const skills = ITEM_SKILLS[itemId] ?? [];
  const lv = skillLevels(p);
  const want = skills.filter((s) => lv[s] !== 'seguro');
  const first = (want[0] ?? skills[0]) as SkillId | undefined;
  if (!first) return [];
  const ex = example(first);
  return sup === 'alto' ? ex : [ex[0]];
}

/** Mensaje breve cuando hay un error: orienta sin repetir explicaciones si la habilidad ya está afianzada. */
export function mistakeNudge(itemId: string, wrongSoFar: number, p: Progress): string | null {
  const skills = ITEM_SKILLS[itemId];
  if (!skills?.length) return null;
  const lv = skillLevels(p);
  const s = skills.find((k) => lv[k] !== 'seguro') ?? skills[0];
  if (lv[s] === 'seguro' && wrongSoFar <= 1) return 'Revisa con calma: seguramente fue un descuido. Vuelve a mirar el dato.';
  if (wrongSoFar >= 2) return `Vamos paso a paso. ${example(s)[1]}`;
  return `Pista rápida sobre «${SKILL_NAMES[s].toLowerCase()}»: ${example(s)[0]}`;
}

export interface Reinforcement {
  skill: SkillId;
  name: string;
  reason: string;
}
/** Habilidades que conviene reforzar: acciones reales (errores/pistas) o nivel de partida bajo sin mejora posterior. */
export function reinforcements(p: Progress): Reinforcement[] {
  const lv = skillLevels(p);
  const out: Reinforcement[] = [];
  for (const s of SKILL_IDS) {
    const ids = Object.keys(ITEM_SKILLS).filter((id) => ITEM_SKILLS[id].includes(s));
    const wrong = ids.reduce((a, id) => a + (p.items[id]?.wrong ?? 0), 0);
    const hints = ids.reduce((a, id) => a + (p.items[id]?.hints ?? 0), 0);
    const post = phaseLevels(p.diag?.post)[s];
    const reasons: string[] = [];
    if (wrong >= 2) reasons.push(`${wrong} respuestas por corregir en las actividades`);
    if (hints >= 3) reasons.push(`${hints} pistas usadas`);
    if (post === 'apoyo') reasons.push('en la verificación final aún necesitó apoyo');
    else if (!post && lv[s] === 'apoyo' && p.diag?.pre) reasons.push('el diagnóstico inicial indicó que necesitaba apoyo');
    if (reasons.length) out.push({ skill: s, name: SKILL_NAMES[s], reason: reasons.join('; ') });
  }
  return out;
}
