import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { DAYS, DAYS_SHORT, SIM_NOTICE, computeStats, describeGraph, fmtM, trendOf } from '../data/riverData';
import { closePanel, getState, recordHint, useStore } from '../core/state';
import { audio } from '../audio/audio';
import { voice } from '../audio/voice';
import { extraHints } from '../core/adaptive';

export const click = () => audio.sfx('click');

export function Btn({ children, onClick, kind = 'ghost', disabled, className = '', title, autoFocus }: {
  children: ReactNode; onClick?: () => void; kind?: 'primary' | 'ghost' | 'danger' | 'ok'; disabled?: boolean; className?: string; title?: string; autoFocus?: boolean;
}) {
  const base = 'min-h-[44px] px-4 py-2 rounded-lg font-semibold text-[15px] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#50C8C3] disabled:opacity-40 disabled:cursor-not-allowed select-none';
  const k = {
    primary: 'bg-[#E8B763] text-[#122D30] hover:bg-[#f3c97a] active:scale-[.98]',
    ghost: 'bg-white/10 text-[#F3EEE0] border border-white/25 hover:bg-white/20 active:scale-[.98]',
    danger: 'bg-[#8a2f2f] text-white hover:bg-[#a53a3a]',
    ok: 'bg-[#50C8C3] text-[#0d2224] hover:bg-[#74d9d4] active:scale-[.98]',
  }[kind];
  return (
    <button type="button" autoFocus={autoFocus} title={title} disabled={disabled} className={`${base} ${k} ${className}`} onClick={() => { click(); onClick?.(); }}>
      {children}
    </button>
  );
}

export function Icon({ name, size = 18 }: { name: 'check' | 'cross' | 'info' | 'lock' | 'unlock' | 'up' | 'down' | 'left' | 'right' | 'bulb' | 'close' | 'play' | 'pause' | 'cam' | 'map' | 'book' | 'drone' | 'plus' | 'minus' | 'gear' | 'medal'; size?: number }) {
  const p: Record<string, string> = {
    check: 'M4 12l5 5L20 6', cross: 'M6 6l12 12M18 6L6 18', info: 'M12 8v.01M11 12h1v5h1', lock: 'M7 11V8a5 5 0 0110 0v3M6 11h12v9H6z',
    unlock: 'M7 11V8a5 5 0 019-2M6 11h12v9H6z', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6',
    bulb: 'M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0012 3z', close: 'M6 6l12 12M18 6L6 18',
    play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', cam: 'M4 8h4l2-2h4l2 2h4v11H4zM12 17a3 3 0 100-6 3 3 0 000 6z', map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
    book: 'M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2zM5 18a2 2 0 012-2h12', drone: 'M12 10a2 2 0 100 4 2 2 0 000-4zM5 5l5 5M19 5l-5 5M5 19l5-5M19 19l-5-5M3 5h4M17 5h4M3 19h4M17 19h4',
    plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2', medal: 'M12 14a5 5 0 100-10 5 5 0 000 10zM8 13l-2 8 6-3 6 3-2-8',
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={p[name]} />
    </svg>
  );
}

/* V4 · tipo pedagógico de cada actividad: se muestra como etiqueta para que el estudiante
   distinga diagnóstico, enseñanza, práctica, aplicación, evaluación y profundización. */
