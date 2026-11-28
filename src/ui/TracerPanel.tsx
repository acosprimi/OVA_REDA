/**
 * V4 · Panel matemático del trazador (integrado en el HUD durante la conducción real).
 *
 * Muestra, según se necesitan: punto actual (día matemático, altura), distancia física y velocidad
 * del vehículo (magnitudes DISTINTAS del tiempo matemático), gráfica bidimensional interactiva con
 * trazado progresivo, tabla de valores que se completa al pasar cada día, intervalos
 * crecientes/decrecientes/constantes, marcas A/B con su tasa media, predicciones en los puntos de
 * control y ayuda escalonada de SINU-01.
 *
 * En móviles se pliega a una franja compacta que no cubre los controles de conducción.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { DAYS, DAYS_SHORT } from '../data/riverData';
import { fmtNum } from '../data/functions';
import { clearTracerMarks, markTracer, predictTracer, resetTracerTrace, setTracerPanel, useTracer } from '../core/tracer';
import { useHud } from '../game/hud';
import { game } from '../game/game';
import { isTouchDevice } from '../core/config';
import { useKeys } from '../core/mech';
import { useStore } from '../core/state';
import { Btn, Icon } from './components';
import { TutorHelp } from './TutorHelp';

const C_UP = '#50C8C3';
const C_DOWN = '#ff9a6a';
const C_FLAT = '#E8B763';
const sym = (k: string | null) => (k === 'creciente' ? '▲' : k === 'decreciente' ? '▼' : k === 'constante' ? '■' : '·');
const col = (k: string | null) => (k === 'creciente' ? C_UP : k === 'decreciente' ? C_DOWN : k === 'constante' ? C_FLAT : '#9db8ba');

function TraceGraph() {
  const tr = useTracer();
  const [sel, setSel] = useState<number | null>(null);
  const W = 640, H = 300, ml = 56, mr = 14, mt = 18, mb = 40;
  const lo = Math.min(...tr.nodes) - 0.3;
  const hi = Math.max(...tr.nodes) + 0.3;
  const sx = (d: number) => ml + (d * (W - ml - mr)) / 6;
  const sy = (m: number) => mt + ((hi - m) * (H - mt - mb)) / (hi - lo);
  const svgRef = useRef<SVGSVGElement>(null);
  const ticks: number[] = [];
  for (let v = Math.ceil(lo * 2) / 2; v <= hi; v += 0.5) ticks.push(Math.round(v * 100) / 100);
  // trazo progresivo (reducido para el render) coloreado por pendiente local
  const lines = useMemo(() => {
    const s = tr.samples;
    if (s.length < 2) return [];
    const step = Math.max(1, Math.floor(s.length / 240));
    const out: { x1: number; y1: number; x2: number; y2: number; c: string }[] = [];
    for (let i = step; i < s.length; i += step) {
      const a = s[i - step], b = s[i];
      const r = b.day - a.day > 1e-6 ? (b.h - a.h) / (b.day - a.day) : 0;
      out.push({ x1: sx(a.day), y1: sy(a.h), x2: sx(b.day), y2: sy(b.h), c: Math.abs(r) < 1e-9 ? C_FLAT : r > 0 ? C_UP : C_DOWN });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tr.samples, lo, hi]);
  const pick = (e: React.PointerEvent) => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r) return;
    const x = ((e.clientX - r.left) / r.width) * W;
    setSel(Math.max(0, Math.min(6, Math.round(((x - ml) / (W - ml - mr)) * 6 * 2) / 2)));
  };
  const ghost = tr.nodes.map((m, i) => `${sx(i)},${sy(m)}`).join(' ');
  const cur = tr.day !== null && tr.h !== null ? { x: sx(tr.day), y: sy(tr.h) } : null;
  const dayWord = (d: number) => `día ${fmtNum(d, 1)} (${DAYS_SHORT[Math.max(0, Math.min(6, Math.round(d)))]})`;
  return (
    <div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Gráfica del trazador: ${tr.samples.length} puntos dibujados de 0 a ${tr.day !== null ? fmtNum(tr.day, 1) : '0'} días`}
        className="w-full rounded-xl bg-[#071b1d] border border-white/20 cursor-crosshair touch-none" onPointerDown={pick}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={ml} x2={W - mr} y1={sy(v)} y2={sy(v)} stroke="#fff" strokeOpacity={0.1} />
            <text x={ml - 7} y={sy(v) + 4} textAnchor="end" fontSize="12" fill="#F3EEE0">{fmtNum(v, 1)}</text>
          </g>
        ))}
        {DAYS_SHORT.map((d, i) => (
          <g key={d}>
            <line x1={sx(i)} x2={sx(i)} y1={mt} y2={H - mb} stroke="#fff" strokeOpacity={0.08} />
            <text x={sx(i)} y={H - mb + 18} textAnchor="middle" fontSize="13" fill="#F3EEE0" fontWeight={600}>{d}</text>
            <text x={sx(i)} y={H - 6} textAnchor="middle" fontSize="10" fill="#F3EEE0" opacity={0.6}>{i}</text>
          </g>
        ))}
        <line x1={ml} x2={ml} y1={mt - 4} y2={H - mb} stroke="#E8B763" strokeWidth={2.5} />
        <line x1={ml} x2={W - mr} y1={H - mb} y2={H - mb} stroke="#E8B763" strokeWidth={2.5} />
        <text transform={`translate(13 ${(H - mb + mt) / 2}) rotate(-90)`} textAnchor="middle" fontSize="12" fill="#E8B763">Altura (m)</text>
        {/* recorrido completo de referencia (fantasma) */}
        <polyline points={ghost} fill="none" stroke="#ffffff" strokeOpacity={0.28} strokeDasharray="3 6" strokeWidth={2} />
        {/* trazo progresivo de la vagoneta */}
        {lines.map((l, i) => <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={l.c} strokeWidth={4} strokeLinecap="round" />)}
        {/* marcas A/B */}
        {tr.a && <g><line x1={sx(tr.a.day)} x2={sx(tr.a.day)} y1={mt} y2={H - mb} stroke={C_FLAT} strokeDasharray="4 4" /><circle cx={sx(tr.a.day)} cy={sy(tr.a.h)} r={7} fill={C_FLAT} stroke="#071b1d" strokeWidth={2} /><text x={sx(tr.a.day)} y={sy(tr.a.h) - 11} textAnchor="middle" fontSize="13" fontWeight={800} fill={C_FLAT}>A</text></g>}
        {tr.b && <g><line x1={sx(tr.b.day)} x2={sx(tr.b.day)} y1={mt} y2={H - mb} stroke="#9fe8e4" strokeDasharray="4 4" /><circle cx={sx(tr.b.day)} cy={sy(tr.b.h)} r={7} fill="#9fe8e4" stroke="#071b1d" strokeWidth={2} /><text x={sx(tr.b.day)} y={sy(tr.b.h) - 11} textAnchor="middle" fontSize="13" fontWeight={800} fill="#9fe8e4">B</text></g>}
        {/* predicciones: anillos en los días objetivo */}
        {tr.checkpoints.map((cp, i) => (
          <circle key={i} cx={sx(cp.target)} cy={sy(tr.nodes[cp.target] ?? hi)} r={10} fill="none" strokeWidth={2.5}
            stroke={cp.status === 'resuelta' ? (cp.ok ? '#7ee08a' : '#ff9a6a') : cp.status === 'abierto' ? '#E8B763' : '#ffffff55'} strokeDasharray={cp.status === 'espera' ? '2 4' : undefined} />
        ))}
        {sel !== null && <g><line x1={sx(sel)} x2={sx(sel)} y1={mt} y2={H - mb} stroke="#fff" strokeOpacity={0.5} strokeDasharray="2 3" /><circle cx={sx(sel)} cy={sy(tr.nodes[Math.round(sel)] ?? hi)} r={5} fill="none" stroke="#fff" strokeWidth={2} /></g>}
        {cur && <g><circle cx={cur.x} cy={cur.y} r={8} fill="#7ee08a" stroke="#071b1d" strokeWidth={3} /></g>}
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-[#F3EEE0]/80">Toca la gráfica para elegir un día{sel !== null ? `: ${dayWord(sel)}` : ''}.</span>
        <Btn className="!min-h-[36px] !px-2" onClick={() => (sel !== null ? setSel(null) : undefined)} disabled={sel === null}>Quitar selección</Btn>
      </div>
    </div>
  );
}

