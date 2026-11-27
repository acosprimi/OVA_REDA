/**
 * V3 · Estado vivo de los mecanismos 3D y foco de cámara.
 *
 * Los paneles de actividad (React) escriben aquí las decisiones del jugador (posición del dron, extensión del pistón,
 * válvulas, cursor de coordenadas…) y los objetos 3D de cada estación lo leen en cada fotograma, de modo que el escenario
 * responde de inmediato. Nada de esto se guarda: el progreso (items, s2Points, exp…) sigue viviendo en state.ts.
 */
import { useEffect, useSyncExternalStore } from 'react';

type Bag = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const bags: Record<string, Bag> = {};
const ls = new Set<() => void>();
const notify = () => ls.forEach((l) => l());

export function getMech<T extends Bag = Bag>(key: string, init?: T): T {
  if (!bags[key]) bags[key] = { ...(init ?? {}) };
  return bags[key] as T;
}
export function setMech(key: string, patch: Bag) {
  bags[key] = { ...getMech(key), ...patch };
  notify();
}
export function resetMech(key?: string) {
  if (key) delete bags[key];
  else for (const k of Object.keys(bags)) delete bags[k];
  notify();
}
export function useMech<T extends Bag = Bag>(key: string, init?: T): T {
  getMech(key, init);
  return useSyncExternalStore((l) => (ls.add(l), () => ls.delete(l)), () => bags[key]) as T;
}

/* ------------------------------ foco de cámara ------------------------------ */
export interface FocusReq {
  station: number;
  name: string;
}
let focus: FocusReq | null = null;
export const getFocus = () => focus;
export function setFocus(f: FocusReq | null) {
  focus = f;
}
/** Mientras el panel está montado, la cámara 3D encuadra el mecanismo indicado de la estación. */
export function useFocus(station: number, name: string) {
  useEffect(() => {
    setFocus({ station, name });
    return () => setFocus(null);
  }, [station, name]);
}

/** Atajos de teclado mientras un panel acoplado está abierto (el motor deshabilita su propia entrada en 'interacting'). */
export function useKeys(map: Record<string, () => void>, active = true) {
  useEffect(() => {
    if (!active) return;
    const kd = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      const f = map[e.key];
      if (f) {
        e.preventDefault();
        f();
      }
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  });
}