const KIND_BY_PANEL: Record<string, { label: string; cls: string }> = {
  s1_diag: { label: 'Diagnóstico (sin nota)', cls: 'bg-[#9fe8e4]/20 text-[#9fe8e4] border-[#9fe8e4]/50' },
  s1_sensor: { label: 'Enseñanza guiada', cls: 'bg-[#50C8C3]/15 text-[#7ff3ee] border-[#50C8C3]/50' },
  s1_ruler: { label: 'Enseñanza guiada', cls: 'bg-[#50C8C3]/15 text-[#7ff3ee] border-[#50C8C3]/50' },
  s1_records: { label: 'Enseñanza guiada', cls: 'bg-[#50C8C3]/15 text-[#7ff3ee] border-[#50C8C3]/50' },
  s1_terminal: { label: 'Enseñanza guiada', cls: 'bg-[#50C8C3]/15 text-[#7ff3ee] border-[#50C8C3]/50' },
  s2_console: { label: 'Construcción guiada', cls: 'bg-[#50C8C3]/15 text-[#7ff3ee] border-[#50C8C3]/50' },
  s3_scanner: { label: 'Práctica con instrumento', cls: 'bg-[#E8B763]/15 text-[#E8B763] border-[#E8B763]/50' },
  s3_rates: { label: 'Práctica con instrumento', cls: 'bg-[#E8B763]/15 text-[#E8B763] border-[#E8B763]/50' },
  s4_lab: { label: 'Experimentación (predice y comprueba)', cls: 'bg-[#E8B763]/15 text-[#E8B763] border-[#E8B763]/50' },
  s5_c1: { label: 'Aplicación', cls: 'bg-[#7ee08a]/15 text-[#7ee08a] border-[#7ee08a]/50' },
  s5_c2: { label: 'Aplicación', cls: 'bg-[#7ee08a]/15 text-[#7ee08a] border-[#7ee08a]/50' },
  s5_c3: { label: 'Aplicación', cls: 'bg-[#7ee08a]/15 text-[#7ee08a] border-[#7ee08a]/50' },
  s5_c4: { label: 'Aplicación', cls: 'bg-[#7ee08a]/15 text-[#7ee08a] border-[#7ee08a]/50' },
  s5_c5: { label: 'Aplicación', cls: 'bg-[#7ee08a]/15 text-[#7ee08a] border-[#7ee08a]/50' },
  s6_claim: { label: 'Evaluación · argumentación', cls: 'bg-[#ff9a6a]/15 text-[#ff9a6a] border-[#ff9a6a]/50' },
  s6_explain: { label: 'Evaluación · informe argumentado', cls: 'bg-[#ff9a6a]/15 text-[#ff9a6a] border-[#ff9a6a]/50' },
  s6_post: { label: 'Verificación final (sin ayudas)', cls: 'bg-[#ff9a6a]/15 text-[#ff9a6a] border-[#ff9a6a]/50' },
  s6_report: { label: 'Informe de la sesión', cls: 'bg-white/10 text-[#F3EEE0] border-white/30' },
  s7: { label: 'Profundización formativa (opcional)', cls: 'bg-[#9fe8e4]/15 text-[#9fe8e4] border-[#9fe8e4]/50' },
};

