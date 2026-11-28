/**
 * V4 · Control compartido de los instrumentos de la Estación 7 (paneles React, mandos 3D y modo accesible 2D).
 * El modelo vivo se guarda en el «mech» 's7' (no persistente); al cambiar se copia a progress.s7.params.
 * Mientras la vagoneta circula por el riel, los instrumentos están BLOQUEADOS (la geometría no cambia durante el recorrido).
 */
import { getMech, setMech } from './mech';
import { patchS7, say } from './state';
import { EX_LINEAR, fmt2, tryParam, kindOf, type Quad } from '../data/functions';
import type { LevelId, S7Params } from '../data/station7';

export interface S7Bag {
  active: boolean;
  level: LevelId | null;
  q: Quad;
  curve: 'model' | 'data';
  showData: boolean;
  a: number | null;
  b: number | null;
  tan: number | null;
  lock: { a: boolean; b: boolean; c: boolean };
  /** a la espera de la predicción: aún no se puede experimentar */
  waiting: boolean;
  /** vagoneta circulando: geometría bloqueada */
  riding: boolean;
  touched: number;
  /** el modelo ya no coincide con el estado guardado tras cargar un ajuste de referencia */
  ver: number;
}
export const S7_INIT: S7Bag = { active: false, level: null, q: { ...EX_LINEAR }, curve: 'model', showData: false, a: null, b: null, tan: null, lock: { a: true, b: true, c: true }, waiting: false, riding: false, touched: 0, ver: 0 };

export const paramKeyOf = (l: LevelId): keyof S7Params | null => (l === 'l1' ? 'l1' : l === 'l2' ? 'l2' : l === 'l4' ? 'l4' : l === 'l5' ? 'l5' : null);
/** Paso de cada regulador por nivel (el nivel 5 usa pasos finos para ajustar a mano). */
export function stepOf(l: LevelId, key: 'a' | 'b' | 'c'): number {
  if (l === 'l5') return key === 'c' ? 0.05 : 0.01;
  if (key === 'a') return 0.05;
  return key === 'b' ? 0.05 : 0.1;
}
export const lockFor = (l: LevelId, kind: 'lin' | 'quad' = 'lin'): S7Bag['lock'] => {
  switch (l) {
    case 'l1': return { a: true, b: true, c: false };
    case 'l2': return { a: true, b: false, c: false };
    case 'l4': return { a: false, b: false, c: false };
    case 'l5': return { a: kind !== 'quad', b: false, c: false };
    default: return { a: true, b: true, c: true };
  }
};
// el bag siempre existe con todos sus campos (otros módulos pueden escribir parches parciales antes de abrir un panel)
getMech('s7', S7_INIT as unknown as Record<string, unknown>);
const bag = () => ({ ...S7_INIT, ...getMech('s7') }) as unknown as S7Bag;
/** Parche del estado vivo de la estación 7 que nunca deja el bag incompleto. */
export const setS7 = (patch: Partial<S7Bag>) => setMech('s7', { ...S7_INIT, ...getMech('s7'), ...patch });

/** Fija el modelo vivo (y lo guarda). */
export function setModel(q: Quad, persist = true) {
  const m = bag();
  setMech('s7', { q: { ...q }, ver: m.ver + 1 });
  const key = m.level ? paramKeyOf(m.level) : null;
  if (persist && key) patchS7((s) => ({ ...s, params: { ...s.params, [key]: { ...q } } }));
}

/** Mueve un regulador. Devuelve false (y SINU explica por qué) si está bloqueado o saca el riel del escenario. */
export function adjust(key: 'a' | 'b' | 'c', dir: 1 | -1, stepOverride?: number): boolean {
  const m = bag();
  if (!m.active || !m.level) return false;
  if (m.riding) { say('Detén la vagoneta y baja del riel antes de mover los reguladores: el riel no cambia mientras la recorres.', { topic: 's7', key: 's7-riding', cooldown: 8000, priority: 2 }); return false; }
  if (m.waiting) { say('Primero registra tu predicción; después podrás mover los instrumentos y comprobarla.', { topic: 's7', key: 's7-wait', cooldown: 6000, priority: 2 }); return false; }
  if (m.lock[key]) { say(`En este desafío el regulador ${key} no interviene: está bloqueado.`, { topic: 's7', key: 's7-lock-' + key, cooldown: 6000 }); return false; }
  const step = stepOverride ?? stepOf(m.level, key);
  const r = tryParam(m.q, key, m.q[key] + dir * step);
  if (!r.ok) {
    say(`El regulador ${key} llegó al límite de su rango seguro. Los tres reguladores son independientes: prueba con otro.`, { topic: 's7', key: 's7-limit-' + key, cooldown: 5000, priority: 2 });
    return false;
  }
  setMech('s7', { touched: m.touched + 1 });
  setModel(r.q);
  return true;
}
/** Asigna un valor exacto a un parámetro (campos numéricos del panel). */
export function setParam(key: 'a' | 'b' | 'c', v: number): boolean {
  const m = bag();
  if (!m.active || m.riding || m.waiting || m.lock[key]) return false;
  const r = tryParam(m.q, key, v);
  if (!r.ok) return false;
  setMech('s7', { touched: m.touched + 1 });
  setModel(r.q);
  return true;
}
export const describeKind = (q: Quad) => (kindOf(q) === 'constante' ? 'constante' : kindOf(q) === 'lineal' ? 'lineal' : 'cuadrática');
void fmt2;
