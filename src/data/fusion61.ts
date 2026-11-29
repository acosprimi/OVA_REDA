/** Operaciones puras de las nuevas interacciones de V6.1. */
export const RULER_MIN = 150;
export const RULER_MAX = 450;
export const RULER_TOP = 20;
export const RULER_HEIGHT = 290;
export function rulerCmAtY(y: number): number {
  const raw = RULER_MIN + ((RULER_TOP + RULER_HEIGHT - y) / RULER_HEIGHT) * (RULER_MAX - RULER_MIN);
  return Math.max(RULER_MIN, Math.min(RULER_MAX, Math.round(raw / 10) * 10));
}
export function rulerYAtCm(cm: number): number {
  return RULER_TOP + RULER_HEIGHT - ((cm - RULER_MIN) / (RULER_MAX - RULER_MIN)) * RULER_HEIGHT;
}
export function recordsInOrder(slots: readonly number[]): boolean {
  return slots.length === 7 && slots.every((day, index) => day === index);
}
export function coordinateMatches(day: number, cm: number, expectedDay: number, expectedCm: number): boolean {
  return day === expectedDay && cm === expectedCm;
}
/** El acceso directo no modifica las notas ni desbloquea zonas. */
export function nextUnlockedStation(station: number, unlocked: number, complete: boolean): number | null {
  return Number.isInteger(station) && station >= 0 && station < 5 && complete && unlocked >= station + 1 ? station + 1 : null;
}
