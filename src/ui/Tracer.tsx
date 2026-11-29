/**
 * V4 · Panel matemático del trazador (HUD compacto + versión simulada para el modo accesible 2D y los paneles de actividad).
 * Muestra solo una pestaña a la vez (gráfica · tabla · intervalos · A/B · reto) para no saturar la conducción.
 * Cada dato lleva símbolo + texto + color para distinguir aumento ▲ (verde), disminución ▼ (naranja) y constante ＝ (azul).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { fmt2, fmtDay, fmtMeters2, fmtRate2 } from '../data/functions';
import {
  ARRIVE, TIME_NOTE, TREND_COLOR, TREND_SYMBOL, TREND_WORD, abAnalysis, buildCheckpoints, gradeCheckpoint, intervalsOf, progressiveTable, trail, trendSummary, tracerAt,
  type Checkpoint, type TracerPlan,
} from '../data/tracer';
import { DAYS_SHORT } from '../data/riverData';
import { getState, recordTracerAnswer, say, useStore } from '../core/state';
import { setMech, useMech } from '../core/mech';
import { requestHelp } from '../core/mediator';
import { game } from '../game/session';
import { useHud } from '../game/hud';
import { isTouchDevice } from '../core/config';
import { Btn, Icon } from './components';

type Tab = 'grafica' | 'tabla' | 'intervalos' | 'ab' | 'reto';
const TABS: { id: Tab; label: string }[] = [
  { id: 'grafica', label: 'Gráfica' }, { id: 'tabla', label: 'Tabla' }, { id: 'intervalos', label: 'Tramos' }, { id: 'ab', label: 'A/B' }, { id: 'reto', label: 'Reto' },
];
const dayLabel = (x: number) => (Math.abs(x - Math.round(x)) < 1e-6 ? `${fmtDay(x)} (${DAYS_SHORT[Math.round(x)] ?? ''})` : fmtDay(Math.round(x * 100) / 100));
const Chip = ({ t, c }: { t: keyof typeof TREND_SYMBOL; c?: string }) => <span style={{ color: TREND_COLOR[t] }} className="font-bold" aria-hidden="true">{TREND_SYMBOL[t]}{c}</span>;

/* ------------------------------------------------------------------ gráfica ------------------------------------------------------------------ */
export function TraceGraph({ plan, day, a, b, w = 300, h = 170 }: { plan: TracerPlan; day: number; a: number | null; b: number | null; w?: number; h?: number }) {
  const pad = { l: 34, r: 8, t: 8, b: 22 };
  const [d0, d1] = plan.domain;
  const sx = (x: number) => pad.l + ((x - d0) / (d1 - d0)) * (w - pad.l - pad.r);
  const sy = (y: number) => pad.t + (1 - (y - plan.yLo) / (plan.yHi - plan.yLo)) * (h - pad.t - pad.b);
  const tr = trail(plan, day);
  const runs: { t: keyof typeof TREND_SYMBOL; pts: string[] }[] = [];
  for (let i = 1; i < tr.length; i++) {
    const dy = tr[i].y - tr[i - 1].y;
    const t = Math.abs(dy) < 1e-9 ? 'constante' : dy > 0 ? 'aumento' : 'disminucion';
    const seg = `${sx(tr[i - 1].x)},${sy(tr[i - 1].y)}`;
    const end = `${sx(tr[i].x)},${sy(tr[i].y)}`;
    const last = runs[runs.length - 1];
    if (last && last.t === t) last.pts.push(end);
    else runs.push({ t, pts: [seg, end] });
  }
  const cur = { x: sx(day), y: sy(tracerAt(plan, day).h) };
  const yTicks: number[] = [];
  for (let y = Math.ceil(plan.yLo * 2) / 2; y <= plan.yHi + 1e-9; y += 0.5) yTicks.push(y);
  const mk = (x: number | null, label: string, col: string) => x === null ? null : (
    <g key={label}><line x1={sx(x)} x2={sx(x)} y1={sy(plan.yLo)} y2={sy(tracerAt(plan, x).h)} stroke={col} strokeDasharray="3 3" /><circle cx={sx(x)} cy={sy(tracerAt(plan, x).h)} r={4} fill={col} /><text x={sx(x)} y={sy(tracerAt(plan, x).h) - 7} textAnchor="middle" fill={col} fontWeight={800} fontSize={13}>{label}</text></g>
  );
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label={`Gráfica trazada por la vagoneta: día ${fmtDay(Math.round(day * 100) / 100)}, altura ${fmtMeters2(tracerAt(plan, day).h)}`}>
      {yTicks.map((y) => <g key={y}><line x1={pad.l} x2={w - pad.r} y1={sy(y)} y2={sy(y)} stroke="#ffffff22" /><text x={pad.l - 4} y={sy(y) + 4} textAnchor="end" fontSize={10} fill="#F3EEE0cc">{fmt2(y).replace(/0$/, '')}</text></g>)}
      {plan.nodes.map((n) => <g key={n.x}><line x1={sx(n.x)} x2={sx(n.x)} y1={sy(plan.yLo)} y2={sy(plan.yLo) + 3} stroke="#F3EEE0aa" /><text x={sx(n.x)} y={h - 8} textAnchor="middle" fontSize={10} fill="#F3EEE0cc">{n.x}</text></g>)}
      <text x={w / 2} y={h - 0} textAnchor="middle" fontSize={9} fill="#F3EEE0aa">tiempo (días)</text>
      <text x={7} y={10} fontSize={9} fill="#F3EEE0aa">m</text>
      <polyline points={plan.curve.filter((p) => p.x <= day).map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')} fill="none" stroke="#ffffff30" strokeDasharray="2 5" strokeWidth={2} />
      {runs.map((r, i) => <polyline key={i} points={r.pts.join(' ')} fill="none" stroke={TREND_COLOR[r.t]} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />)}
      {plan.nodes.filter((n) => day >= n.x - ARRIVE).map((n) => <circle key={n.x} cx={sx(n.x)} cy={sy(n.y)} r={plan.kind === 'data' ? 4.5 : 3} fill={plan.kind === 'data' ? '#E8B763' : '#d9c4ff'} />)}
      {mk(a, 'A', '#E8B763')}{mk(b, 'B', '#9fe8e4')}
      <line x1={cur.x} x2={cur.x} y1={cur.y} y2={sy(plan.yLo)} stroke="#fff" strokeOpacity={0.45} strokeDasharray="2 3" />
      <line x1={pad.l} x2={cur.x} y1={cur.y} y2={cur.y} stroke="#fff" strokeOpacity={0.45} strokeDasharray="2 3" />
      <circle cx={cur.x} cy={cur.y} r={6} fill="#fff" stroke="#122D30" strokeWidth={2} />
    </svg>
  );
}