export function TracerPanel() {
  const tr = useTracer();
  const hud = useHud();
  const touch = useStore((s) => s.settings.forceTouch) || isTouchDevice();
  const [open, setOpen] = useState(tr.panelOpen);
  const [predTxt, setPredTxt] = useState<Record<number, string>>({});
  const autoShown = useRef(false);
  useEffect(() => setTracerPanel(open), [open]);
  useEffect(() => {
    // la primera vez que el trazador se activa en la sesión, el panel se abre solo una vez
    if (tr.active && tr.everActive && !autoShown.current && !open) {
      autoShown.current = true;
      setOpen(true);
    }
  }, [tr.active, tr.everActive, open]);
  useKeys({
    a: () => markTracer('a'),
    b: () => markTracer('b'),
    t: () => setOpen((o) => !o),
  }, open || hud.tracerOn);
  if (!hud.tracerOn && !tr.active) return null;
  const openCp = tr.checkpoints.findIndex((cp) => cp.status === 'abierto');
  const fmtRate = (r: number | null) => (r === null ? '—' : `${r > 0 ? '+' : r < 0 ? '\u2212' : ''}${fmtNum(Math.abs(r), 2)} m/día`);
  const chip = (
    <div className={`pointer-events-auto flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm shadow-lg bg-[#071b1d]/90 ${tr.active ? 'border-[#50C8C3]/70 text-[#F3EEE0]' : 'border-white/25 text-[#F3EEE0]/80'}`}>
      <span className={`inline-block w-2.5 h-2.5 rounded-full ${tr.active ? 'bg-[#7ee08a] animate-pulse' : 'bg-white/30'}`} aria-hidden />
      <span className="tabular-nums" aria-live="polite">
        {tr.day !== null ? <>día {fmtNum(tr.day, 1)} · {fmtNum(tr.h ?? 0, 2)} m · {Math.round(tr.vKmh)} km/h</> : 'Trazador listo'}
      </span>
      <button type="button" className="underline font-semibold min-h-[32px]" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {open ? 'Cerrar panel' : 'Panel matemático'}
      </button>
    </div>
  );
  const panelPos = touch
    ? 'absolute inset-x-2 bottom-[13.5rem] max-h-[44vh]'
    : 'absolute left-2 top-[7rem] w-[25.5rem] max-h-[calc(100%-17rem)]';
  return (
    <>
      <div className={touch ? 'absolute inset-x-2 bottom-[13.5rem] flex justify-center pointer-events-none z-20' : 'absolute left-2 top-[7rem] pointer-events-none z-20'}>
        {!open && chip}
      </div>
      {open && (
        <div className={`${panelPos} pointer-events-auto z-20 overflow-y-auto rounded-2xl border border-[#50C8C3]/60 bg-[#0e2a2d]/95 shadow-2xl p-3 space-y-3 text-[#F3EEE0]`} role="region" aria-label="Panel matemático del trazador">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-black text-[#E8B763] leading-tight">Trazador matemático <span className="text-xs font-semibold text-[#50C8C3]">· la vagoneta dibuja la gráfica</span></h3>
              <p className="text-xs text-[#F3EEE0]/80">{tr.source === 'experimental' ? 'Riel de datos EXPERIMENTAL (tus valores modificados)' : 'Riel de DATOS oficiales (simulados)'} · línea discontinua: recorrido completo</p>
            </div>
            <Btn className="!px-2 !min-h-[36px]" onClick={() => setOpen(false)} title="Cerrar panel (T)"><Icon name="close" size={14} /></Btn>
          </div>

          {/* Punto actual: tres magnitudes diferenciadas */}
          <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
            <div className="rounded-lg bg-black/30 p-1.5" title="Tiempo matemático representado en la gráfica (0 a 6 días) y altura del riel en metros">
              <div className="text-[#50C8C3] uppercase tracking-wide">Punto actual</div>
              <div className="text-sm font-bold tabular-nums" aria-live="polite">{tr.day !== null ? `día ${fmtNum(tr.day, 1)}` : '—'}</div>
              <div className="text-sm font-bold tabular-nums text-[#E8B763]">{tr.h !== null ? `${fmtNum(tr.h, 2)} m` : '—'}</div>
            </div>
            <div className="rounded-lg bg-black/30 p-1.5" title="Distancia física que ha recorrido el vehículo sobre el riel (no son días ni metros de la gráfica)">
              <div className="text-[#50C8C3] uppercase tracking-wide">Distancia física</div>
              <div className="text-sm font-bold tabular-nums">{Math.round(tr.distM)} m</div>
              <div className="text-[10px] text-[#F3EEE0]/60">sobre el riel</div>
            </div>
            <div className="rounded-lg bg-black/30 p-1.5" title="Velocidad física del vehículo: no confundir con la tasa de variación (m/día)">
              <div className="text-[#50C8C3] uppercase tracking-wide">Velocidad</div>
              <div className="text-sm font-bold tabular-nums">{Math.round(tr.vKmh)} km/h</div>
              <div className="text-[10px] text-[#F3EEE0]/60">del vehículo</div>
            </div>
          </div>

          <TraceGraph />

          {/* Marcas A/B y tasa media */}
          <div className="rounded-xl bg-black/25 p-2 space-y-1.5">
            <div className="flex flex-wrap gap-1.5">
              <Btn className="!min-h-[38px]" onClick={() => markTracer('a')} title="Marca A en el día más cercano (tecla A)">Marcar A aquí{tr.a ? ` · ${DAYS_SHORT[tr.a.day]}` : ''}</Btn>
              <Btn className="!min-h-[38px]" onClick={() => markTracer('b')} title="Marca B en el día más cercano (tecla B)">Marcar B aquí{tr.b ? ` · ${DAYS_SHORT[tr.b.day]}` : ''}</Btn>
              {(tr.a || tr.b) && <Btn className="!min-h-[38px]" onClick={clearTracerMarks}>Borrar</Btn>}
            </div>
            {tr.a && tr.b && (
              <p className="text-sm" aria-live="polite">
                A = ({DAYS_SHORT[tr.a.day]}, {fmtNum(tr.a.h, 2)} m) · B = ({DAYS_SHORT[tr.b.day]}, {fmtNum(tr.b.h, 2)} m).
                {tr.rateAB === null
                  ? ' Mismo día: sin tiempo transcurrido no hay tasa.'
                  : <> Tasa media = ({fmtNum(tr.b.h, 2)} − {fmtNum(tr.a.h, 2)}) ÷ {fmtNum(tr.b.day - tr.a.day, 1)} = <strong style={{ color: col(tr.rateAB > 1e-9 ? 'creciente' : tr.rateAB < -1e-9 ? 'decreciente' : 'constante') }}>{fmtRate(tr.rateAB)}</strong>.</>}
              </p>
            )}
          </div>

          {/* Tabla progresiva + intervalos */}
          <details open={!touch}>
            <summary className="cursor-pointer text-sm font-semibold text-[#50C8C3] min-h-[32px] flex items-center">Tabla de valores e intervalos ({tr.table.filter((v) => v !== null).length}/7 días)</summary>
            <table className="w-full text-xs mt-1 border-collapse">
              <thead><tr className="border-b border-white/25"><th className="py-1 text-left">Día</th><th className="text-left">Altura</th><th className="text-left">Intervalo</th><th className="text-left">Tasa (m/día)</th></tr></thead>
              <tbody>
                {tr.table.map((v, i) => {
                  const sg = i < 6 ? tr.segs[i] : null;
                  return (
                    <tr key={i} className="border-b border-white/10">
                      <td className="py-0.5">{i} · {DAYS_SHORT[i]}</td>
                      <td className="tabular-nums">{v === null ? '·' : `${fmtNum(v, 2)} m`}</td>
                      <td>{sg ? <span style={{ color: col(sg.kind) }}>{sym(sg.kind)} {sg.kind}</span> : '—'}</td>
                      <td className="tabular-nums">{sg && sg.rate !== null ? fmtRate(sg.rate) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </details>

          {/* Punto de control: predicción */}
          {openCp >= 0 && (
            <div className="rounded-xl border-2 border-[#E8B763] bg-[#E8B763]/15 p-2.5 space-y-1.5">
              <p className="text-sm font-bold text-[#E8B763]">Punto de control: predice antes de llegar</p>
              <p className="text-sm">Cuando la vagoneta pase por el día {tr.checkpoints[openCp].target} ({DAYS[tr.checkpoints[openCp].target]}), ¿qué altura marcará el riel?</p>
              <div className="flex items-center gap-2">
                <input inputMode="decimal" value={predTxt[openCp] ?? ''} onChange={(e) => setPredTxt({ ...predTxt, [openCp]: e.target.value })}
                  placeholder="p. ej. 3,1" aria-label="Predicción de altura en metros"
                  className="w-28 text-lg font-bold bg-black/30 rounded-lg px-3 py-1.5 border-2 border-white/30 focus:border-[#E8B763] outline-none tabular-nums" />
                <span>m</span>
                <Btn kind="primary" className="!min-h-[38px]" disabled={!(predTxt[openCp] ?? '').trim()} onClick={() => {
                  const v = parseFloat((predTxt[openCp] ?? '').replace(',', '.'));
                  if (!Number.isNaN(v)) predictTracer(openCp, v);
                }}>Registrar predicción</Btn>
              </div>
              <p className="text-xs text-[#F3EEE0]/70">Puedes equivocarte: la idea es que el recorrido ponga a prueba tu idea.</p>
            </div>
          )}
          {tr.checkpoints.filter((cp) => cp.status === 'resuelta').map((cp, i) => (
            <p key={i} className={`text-sm rounded-lg px-2 py-1.5 border ${cp.ok ? 'border-[#7ee08a] bg-[#1d4a2a]/50' : 'border-[#ff9a6a] bg-[#5a2a1a]/50'}`} role="status">
              {cp.ok ? '✓ Predicción acertada' : cp.prediction !== null ? '✗ Tu predicción no coincidió' : 'Llegaste al punto de control sin registrar predicción'}:
              el día {cp.target} marcó <strong>{fmtNum(tr.nodes[cp.target], 2)} m</strong>{cp.prediction !== null ? <> (predijiste {fmtNum(cp.prediction, 2)} m)</> : null}.
            </p>
          ))}
          {tr.done && <p className="text-sm font-semibold text-[#7ee08a]" role="status">Recorrido completo: la gráfica quedó trazada de lunes a domingo.</p>}

          {/* Conducción: días y automático */}
          <div className="flex flex-wrap gap-1.5">
            <Btn className="!min-h-[38px]" onClick={() => game?.driveToDay(Math.max(0, Math.floor((tr.day ?? 0) - 0.001)))} title="Recorrido automático hasta el día anterior">← Día −1</Btn>
            <Btn className="!min-h-[38px]" onClick={() => game?.driveToDay(Math.min(6, Math.floor((tr.day ?? -0.001) + 1.001)))} title="Recorrido automático hasta el día siguiente">Día +1 →</Btn>
            <Btn kind={hud.auto ? 'ok' : 'ghost'} className="!min-h-[38px]" onClick={() => game?.toggleAuto()} title="Recorrido automático opcional hasta el final">{hud.auto ? 'Detener avance' : 'Avance automático'}</Btn>
            <Btn className="!min-h-[38px]" onClick={resetTracerTrace} title="Borra el trazo para repetir el recorrido (la vagoneta no se mueve)">Reiniciar trazo</Btn>
          </div>
          <TutorHelp id="tracer" />
          <p className="text-[10px] text-[#F3EEE0]/60">▲ creciente · ▼ decreciente · ■ constante. El color del trazo indica el sentido de la variación; la altura se toma de los nodos del riel, nunca de la inclinación física de la vagoneta.</p>
        </div>
      )}
    </>
  );
}
