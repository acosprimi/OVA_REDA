import { useSyncExternalStore } from 'react';

export interface HudData {
  speedKmh: number;
  speed01: number;
  remaining: number; // m hasta la siguiente estación
  legPct: number; // progreso del tramo
  nextName: string;
  docked: boolean;
  canLeave: boolean;
  lockedMsg: string | null;
  prompt: string | null;
  promptKey: string;
  circuitT: number | null; // 0..1 a lo largo del circuito de datos
  circuitDay: number | null; // índice flotante de día
  driving: boolean;
  ride: boolean;
  auto: boolean;
  reversing: boolean;
  braking: boolean;
  fps: number;
  navName: string | null; // objetivo guiado por la ruta luminosa
  navDist: number | null; // metros restantes por el camino (no en línea recta)
  navOn: boolean; // la ruta está visible
  navKind: 'walk' | 'rail' | null;
  /* V4 · trazador: plan activo, distancia FÍSICA recorrida por el riel (m), recorrido automático y meta de día en curso */
  trPlan: string | null;
  trDist: number;
  trAuto: boolean;
  trGoal: boolean;
  /** V6 · escena actual de la introducción (0 = ninguna) */
  introScene: number;
}

export const hudInit: HudData = {
  speedKmh: 0, speed01: 0, remaining: 0, legPct: 0, nextName: '', docked: false, canLeave: false, lockedMsg: null,
  prompt: null, promptKey: 'E', circuitT: null, circuitDay: null, driving: false, ride: false, auto: false, reversing: false, braking: false, fps: 60,
  navName: null, navDist: null, navOn: false, navKind: null, trPlan: null, trDist: 0, trAuto: false, trGoal: false, introScene: 0,
};

let hud: HudData = { ...hudInit };
const ls = new Set<() => void>();
let last = 0;
let throttleMs = 90;
/** Solo para pruebas automáticas. */
export const setHudThrottle = (ms: number) => { throttleMs = ms; };

export function pushHud(p: Partial<HudData>, force = false) {
  const now = performance.now();
  const next = { ...hud, ...p };
  const changed = (Object.keys(p) as (keyof HudData)[]).some((k) => {
    const a = hud[k];
    const b = next[k];
    return typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) > (k === 'circuitT' || k === 'circuitDay' ? 0.004 : 0.4) : a !== b;
  });
  if (!changed) return;
  if (!force && now - last < throttleMs) return;
  last = now;
  hud = next;
  ls.forEach((l) => l());
}
export const useHud = () => useSyncExternalStore((l) => (ls.add(l), () => ls.delete(l)), () => hud);
export const getHud = () => hud;