/* ------------------------------------------------------------------ pestañas ------------------------------------------------------------------ */
export interface TabsProps {
  plan: TracerPlan;
  day: number;
  live?: { speedKmh: number; distM: number; auto: boolean; goal: boolean };
  a: number | null;
  b: number | null;
  onMark: (which: 'a' | 'b', day: number) => void;
  onClear: () => void;
  onStep?: () => void;
  onAuto?: () => void;
  onBack?: () => void;
  auto?: boolean;
}
export function TracerTabs({ plan, day, live, a, b, onMark, onClear, onStep, onAuto, onBack, auto }: TabsProps) {
  const isAuto = live?.auto ?? !!auto;
  const [tab, setTab] = useState<Tab>('grafica');
  const [help, setHelp] = useState('');
  const answers = useStore((s) => s.progress.tracer);
  const cps = useMemo(() => buildCheckpoints(plan), [plan]);
  const pt = tracerAt(plan, day);
  const rows = progressiveTable(plan, day);
  const near = Math.floor((day + 1e-8) * (plan.kind === 'model' ? 4 : 1)) / (plan.kind === 'model' ? 4 : 1);
  const active = cps.find((c) => !answers[c.id] && Math.abs(day - c.day) <= 0.45 && (c.kind === 'rate' || day < c.revealDay - ARRIVE)) ?? null;
  const seen = useRef<string>('');
  useEffect(() => {
    if (active && seen.current !== active.id) { seen.current = active.id; setTab('reto'); say(active.kind === 'rate' ? 'Punto de control con desafío: antes de ver la tabla, piensa tu respuesta.' : 'Punto de control: predice qué hará el riel antes de avanzar. Puedes equivocarte; después lo comprobamos.', { topic: 'tracer', key: 'cp:' + active.id, priority: 2, cooldown: 8000 }); }
  }, [active]);
  // contraste de predicciones cuando la vagoneta llega al día de revelación
  const revealed = (c: Checkpoint) => !!answers[c.id] && day >= c.revealDay - ARRIVE;
  const lastRev = useRef<string>('');
  useEffect(() => {
    for (const c of cps) {
      const r = answers[c.id];
      if (r && revealed(c) && lastRev.current !== c.id && Math.abs(day - c.revealDay) <= 0.12) {
        lastRev.current = c.id;
        say(`${r.correct ? 'Tu predicción coincidió.' : 'Tu predicción no coincidió, y es útil: ahora tienes evidencia.'} ${c.explain}`, { topic: 'tracer', key: 'rv:' + c.id, priority: 2, cooldown: 6000 });
      }
    }
  }, [day]);
  const ab = a !== null && b !== null ? abAnalysis(plan, a, b) : null;
  const trendSym = pt.trend;
  return (
    <div className="space-y-1.5 text-[12.5px] sm:text-[13px]">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${plan.kind === 'data' ? 'bg-[#E8B763] text-[#122D30]' : 'bg-[#b48cff] text-[#1a1030]'}`}>{plan.kind === 'data' ? 'Riel de datos' : 'Riel de modelo'}</span>
        <span className="font-semibold truncate">{plan.title}</span>
      </div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 tabular-nums" aria-live="off">
        <span>Punto: <strong>({fmtDay(Math.round(day * 100) / 100)}; {fmt2(pt.h)})</strong></span>
        <span>Tiempo: <strong>día {fmtDay(Math.round(day * 100) / 100)}</strong></span>
        <span>Altura: <strong>{fmtMeters2(pt.h)}</strong></span>
        <span style={{ color: active ? undefined : TREND_COLOR[trendSym] }}>Tasa del tramo: <strong>{active ? "Por comprobar" : `${TREND_SYMBOL[trendSym]} ${fmtRate2(pt.segRate)}`}</strong></span>
      </div>
      {!active && plan.q && pt.inst !== null && Math.abs(plan.q.a) > 1e-9 && <div className="text-[#F3EEE0]/85">Pendiente instantánea aquí: <strong>{fmtRate2(pt.inst)}</strong> <span className="text-[#F3EEE0]/60">(≠ tasa media del tramo)</span></div>}
      {live && (
        <div className="grid grid-cols-3 gap-1 text-[11px] text-center" title={TIME_NOTE}>
          <span className="rounded bg-white/10 px-1 py-0.5">⏱ Día<br /><strong>{fmtDay(Math.round(day * 10) / 10)}</strong></span>
          <span className="rounded bg-white/10 px-1 py-0.5">🚃 Velocidad<br /><strong>{Math.round(live.speedKmh)} km/h</strong></span>
          <span className="rounded bg-white/10 px-1 py-0.5">📏 Recorrido<br /><strong>{Math.round(live.distM)} m</strong></span>
        </div>
      )}
      <div role="tablist" aria-label="Información del trazador" className="flex gap-1 flex-wrap">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} type="button" onClick={() => setTab(t.id)}
            className={`min-h-[34px] px-2 rounded-md text-xs font-semibold border ${tab === t.id ? 'bg-[#E8B763] text-[#122D30] border-[#E8B763]' : 'bg-white/10 border-white/25'} ${t.id === 'reto' && active ? 'ring-2 ring-[#7ee08a]' : ''}`}>{t.label}{t.id === 'reto' && active ? ' ●' : ''}</button>
        ))}
      </div>
      {tab === 'grafica' && <TraceGraph plan={plan} day={day} a={a} b={b} />}
      {tab === 'tabla' && (
        <table className="w-full text-left tabular-nums" aria-label="Tabla de valores que se completa al avanzar">
          <thead><tr className="text-[#F3EEE0]/70"><th className="font-normal">Día</th><th className="font-normal">h (m)</th><th className="font-normal">Δh</th><th className="font-normal">Tasa</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.x} className={r.reached ? '' : 'opacity-50'}>
                <td>{r.x} {r.label}</td><td>{r.y === null ? '—' : fmt2(r.y)}</td>
                <td style={{ color: r.trend ? TREND_COLOR[r.trend] : undefined }}>{r.delta === null ? '' : `${TREND_SYMBOL[r.trend!]} ${fmt2(r.delta, { sign: true })}`}</td>
                <td>{r.rate === null ? '' : fmt2(r.rate, { sign: true })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {tab === 'intervalos' && (
        <ul className="space-y-0.5">
          {intervalsOf(plan).map((it, i) => {
            const reached = day >= it.to - ARRIVE;
            const cur = !reached && day >= it.from - ARRIVE;
            return <li key={i} className={reached ? '' : cur ? 'text-[#F3EEE0]' : 'opacity-45'} style={{ color: reached ? TREND_COLOR[it.trend] : undefined }}>{reached ? TREND_SYMBOL[it.trend] : cur ? '…' : '·'} día {it.from}→{it.to}: {reached ? <><strong>{TREND_WORD[it.trend]}</strong> ({fmtRate2(it.rate)})</> : cur ? 'en curso' : 'por recorrer'}</li>;
          })}
          {day >= plan.domain[1] - ARRIVE && <li className="pt-1 text-[#F3EEE0]/90">Resumen: {trendSummary(plan).map((t) => `${TREND_WORD[t.trend]} de ${fmtDay(Math.round(t.from * 100) / 100)} a ${fmtDay(Math.round(t.to * 100) / 100)}`).join('; ')}.</li>}
        </ul>
      )}
      {tab === 'ab' && (
        <div className="space-y-1">
          <div className="flex gap-1.5 flex-wrap">
            <Btn className="!min-h-[36px] !px-3 !text-sm" onClick={() => onMark('a', near)}>Marcar A {a !== null ? `· día ${fmtDay(a)}` : ''}</Btn>
            <Btn className="!min-h-[36px] !px-3 !text-sm" onClick={() => onMark('b', near)}>Marcar B {b !== null ? `· día ${fmtDay(b)}` : ''}</Btn>
            {(a !== null || b !== null) && <Btn className="!min-h-[36px] !px-3 !text-sm" onClick={onClear}>Borrar</Btn>}
          </div>
          {ab && a !== null && b !== null && (
            <div className="space-y-0.5 border-t border-white/15 pt-1">
              <p>A: ({fmtDay(a)}; {fmt2(ab.ya)}) · B: ({fmtDay(b)}; {fmt2(ab.yb)})</p>
              {ab.rate === null ? <p>A y B están en el mismo día: no hay tiempo transcurrido, no se puede calcular la tasa.</p> : (
                <p style={{ color: TREND_COLOR[ab.rate > 1e-9 ? 'aumento' : ab.rate < -1e-9 ? 'disminucion' : 'constante'] }}>Tasa media = {fmt2(ab.delta, { sign: true })} ÷ {fmtDay(ab.days)} = <strong>{fmtRate2(ab.rate)}</strong></p>
              )}
              <p className="text-[#F3EEE0]/70">Es el cambio promedio por día entre A y B{plan.q ? (Math.abs(plan.q.a) < 1e-9 ? '; en una función afín coincide con la pendiente en todos los puntos' : '; en una cuadrática coincide con la pendiente instantánea en el punto medio del intervalo') : ''}.</p>
            </div>
          )}
          {!ab && <p className="text-[#F3EEE0]/75">Detén la vagoneta (o usa «Avanzar un día») y marca dos instantes para comparar.</p>}
        </div>
      )}
      {tab === 'reto' && (
        <div className="space-y-1.5">
          {active ? <CheckpointCard cp={active} /> : <p className="text-[#F3EEE0]/75">Los puntos de control aparecen al pasar por los días {cps.map((c) => c.day).join(', ')}. Registrados: {cps.filter((c) => answers[c.id]).length}/{cps.length}.</p>}
          {cps.filter((c) => answers[c.id] && revealed(c)).map((c) => (
            <p key={c.id} className="rounded bg-black/30 p-1.5" style={{ borderLeft: `3px solid ${answers[c.id].correct ? '#7ee08a' : '#E8B763'}` }}>
              <strong>Día {c.day}:</strong> predijiste «{c.options[answers[c.id].choice]}» → {answers[c.id].correct ? 'coincidió.' : 'no coincidió.'} {gradeCheckpoint(c, answers[c.id].choice).text}
            </p>
          ))}
          {cps.filter((c) => answers[c.id] && !revealed(c)).map((c) => <p key={c.id} className="text-[#F3EEE0]/80">Predicción registrada para el día {c.day}: se contrastará al llegar al día {c.revealDay}.</p>)}
        </div>
      )}
      <div className="flex gap-1.5 flex-wrap items-center">
        {onStep && <Btn className="!min-h-[36px] !px-3 !text-sm" onClick={onStep} disabled={day >= plan.domain[1] - ARRIVE || !!live?.goal}>Avanzar un día</Btn>}
        {onBack && <Btn className="!min-h-[36px] !px-3 !text-sm" onClick={onBack} disabled={day <= plan.domain[0] + ARRIVE}>Retroceder un día</Btn>}
        {onAuto && <Btn kind={isAuto ? 'primary' : 'ghost'} className="!min-h-[36px] !px-3 !text-sm" onClick={onAuto}><Icon name={isAuto ? 'pause' : 'play'} size={14} /> {isAuto ? 'Detener' : 'Recorrido automático'}</Btn>}
        <Btn className="!min-h-[36px] !px-3 !text-sm" onClick={() => setHelp(requestHelp('tracer').text)} title="Pedir ayuda a SINU-01"><Icon name="bulb" size={14} /> Ayuda</Btn>
      </div>
      {help && <p className="rounded bg-[#E8B763]/15 border border-[#E8B763]/40 p-1.5" aria-live="polite">{help}</p>}
      <p className="text-[10.5px] text-[#F3EEE0]/60">{plan.note}</p>
    </div>
  );
}

function CheckpointCard({ cp }: { cp: Checkpoint }) {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <div className="rounded-lg bg-[#7ee08a]/10 border border-[#7ee08a]/50 p-2 space-y-1.5">
      <p className="font-semibold">{cp.question}</p>
      <div className="grid gap-1">
        {cp.options.map((o, i) => (
          <label key={i} className={`flex gap-2 items-center rounded border px-2 py-1 min-h-[36px] cursor-pointer ${pick === i ? 'border-[#E8B763] bg-[#E8B763]/20' : 'border-white/25 bg-white/5'}`}>
            <input type="radio" name={cp.id} checked={pick === i} onChange={() => setPick(i)} className="accent-[#E8B763]" /> <span>{o}</span>
          </label>
        ))}
      </div>
      <Btn kind="primary" className="!min-h-[36px] !px-3 !text-sm" disabled={pick === null} onClick={() => { if (pick !== null) { recordTracerAnswer(cp.id, pick, pick === cp.answer); say('Predicción registrada. No te digo todavía si acertaste: sigue avanzando y compáralo con lo que traza la vagoneta.', { topic: 'tracer', key: 'reg:' + cp.id, priority: 2 }); } }}>Registrar predicción</Btn>
    </div>
  );
}

/* ------------------------------------------------------------------ HUD en la conducción real ------------------------------------------------------------------ */
export function TracerHud() {
  const hud = useHud();
  const m = useMech('tracer', { plan: null as TracerPlan | null, a: null as number | null, b: null as number | null, open: true });
  const forceTouch = useStore((s) => s.settings.forceTouch);
  const touch = isTouchDevice() || forceTouch;
  const [open, setOpen] = useState(!touch);
  const plan = m.plan as TracerPlan | null;
  const markNext = useRef<'a' | 'b'>('a');
  useEffect(() => {
    if (!plan) return;
    const kd = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'n' || e.key === 'N') game?.tracerStep();
      else if (e.key === 't' || e.key === 'T') game?.tracerAuto(!hud.trAuto);
      else if (e.key === 'g' || e.key === 'G') setOpen((o) => !o);
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, [plan, hud.trAuto]);
  if (!plan || hud.trPlan === null || hud.circuitDay === null) return null;
  const day = hud.circuitDay;
  const onMark = (which: 'a' | 'b', d: number) => { markNext.current = which === 'a' ? 'b' : 'a'; setMech('tracer', { [which]: d }); };
  return (
    <div className="absolute right-2 top-40 sm:top-24 w-[min(66vw,21rem)] max-h-[44vh] sm:max-h-[62vh] overflow-y-auto rounded-xl bg-[#071b1d]/90 border border-white/25 p-2 pointer-events-auto text-[#F3EEE0]" aria-label="Panel matemático del trazador" role="region">
      <div className="flex items-center justify-between gap-2 mb-1">
        <strong className="text-[#E8B763] text-xs uppercase tracking-wide">Trazador de funciones</strong>
        <button type="button" className="min-h-[32px] px-2 rounded bg-white/10 border border-white/25 text-xs" aria-expanded={open} onClick={() => setOpen((o) => !o)} title="Mostrar u ocultar (G)">{open ? 'Ocultar' : 'Mostrar'}</button>
      </div>
      {open ? (
        <TracerTabs plan={plan} day={day} live={{ speedKmh: hud.speedKmh, distM: hud.trDist, auto: hud.trAuto, goal: hud.trGoal }} a={m.a} b={m.b} onMark={onMark} onClear={() => setMech('tracer', { a: null, b: null })}
          onStep={() => game?.tracerStep()} onAuto={() => game?.tracerAuto(!hud.trAuto)} />
      ) : (
        <p className="text-xs tabular-nums">Día <strong>{fmtDay(Math.round(day * 10) / 10)}</strong> · {fmtMeters2(tracerAt(plan, day).h)} · <span style={{ color: TREND_COLOR[tracerAt(plan, day).trend] }}>{TREND_SYMBOL[tracerAt(plan, day).trend]} {fmtRate2(tracerAt(plan, day).segRate)}</span></p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ versión simulada (modo accesible 2D y paneles) ------------------------------------------------------------------ */
/** Trazador sin vehículo: el día lo mueve el estudiante (botones, deslizador o teclado). Misma lógica y mismos datos que el HUD. */
export function TracerSim({ plan, day: ext, onDay }: { plan: TracerPlan; day?: number; onDay?: (d: number) => void }) {
  const [own, setOwn] = useState(plan.domain[0]);
  const [ab, setAb] = useState<{ a: number | null; b: number | null }>({ a: null, b: null });
  const [auto, setAuto] = useState(false);
  const day = ext ?? own;
  const set = (d: number) => { let v = Math.max(plan.domain[0], Math.min(plan.domain[1], d)); const current = dayRef.current; if (v > current) { const pending = buildCheckpoints(plan).find(c => c.day >= current - ARRIVE && c.day <= v + ARRIVE && !getState().progress.tracer[c.id]); if (pending) v = pending.day; } setOwn(v); onDay?.(v); };
  const cps = useMemo(() => buildCheckpoints(plan), [plan]);
  const answers = useStore((s) => s.progress.tracer);
  const dayRef = useRef(day);
  dayRef.current = day;
  useEffect(() => {
    if (!auto) return;
    const id = window.setInterval(() => {
      const d = dayRef.current;
      const pending = cps.find((c) => !getState().progress.tracer[c.id] && Math.abs(d - c.day) <= ARRIVE);
      if (pending || d >= plan.domain[1] - 1e-6) { if (!pending) setAuto(false); return; }
      const nextInt = Math.floor(d + 1e-6) + 1;
      const nd = Math.min(nextInt, d + 0.06);
      const snapped = Math.abs(nd - Math.round(nd)) < 0.031 ? Math.round(nd) : nd;
      set(snapped);
    }, 40);
    return () => window.clearInterval(id);
  }, [auto, cps]);
  void answers;
  const step = (dir: 1 | -1) => set(dir > 0 ? Math.floor(day + ARRIVE) + 1 : Math.ceil(day - ARRIVE) - 1);
  return (
    <div className="rounded-xl bg-black/30 border border-white/20 p-2 space-y-2" role="group" aria-label="Trazador de funciones (sin vehículo)">
      <TracerTabs plan={plan} day={day} a={ab.a} b={ab.b} onMark={(w, d) => setAb((s) => ({ ...s, [w]: d }))} onClear={() => setAb({ a: null, b: null })}
        onStep={() => step(1)} onBack={() => step(-1)} onAuto={() => setAuto((v) => !v)} auto={auto} />
      <label className="flex items-center gap-2 text-sm">
        <span className="shrink-0">Día</span>
        <input type="range" min={plan.domain[0]} max={plan.domain[1]} step={0.05} value={day} onChange={(e) => set(Number(e.target.value))} className="flex-1 h-8 accent-[#E8B763]" aria-label="Posición de la vagoneta en días" aria-valuetext={`día ${dayLabel(day)}`} />
        <output className="w-14 text-right tabular-nums">{fmtDay(Math.round(day * 100) / 100)}</output>
      </label>
      <p className="text-xs text-[#F3EEE0]/70">{TIME_NOTE}</p>
    </div>
  );
}
