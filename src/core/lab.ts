/**
 * V3 · Física de válvulas del laboratorio (Estación 4), compartida por el escenario 3D y el modo accesible 2D.
 * Entrada abierta: +0,1 m cada 0,25 s · Desagüe abierto: −0,1 m · Ambas abiertas: se compensan.
 * Los niveles son los DATOS EXPERIMENTALES (progress.exp); los datos oficiales nunca se modifican.
 */
import { SLIDER_MAX, SLIDER_MIN } from '../data/riverData';
import { getState, patchProgress } from './state';
import { getMech, setMech } from './mech';
import { audio } from '../audio/audio';

export const LAB_TICK = 0.25;
let acc = 0;

/** Un paso puro: devuelve los niveles nuevos y las válvulas que se cierran por llegar al límite (exportado para pruebas). */
export function valveStep(levels: readonly number[], inflow: readonly boolean[], drain: readonly boolean[]) {
  const next = [...levels];
  const closeIn = [...inflow];
  const closeOut = [...drain];
  let changed = false;
  let closed = false;
  for (let i = 0; i < next.length; i++) {
    const net = (inflow[i] ? 1 : 0) - (drain[i] ? 1 : 0);
    if (!net) continue;
    const v = Math.max(SLIDER_MIN, Math.min(SLIDER_MAX, next[i] + net * 10));
    if (v !== next[i]) { next[i] = v; changed = true; } else { closeIn[i] = false; closeOut[i] = false; closed = true; }
  }
  return { next, changed, closeIn, closeOut, closed };
}

export function stepValves(dt: number) {
  acc += dt;
  if (acc < LAB_TICK) return;
  acc = 0;
  const m = getMech('s4');
  if (!m.active || m.locked) return;
  const r = valveStep(getState().progress.exp, m.inflow ?? [], m.drain ?? []);
  if (r.changed) patchProgress(() => ({ exp: r.next }));
  if (r.closed) {
    setMech('s4', { inflow: r.closeIn, drain: r.closeOut });
    audio.sfx('click');
  }
}
