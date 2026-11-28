/**
 * V4 · Secuencia pedagógica: tipo de cada actividad (diagnóstico · enseñanza · práctica · aplicación · evaluación · formativa)
 * y estado de cierre. «Completada» NO es lo mismo que «correcta al primer intento y sin ayuda».
 */
import type { ItemStat } from '../core/state';

export type ActivityKind = 'diagnóstico' | 'enseñanza' | 'práctica' | 'aplicación' | 'evaluación' | 'profundización';
export const KIND_INFO: Record<ActivityKind, { color: string; note: string }> = {
  diagnóstico: { color: '#9fd6ff', note: 'No tiene nota: muestra tu punto de partida antes de enseñarte nada.' },
  enseñanza: { color: '#E8B763', note: 'Aquí se muestra y se construye con ayuda: aprender, no ser evaluado.' },
  práctica: { color: '#7ee08a', note: 'Practica con predicciones y pistas; equivocarte forma parte del proceso.' },
  aplicación: { color: '#50C8C3', note: 'Aplica lo aprendido con mecanismos interactivos.' },
  evaluación: { color: '#ff9a6a', note: 'Interpreta y argumenta con evidencias; se informa sin calificar automáticamente tu texto.' },
  profundización: { color: '#b48cff', note: 'Estación opcional y formativa: no modifica tu evaluación ni tu comparación inicial/final.' },
};
/** tipo por panel (id base, sin el sufijo «:n») */
export const PANEL_KIND: Record<string, ActivityKind> = {
  s1_diag: 'diagnóstico', s1_sensor: 'enseñanza', s1_ruler: 'enseñanza', s1_records: 'práctica', s1_terminal: 'práctica',
  s2_console: 'enseñanza', s3_scanner: 'enseñanza', s3_rates: 'práctica', s4_lab: 'práctica',
  s5_c1: 'aplicación', s5_c2: 'aplicación', s5_c3: 'aplicación', s5_c4: 'aplicación', s5_c5: 'aplicación',
  s6_claim: 'evaluación', s6_explain: 'evaluación', s6_post: 'evaluación', s6_report: 'evaluación',
  s7_l1: 'profundización', s7_l2: 'profundización', s7_l3: 'profundización', s7_l4: 'profundización', s7_l5: 'profundización',
};
export const kindOfPanel = (id: string | null): ActivityKind | null => (id ? PANEL_KIND[id.split(':')[0]] ?? null : null);
export const PHASE_BY_STATION: Record<number, string> = {
  0: 'Diagnóstico', 1: 'Enseñanza guiada', 2: 'Enseñanza + práctica', 3: 'Práctica con predicción', 4: 'Aplicación', 5: 'Interpretación y evaluación', 6: 'Profundización opcional',
};
export type ClosureKind = 'pendiente' | 'primer-intento' | 'con-reintentos' | 'con-pistas';
/** Cómo se cerró una actividad. Una actividad «completada» tras errores o pistas NO cuenta como respuesta autónoma y correcta al primer intento. */
export function closure(it: ItemStat | undefined): { kind: ClosureKind; label: string } {
  if (!it?.done) return { kind: 'pendiente', label: 'pendiente' };
  if (it.wrong > 0) return { kind: 'con-reintentos', label: 'completada tras reintentos' };
  if (it.hints > 0) return { kind: 'con-pistas', label: 'completada con pistas' };
  return { kind: 'primer-intento', label: 'completada al primer intento, sin ayuda' };
}