/** Panel de actividad grande y legible, con cierre accesible. */
export function Shell({ title, subtitle, children, wide = false, dock = false }: { title: string; subtitle?: string; children: ReactNode; wide?: boolean; dock?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const hub = useStore((st) => st.screen === 'hub');
  const panelId = useStore((st) => st.panel);
  const kind = panelId ? KIND_BY_PANEL[panelId.split(':')[0]] : undefined;
  dock = dock && !hub; // en el modo accesible 2D no hay escenario que mostrar: se usa el panel completo
  useEffect(() => {
    if (!dock) ref.current?.focus();
    const kd = (e: KeyboardEvent) => {
      // En partida, Esc lo gestiona el juego; en el modo accesible 2D se gestiona aquí.
      if (e.key === 'Escape' && getState().screen === 'hub') closePanel();
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, []);
  // Modo «acoplado»: el panel ocupa una columna lateral/inferior y deja ver el mecanismo 3D que se está manipulando.
  return (
    <div className={dock ? 'absolute inset-x-0 bottom-0 sm:inset-y-0 sm:left-auto sm:right-0 z-30 flex items-end sm:items-stretch justify-end p-1.5 sm:p-3 pointer-events-none' : 'absolute inset-0 z-30 flex items-center justify-center p-2 sm:p-5 bg-[#071b1d]/70 backdrop-blur-[2px]'} role="dialog" aria-modal={dock ? undefined : 'true'} aria-label={title}>
      <div ref={ref} tabIndex={-1} className={dock
        ? 'panel pointer-events-auto w-full sm:w-[27rem] lg:w-[30rem] max-h-[58vh] sm:max-h-full overflow-y-auto rounded-2xl border border-[#50C8C3]/60 bg-[#0e2a2d]/92 shadow-2xl outline-none'
        : `panel w-full ${wide ? 'max-w-6xl' : 'max-w-3xl'} max-h-full overflow-y-auto rounded-2xl border border-[#50C8C3]/50 bg-[#0e2a2d]/95 shadow-2xl outline-none`}>
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 px-4 sm:px-6 py-3 bg-[#0e2a2d] border-b border-white/15">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#E8B763] leading-tight">{title}</h2>
            {kind && <span className={`inline-block mt-1 mr-2 px-2 py-0.5 rounded-full border text-[11px] font-bold uppercase tracking-wide ${kind.cls}`}>{kind.label}</span>}
            {subtitle && <p className="text-[#F3EEE0]/85 text-sm sm:text-base mt-0.5 inline">{subtitle}</p>}
          </div>
          <Btn onClick={closePanel} className="shrink-0" title="Cerrar (Esc)"><Icon name="close" /> <span className="hidden sm:inline">Cerrar</span></Btn>
        </div>
        <div className="p-4 sm:p-6 text-[#F3EEE0] text-[16px] leading-relaxed space-y-4">{children}</div>
        <p className="px-4 sm:px-6 pb-4 text-xs text-[#F3EEE0]/65">{SIM_NOTICE}</p>
      </div>
    </div>
  );
}

export function Feedback({ ok, text }: { ok: boolean | null; text: string }) {
  // SINU-01 lee la retroalimentación (aciertos, errores y explicaciones); el texto sigue visible siempre
  useEffect(() => {
    if (ok !== null && text) void voice.say(text, { topic: 'feedback', priority: 2, cooldown: 3000, key: 'fb:' + text });
  }, [ok, text]);
  if (ok === null && !text) return <div aria-live="polite" className="min-h-[3rem]" />;
  const good = ok === true;
  return (
    <div aria-live="polite" role="status" className={`flex gap-3 items-start rounded-xl border-2 px-4 py-3 ${ok === null ? 'border-white/30 bg-white/5' : good ? 'border-[#7ee08a] bg-[#1d4a2a]/60' : 'border-[#ff9a6a] bg-[#5a2a1a]/60'}`}>
      <span className={`mt-0.5 shrink-0 rounded-full p-1 ${ok === null ? 'bg-white/20' : good ? 'bg-[#7ee08a] text-[#0b2a14]' : 'bg-[#ff9a6a] text-[#3a1204]'}`}>
        <Icon name={ok === null ? 'info' : good ? 'check' : 'cross'} size={16} />
      </span>
      <div>
        <strong className="block">{ok === null ? 'Información' : good ? 'Correcto' : 'Revisa tu respuesta'}</strong>
        <span>{text}</span>
      </div>
    </div>
  );
}

/** Pistas progresivas; cada nivel nuevo se registra en la evaluación. */
export function Hints({ id, hints: base }: { id: string; hints: string[] }) {
  const [n, setN] = useState(0);
  const used = useStore((s) => s.progress.items[id]?.hints ?? 0);
  const prog = useStore((s) => s.progress);
  // asistencia adaptativa: más ejemplos y demostraciones si la habilidad lo necesita; ninguno si ya la dominas
  const hints = [...base, ...extraHints(id, prog)];
  return (
    <div className="rounded-xl border border-[#E8B763]/50 bg-[#E8B763]/10 p-3">
      <div className="flex items-center gap-3 flex-wrap">
        <Btn onClick={() => { if (n < hints.length) { recordHint(id); void voice.say(hints[n], { topic: 'hint', priority: 1, force: true, key: 'hint:' + id + n }); setN(n + 1); } }} disabled={n >= hints.length}>
          <Icon name="bulb" /> Pedir pista ({n}/{hints.length})
        </Btn>
        <span className="text-sm text-[#F3EEE0]/75">Las pistas son opcionales y no restan puntos de forma oculta; se informan en tu reporte ({used} usadas en total).</span>
      </div>
      {n > 0 && (
        <ol className="mt-2 list-decimal pl-6 space-y-1" aria-live="polite">
          {hints.slice(0, n).map((h, i) => <li key={i}>{h}</li>)}
        </ol>
      )}
    </div>
  );
}

export function Stepper({ value, onChange, min, max, step, label, fmt, signed = false, disabled }: {
  value: number; onChange: (v: number) => void; min: number; max: number; step: number; label: string; fmt?: (v: number) => string; signed?: boolean; disabled?: boolean;
}) {
  const f = fmt ?? ((v: number) => fmtM(v, { sign: signed }));
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1">
      <span id={id} className="text-sm text-[#F3EEE0]/85">{label}</span>
      <div className="flex items-center gap-2">
        <Btn disabled={disabled || value <= min} onClick={() => onChange(Math.max(min, value - step))} title="Disminuir"><Icon name="minus" /></Btn>
        <output aria-live="polite" className="min-w-[6.5rem] text-center text-xl font-bold bg-black/30 rounded-lg px-3 py-2 border border-white/25 tabular-nums">{f(value)}</output>
        <Btn disabled={disabled || value >= max} onClick={() => onChange(Math.min(max, value + step))} title="Aumentar"><Icon name="plus" /></Btn>
      </div>
    </div>
  );
}

export function Choice<T extends string | number>({ options, value, onChange, label, cols = 1, disabled }: {
  options: { v: T; label: string }[]; value: T | null; onChange: (v: T) => void; label?: string; cols?: number; disabled?: boolean;
}) {
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      {label && <legend className="font-semibold mb-1">{label}</legend>}
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
        {options.map((o) => (
          <button key={String(o.v)} type="button" role="radio" aria-checked={value === o.v}
            onClick={() => { click(); onChange(o.v); }}
            className={`min-h-[48px] text-left px-4 py-2 rounded-lg border-2 transition focus-visible:outline-2 focus-visible:outline-[#50C8C3] ${value === o.v ? 'border-[#E8B763] bg-[#E8B763]/20' : 'border-white/25 bg-white/5 hover:bg-white/10'}`}>
            <span className="inline-block w-4 h-4 mr-2 align-middle rounded-full border-2 border-current" style={{ background: value === o.v ? '#E8B763' : 'transparent' }} />
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function DayPicker({ value, onChange, disabled }: { value: number; onChange: (i: number) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Día de la semana" className="flex flex-wrap gap-2">
      {DAYS.map((d, i) => (
        <button key={d} type="button" role="radio" aria-checked={value === i} disabled={disabled} onClick={() => { click(); onChange(i); }}
          className={`min-h-[44px] min-w-[3.4rem] px-3 rounded-lg border-2 font-semibold ${value === i ? 'border-[#E8B763] bg-[#E8B763]/25' : 'border-white/25 bg-white/5 hover:bg-white/10'} disabled:opacity-40`}>
          <span className="sm:hidden">{DAYS_SHORT[i]}</span><span className="hidden sm:inline">{d}</span>
        </button>
      ))}
    </div>
  );
}

/** Entrada decimal con coma o punto. */
export function NumInput({ value, onChange, label, unit = 'm', placeholder }: { value: string; onChange: (v: string) => void; label: string; unit?: string; placeholder?: string }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex flex-col gap-1">
      <span className="text-sm text-[#F3EEE0]/85">{label}</span>
      <span className="flex items-center gap-2">
        <input id={id} inputMode="decimal" autoComplete="off" value={value} placeholder={placeholder ?? 'p. ej. 0,5'} onChange={(e) => onChange(e.target.value)}
          className="w-36 text-xl font-bold bg-black/30 rounded-lg px-3 py-2 border-2 border-white/30 focus:border-[#50C8C3] outline-none tabular-nums text-[#F3EEE0]" />
        <span className="text-lg">{unit}</span>
      </span>
    </label>
  );
}

/* --------------------------------- Gráfica de líneas SVG --------------------------------- */
export interface GraphScale { sx: (i: number) => number; sy: (cm: number) => number; W: number; H: number }
interface GraphProps {
  levels: (number | null)[];
  yMin?: number;
  yMax?: number;
  yStep?: number;
  highlight?: number | null;
  showVars?: boolean;
  showValues?: boolean;
  marker?: number | null; // posición fraccional 0..6 (sincronizada con la vagoneta)
  preview?: { day: number; cm: number } | null;
  onPick?: (day: number, cm: number) => void;
  onAxis?: (axis: 'x' | 'y') => void;
  axisMark?: 'x' | 'y' | null;
  children?: (s: GraphScale) => ReactNode;
  height?: number;
  title?: string;
  textAlt?: boolean;
  compact?: boolean;
}
export function LineGraph(p: GraphProps) {
  const { levels, yMin = 200, yMax = 400, yStep = 20, highlight = null, showVars = false, showValues = true, marker = null, preview = null, onPick, onAxis, axisMark = null, children, title = 'Nivel del agua por día', textAlt = true, compact = false } = p;
  const W = 680;
  const H = p.height ?? (compact ? 260 : 340);
  const ml = 64, mr = 18, mt = 22, mb = 48;
  const sx = (i: number) => ml + (i * (W - ml - mr)) / 6;
  const sy = (cm: number) => mt + ((yMax - cm) * (H - mt - mb)) / (yMax - yMin);
  const ticks: number[] = [];
  for (let v = yMin; v <= yMax; v += yStep) ticks.push(v);
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState(false);
  const pick = (e: React.PointerEvent) => {
    if (!onPick || !svgRef.current) return;
    const r = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    const day = Math.max(0, Math.min(6, Math.round(((x - ml) / (W - ml - mr)) * 6)));
    const raw = yMax - ((y - mt) / (H - mt - mb)) * (yMax - yMin);
    const cm = Math.max(yMin, Math.min(yMax, Math.round(raw / 10) * 10));
    onPick(day, cm);
  };
  const pts = levels.map((v, i) => (v === null ? null : { x: sx(i), y: sy(v), v, i }));
  const complete = levels.every((v) => v !== null);
  const desc = complete ? describeGraph(levels as number[], title) : `${title}. Puntos colocados: ${levels.map((v, i) => (v === null ? null : `${DAYS[i]} ${fmtM(v)}`)).filter(Boolean).join('; ') || 'ninguno'}.`;
  return (
    <div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={desc} className={`w-full rounded-xl bg-[#071b1d] border border-white/20 ${onPick ? 'cursor-crosshair touch-none' : ''}`}
        onPointerDown={(e) => { if (onPick) { setDrag(true); (e.target as Element).setPointerCapture?.(e.pointerId); pick(e); } }}
        onPointerMove={(e) => drag && pick(e)} onPointerUp={() => setDrag(false)} onPointerCancel={() => setDrag(false)}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={ml} x2={W - mr} y1={sy(v)} y2={sy(v)} stroke="#ffffff" strokeOpacity={0.12} />
            <text x={ml - 8} y={sy(v) + 5} textAnchor="end" fontSize="14" fill="#F3EEE0">{(v / 100).toFixed(yStep % 100 === 0 ? 0 : 1).replace('.', ',')}</text>
          </g>
        ))}
        {DAYS_SHORT.map((d, i) => (
          <g key={d}>
            <line x1={sx(i)} x2={sx(i)} y1={mt} y2={H - mb} stroke="#fff" strokeOpacity={0.08} />
            <text x={sx(i)} y={H - mb + 22} textAnchor="middle" fontSize="15" fill="#F3EEE0" fontWeight="600">{d}</text>
          </g>
        ))}
        <g onClick={() => onAxis?.('y')} className={onAxis ? 'cursor-pointer' : ''} role={onAxis ? 'button' : undefined} aria-label={onAxis ? 'Eje vertical' : undefined}>
          <rect x={ml - 44} y={mt - 8} width={50} height={H - mt - mb + 16} fill="transparent" />
          <line x1={ml} x2={ml} y1={mt - 6} y2={H - mb} stroke={axisMark === 'y' ? '#7ee08a' : '#E8B763'} strokeWidth={axisMark === 'y' ? 5 : 3} />
          <text transform={`translate(14 ${(H - mb + mt) / 2}) rotate(-90)`} textAnchor="middle" fontSize="14" fill="#E8B763">Nivel del agua (m)</text>
        </g>
        <g onClick={() => onAxis?.('x')} className={onAxis ? 'cursor-pointer' : ''} role={onAxis ? 'button' : undefined} aria-label={onAxis ? 'Eje horizontal' : undefined}>
          <rect x={ml} y={H - mb - 8} width={W - ml - mr} height={52} fill="transparent" />
          <line x1={ml} x2={W - mr} y1={H - mb} y2={H - mb} stroke={axisMark === 'x' ? '#7ee08a' : '#E8B763'} strokeWidth={axisMark === 'x' ? 5 : 3} />
          <text x={(ml + W - mr) / 2} y={H - 6} textAnchor="middle" fontSize="14" fill="#E8B763">Día de la semana</text>
        </g>
        {pts.map((q, i) => {
          const n = pts[i + 1];
          if (!q || !n) return null;
          const v = n.v - q.v;
          const hl = highlight === i;
          return (
            <g key={'s' + i}>
              <line x1={q.x} y1={q.y} x2={n.x} y2={n.y} stroke={hl ? '#ffffff' : '#50C8C3'} strokeWidth={hl ? 6 : 3.5} strokeDasharray={v < 0 ? '9 5' : v === 0 ? '2 5' : undefined} strokeLinecap="round" />
              {showVars && (
                <text x={(q.x + n.x) / 2} y={(q.y + n.y) / 2 - 10} textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff" stroke="#071b1d" strokeWidth={3} paintOrder="stroke">
                  {trendOf(v) === 'aumento' ? '▲' : trendOf(v) === 'disminucion' ? '▼' : '■'} {fmtM(v, { sign: true, unit: false })}
                </text>
              )}
            </g>
          );
        })}
        {pts.map((q, i) => q && (
          <g key={'p' + i}>
            <circle cx={q.x} cy={q.y} r={8} fill="#E8B763" stroke="#071b1d" strokeWidth={2} />
            {showValues && <text x={q.x} y={q.y - 14} textAnchor="middle" fontSize="13" fontWeight="700" fill="#F3EEE0" stroke="#071b1d" strokeWidth={3} paintOrder="stroke">{fmtM(q.v, { unit: false })}</text>}
          </g>
        ))}
        {preview && (
          <g>
            <line x1={sx(preview.day)} x2={sx(preview.day)} y1={mt} y2={H - mb} stroke="#fff" strokeDasharray="4 4" strokeOpacity={0.7} />
            <line x1={ml} x2={W - mr} y1={sy(preview.cm)} y2={sy(preview.cm)} stroke="#fff" strokeDasharray="4 4" strokeOpacity={0.7} />
            <circle cx={sx(preview.day)} cy={sy(preview.cm)} r={10} fill="none" stroke="#fff" strokeWidth={3} />
            <text x={sx(preview.day) + 14} y={sy(preview.cm) - 12} fontSize="14" fill="#fff" stroke="#071b1d" strokeWidth={3} paintOrder="stroke" fontWeight="700">{DAYS_SHORT[preview.day]} · {fmtM(preview.cm)}</text>
          </g>
        )}
        {marker !== null && complete && (() => {
          const i = Math.max(0, Math.min(5.999, marker));
          const a = Math.floor(i);
          const f = i - a;
          const lv = levels as number[];
          const cm = lv[a] + (lv[a + 1] - lv[a]) * f;
          return (
            <g>
              <line x1={sx(marker)} x2={sx(marker)} y1={mt} y2={H - mb} stroke="#7ee08a" strokeWidth={2} strokeDasharray="5 4" />
              <circle cx={sx(marker)} cy={sy(cm)} r={9} fill="#7ee08a" stroke="#071b1d" strokeWidth={3} />
            </g>
          );
        })()}
        {children?.({ sx, sy, W, H })}
      </svg>
      {textAlt && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-[#50C8C3] min-h-[32px] flex items-center">Alternativa textual de la gráfica (tabla)</summary>
          <table className="mt-2 w-full text-left border-collapse">
            <caption className="sr-only">{title}</caption>
            <thead><tr className="border-b border-white/30"><th className="py-1 pr-2">Día</th><th className="pr-2">Nivel</th><th>Variación desde el día anterior</th></tr></thead>
            <tbody>
              {levels.map((v, i) => (
                <tr key={i} className="border-b border-white/10">
                  <td className="py-1 pr-2">{DAYS[i]}</td>
                  <td className="pr-2">{v === null ? 'sin ubicar' : fmtM(v)}</td>
                  <td>{i === 0 ? '—' : v === null || levels[i - 1] === null ? '—' : `${fmtM(v - (levels[i - 1] as number), { sign: true })} (${trendOf(v - (levels[i - 1] as number)).replace('-', ' ')})`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[#F3EEE0]/80">{desc}</p>
        </details>
      )}
    </div>
  );
}

export function StatsTable({ levels }: { levels: number[] }) {
  const st = computeStats(levels);
  const row = (k: string, v: string) => (
    <div className="flex justify-between gap-3 border-b border-white/10 py-1"><span className="text-[#F3EEE0]/80">{k}</span><strong className="tabular-nums">{v}</strong></div>
  );
  const idxs = (a: number[]) => a.map((i) => DAYS_SHORT[i]).join(' y ');
  return (
    <div className="text-sm">
      {row('Máximo', `${fmtM(st.max)} (${idxs(st.maxIdx)})`)}
      {row('Mínimo', `${fmtM(st.min)} (${idxs(st.minIdx)})`)}
      {row('Rango (máx − mín)', fmtM(st.range))}
      {row('Variación neta (dom − lun)', fmtM(st.net, { sign: true }))}
      {row('Aumentos / disminuciones / sin cambio', `${st.inc} / ${st.dec} / ${st.zero}`)}
      {row('Mayor incremento', st.maxIncIdx === null ? 'ninguno' : `${DAYS_SHORT[st.maxIncIdx]}→${DAYS_SHORT[st.maxIncIdx + 1]} ${fmtM(st.maxIncVal, { sign: true })}`)}
      {row('Mayor disminución', st.maxDecIdx === null ? 'ninguna' : `${DAYS_SHORT[st.maxDecIdx]}→${DAYS_SHORT[st.maxDecIdx + 1]} ${fmtM(st.maxDecVal, { sign: true })}`)}
    </div>
  );
}

export const useDone = (id: string) => useStore((s) => !!s.progress.items[id]?.done);
