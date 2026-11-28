/**
 * V4 · Estación 7 opcional · Centro de modelación matemática.
 * Cada desafío sigue el ciclo Predecir → Observar → Explicar → Aplicar. Los instrumentos (reguladores a, b, c) escriben en el
 * mech 's7' y el escenario 3D (riel violeta, mandos, vértice, barras de error) responde de inmediato. Sin cuestionarios convencionales.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EX_QUAD, FN_DOMAIN, SAFE, axisOfSymmetry, concavity, consecutiveRatesQ, dailyValues, describeFn, evalQ, extremaInDomain, fmt2, fmtDay, fmtMeters2, fmtRate2, formulaText, interpAtCm,
  isRecordDay, kindOf, mae, maeOf, maxAbsError, meanRateQ, mirrorX, modelErrors, monotonicIntervals, parseModelNumber, sampleFn, slopeAt, vertex, type Quad,
} from '../../data/functions';
import { DAYS, DAYS_SHORT, OFFICIAL_CM, describeGraph } from '../../data/riverData';
import {
  EXPLAIN_MIN, LEVELS7, LEVEL_BY_ID, LEVEL_IDS, PHASES, RUBRIC4, RUBRIC_MAX, checkClassify, checkMulti, checkNum, levelDone, levelPhaseState, levelUnlocked, recordTaskAttempt, referenceFits,
  rubricTotal, s7ReportText, s7Summary, tagError, type ApplyTask, type LevelId, type Phase4,
} from '../../data/station7';
import { dataPlan, modelPlan, TREND_COLOR, TREND_SYMBOL, TREND_WORD } from '../../data/tracer';
import { canOpenPanel, getState, openPanel, patchS7, say, useStore } from '../../core/state';
import { getMech, setMech, useFocus, useMech } from '../../core/mech';
import { S7_INIT, adjust, lockFor, setModel, setParam, stepOf, type S7Bag } from '../../core/s7ctl';
import { requestHelp, sayRelation } from '../../core/mediator';
import { audio } from '../../audio/audio';
import { Btn, Icon, Shell } from '../components';
import { TracerSim } from '../Tracer';

/* ------------------------------------------------------------------ gráfica de función ------------------------------------------------------------------ */
const GW = 320;
const GH = 200;
function FnGraph({ q, curve, data, marks, tangent, vertexOn, errors }: { q: Quad | null; curve: 'model' | 'data'; data: boolean; marks: { a: number | null; b: number | null }; tangent: number | null; vertexOn: boolean; errors: boolean }) {
  const pad = { l: 36, r: 10, t: 10, b: 26 };
  const sx = (x: number) => pad.l + (x / 6) * (GW - pad.l - pad.r);
  const pts = curve === 'data' || !q ? OFFICIAL_CM.map((v, i) => ({ x: i, y: v / 100 })) : sampleFn(q, 0, 6, 12);
  // eje vertical adaptado al riel (siempre incluye 1 a 4 m para mantener una referencia estable)
  const all = pts.map((p) => p.y).concat(data || curve === 'data' ? OFFICIAL_CM.map((c) => c / 100) : [], [1, 4]);
  const yMin = Math.floor(Math.min(...all) - 0.25);
  const yMax = Math.ceil(Math.max(...all) + 0.25);
  const sy = (y: number) => pad.t + (1 - (y - yMin) / (yMax - yMin)) * (GH - pad.t - pad.b);
  const stepY = yMax - yMin > 12 ? 4 : yMax - yMin > 7 ? 2 : 1;
  const hOf = (x: number) => (curve === 'data' || !q ? interpAtCm(OFFICIAL_CM, x) : evalQ(q, x));
  const v = q ? vertex(q) : null;
  const ticks: number[] = [];
  for (let y = Math.ceil(yMin / stepY) * stepY; y <= yMax; y += stepY) ticks.push(y);
  const stroke = curve === 'data' ? '#E8B763' : '#b48cff';
  return (
    <svg viewBox={`0 0 ${GW} ${GH}`} className="w-full h-auto rounded-lg bg-black/25" role="img" aria-label={q ? `Gráfica de ${formulaText(q)}` : 'Gráfica por tramos de los siete registros simulados'}>
      {ticks.map((y) => <g key={y}><line x1={pad.l} x2={GW - pad.r} y1={sy(y)} y2={sy(y)} stroke="#ffffff22" /><text x={pad.l - 4} y={sy(y) + 4} textAnchor="end" fontSize={10} fill="#F3EEE0cc">{y}</text></g>)}
      {[0, 1, 2, 3, 4, 5, 6].map((x) => <g key={x}><line x1={sx(x)} x2={sx(x)} y1={sy(yMin)} y2={sy(yMin) + 3} stroke="#F3EEE0aa" /><text x={sx(x)} y={GH - 11} textAnchor="middle" fontSize={10} fill="#F3EEE0cc">{x}</text></g>)}
      <text x={GW / 2} y={GH - 1} textAnchor="middle" fontSize={9} fill="#F3EEE0aa">tiempo (días)</text><text x={4} y={10} fontSize={9} fill="#F3EEE0aa">altura (m)</text>
      {vertexOn && v && v.x >= 0 && v.x <= 6 && <line x1={sx(v.x)} x2={sx(v.x)} y1={sy(yMin)} y2={sy(yMax)} stroke="#fff" strokeOpacity={0.5} strokeDasharray="4 4" />}
      <polyline points={pts.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')} fill="none" stroke={stroke} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
      {data && curve !== 'data' && q && errors && OFFICIAL_CM.map((c, i) => <line key={i} x1={sx(i)} x2={sx(i)} y1={sy(c / 100)} y2={sy(evalQ(q, i))} stroke={evalQ(q, i) > c / 100 ? '#ff9a6a' : '#50C8C3'} strokeWidth={3} />)}
      {(data || curve === 'data') && OFFICIAL_CM.map((c, i) => <circle key={i} cx={sx(i)} cy={sy(c / 100)} r={5} fill="#E8B763" stroke="#122D30" strokeWidth={1.5}><title>{`Registro simulado, día ${i}: ${fmtMeters2(c / 100)}`}</title></circle>)}
      {vertexOn && v && v.x >= 0 && v.x <= 6 && <circle cx={sx(v.x)} cy={sy(v.y)} r={5.5} fill="#ffe28a" stroke="#122D30" strokeWidth={1.5} />}
      {marks.a !== null && marks.b !== null && marks.a !== marks.b && <line x1={sx(marks.a)} y1={sy(hOf(marks.a))} x2={sx(marks.b)} y2={sy(hOf(marks.b))} stroke="#ff7a4a" strokeWidth={2.5} strokeDasharray="6 3"><title>Secante: tasa media entre A y B</title></line>}
      {q && tangent !== null && (() => {
        const m = slopeAt(q, tangent);
        const y0 = evalQ(q, tangent);
        const xa = Math.max(0, tangent - 1.2);
        const xb = Math.min(6, tangent + 1.2);
        return <g><line x1={sx(xa)} y1={sy(y0 + m * (xa - tangent))} x2={sx(xb)} y2={sy(y0 + m * (xb - tangent))} stroke="#fff" strokeWidth={2} /><circle cx={sx(tangent)} cy={sy(y0)} r={4} fill="#fff" /></g>;
      })()}
      {([['a', 'A', '#E8B763'], ['b', 'B', '#9fe8e4']] as const).map(([k, l, col]) => marks[k] !== null && <g key={k}><circle cx={sx(marks[k]!)} cy={sy(hOf(marks[k]!))} r={5} fill={col} stroke="#122D30" /><text x={sx(marks[k]!)} y={sy(hOf(marks[k]!)) - 8} textAnchor="middle" fontWeight={800} fontSize={13} fill={col}>{l}</text></g>)}
    </svg>
  );
}

/* ------------------------------------------------------------------ tablas ------------------------------------------------------------------ */
function ValueTable({ q, level }: { q: Quad; level: LevelId }) {
  const rows = dailyValues(q);
  const rates = consecutiveRatesQ(q);
  const err = level === 'l5' ? modelErrors(OFFICIAL_CM, q) : null;
  return (
    <table className="w-full text-sm tabular-nums" aria-label="Tabla de valores del modelo">
      <thead><tr className="text-[#F3EEE0]/70 text-left"><th className="font-normal">Día</th><th className="font-normal">h(x) m</th><th className="font-normal">Tasa vs día anterior</th>{err && <><th className="font-normal">Dato</th><th className="font-normal">Error</th></>}</tr></thead>
      <tbody>
        {rows.map((r, i) => {
          const rate = i > 0 ? rates[i - 1] : null;
          const t = rate === null ? null : rate > 1e-9 ? 'aumento' : rate < -1e-9 ? 'disminucion' : 'constante';
          return (
            <tr key={r.x}><td>{r.x} {DAYS_SHORT[r.x]}</td><td>{fmt2(r.y)}</td>
              <td style={{ color: t ? TREND_COLOR[t] : undefined }}>{rate === null ? '' : `${TREND_SYMBOL[t!]} ${fmt2(rate, { sign: true })}`}</td>
              {err && <><td>{fmt2(err[i].observed)}</td><td style={{ color: err[i].error > 0 ? '#ff9a6a' : '#50C8C3' }}>{fmt2(err[i].error, { sign: true })}</td></>}</tr>
          );
        })}
      </tbody>
    </table>
  );
}
function DataTable() {
  return (
    <table className="w-full text-sm tabular-nums" aria-label="Tabla de los siete registros simulados">
      <thead><tr className="text-[#F3EEE0]/70 text-left"><th className="font-normal">Día</th><th className="font-normal">Registro (m)</th><th className="font-normal">Tasa del tramo anterior</th></tr></thead>
      <tbody>{OFFICIAL_CM.map((c, i) => {
        const r = i > 0 ? (c - OFFICIAL_CM[i - 1]) / 100 : null;
        const t = r === null ? null : r > 0 ? 'aumento' : r < 0 ? 'disminucion' : 'constante';
        return <tr key={i}><td>{i} {DAYS_SHORT[i]}</td><td>{fmt2(c / 100)}</td><td style={{ color: t ? TREND_COLOR[t] : undefined }}>{r === null ? '' : `${TREND_SYMBOL[t!]} ${fmt2(r, { sign: true })}`}</td></tr>;
      })}</tbody>
    </table>
  );
}

/* ------------------------------------------------------------------ instrumentos ------------------------------------------------------------------ */
const PNAME = { a: 'a · curvatura', b: 'b · pendiente', c: 'c · altura inicial' } as const;
function ParamControl({ k, level }: { k: 'a' | 'b' | 'c'; level: LevelId }) {
  const m = useMech('s7', S7_INIT as unknown as Record<string, unknown>) as unknown as S7Bag;
  const locked = m.lock[k] || m.waiting;
  const [lo, hi] = SAFE[k];
  const step = stepOf(level, k);
  const name = level === 'l2' && k === 'b' ? 'Pendiente (b · m/día)' : level === 'l2' && k === 'c' ? 'Altura inicial (c · m)' : level === 'l1' ? 'Altura inicial (c · m)' : PNAME[k];
  return (
    <div className={`rounded-lg p-2 ${locked ? 'opacity-50' : 'bg-white/5'}`} role="group" aria-label={name}>
      <div className="flex items-center gap-2">
        <span className="text-sm flex-1">{name}</span>
        <Btn className="!px-2 !min-h-[40px]" disabled={locked} onClick={() => adjust(k, -1)} title={`Disminuir ${k}`}><Icon name="minus" size={16} /></Btn>
        <output aria-live="polite" className="min-w-[4.2rem] text-center text-lg font-bold bg-black/30 rounded-lg px-2 py-1 border border-white/25 tabular-nums">{fmt2(m.q[k])}</output>
        <Btn className="!px-2 !min-h-[40px]" disabled={locked} onClick={() => adjust(k, 1)} title={`Aumentar ${k}`}><Icon name="plus" size={16} /></Btn>
      </div>
      <input type="range" disabled={locked} min={lo} max={hi} step={step} value={m.q[k]} onChange={(e) => { const ok = setParam(k, Number(e.target.value)); if (!ok && !locked) adjust(k, Number(e.target.value) > m.q[k] ? 1 : -1); }} className="w-full h-7 accent-[#b48cff]" aria-label={`${name}, de ${fmt2(lo)} a ${fmt2(hi)}`} aria-valuetext={fmt2(m.q[k])} />
      {m.lock[k] && !m.waiting && <p className="text-xs text-[#F3EEE0]/70">Bloqueado en este desafío.</p>}
    </div>
  );
}
const touch = () => { const m = { ...S7_INIT, ...getMech('s7') } as unknown as S7Bag; setMech('s7', { touched: m.touched + 1 }); };

function IntervalPick({ level }: { level: LevelId }) {
  const m = useMech('s7', S7_INIT as unknown as Record<string, unknown>) as unknown as S7Bag;
  const [cursor, setCursor] = useState(1.5);
  const sel = (k: 'a' | 'b', v: number) => { setMech('s7', { [k]: v }); touch(); audio.sfx('click'); };
  const h = m.curve === 'data' ? interpAtCm(OFFICIAL_CM, cursor) : evalQ(m.q, cursor);
  const isRec = isRecordDay(cursor);
  const f = (v: number | null) => (v === null ? '' : String(v));
  const rate = m.a !== null && m.b !== null && m.a !== m.b ? (m.curve === 'data' ? interpAtCm(OFFICIAL_CM, m.b) - interpAtCm(OFFICIAL_CM, m.a) : meanRateQ(m.q, m.a, m.b) * (m.b - m.a)) / (m.b - m.a) : null;
  const tcur = Math.min(6, Math.max(0, cursor));
  return (
    <div className="space-y-2 rounded-lg bg-white/5 p-2">
      <div className="grid grid-cols-2 gap-2">
        {(['a', 'b'] as const).map((k) => (
          <label key={k} className="text-sm">Marca {k.toUpperCase()} (día)
            <select value={f(m[k])} onChange={(e) => sel(k, Number(e.target.value))} className="mt-1 w-full min-h-[44px] rounded-lg bg-[#071b1d] border-2 border-white/25 px-2">
              <option value="" disabled>elige…</option>{DAYS.map((d, i) => <option key={d} value={i}>{i} · {d}</option>)}
            </select>
          </label>
        ))}
      </div>
      {rate !== null && m.a !== null && m.b !== null && (
        <p style={{ color: TREND_COLOR[rate > 1e-9 ? 'aumento' : rate < -1e-9 ? 'disminucion' : 'constante'] }}>Tasa media [{m.a}, {m.b}] = ({fmt2(m.curve === 'data' ? interpAtCm(OFFICIAL_CM, m.b) : evalQ(m.q, m.b))} − {fmt2(m.curve === 'data' ? interpAtCm(OFFICIAL_CM, m.a) : evalQ(m.q, m.a))}) ÷ {m.b - m.a} = <strong>{fmtRate2(rate)}</strong></p>
      )}
      {m.a !== null && m.b !== null && m.a === m.b && <p className="text-sm text-[#ff9a6a]">A y B coinciden: no hay tiempo transcurrido, no se puede calcular la tasa media.</p>}
      {level === 'l3' && (
        <div className="space-y-1">
          <label className="flex items-center gap-2 text-sm"><span>Cursor (día)</span>
            <input type="range" min={0} max={6} step={0.25} value={cursor} onChange={(e) => { setCursor(Number(e.target.value)); touch(); }} className="flex-1 h-8 accent-[#E8B763]" aria-label="Cursor entre registros" aria-valuetext={`día ${fmtDay(cursor)}`} />
            <output className="w-10 text-right tabular-nums">{fmtDay(cursor)}</output></label>
          <p className={`rounded p-1.5 text-sm ${isRec ? 'bg-[#E8B763]/20 border border-[#E8B763]/60' : 'bg-white/10 border border-dashed border-white/40'}`}>
            Día {fmtDay(tcur)}: {fmt2(h)} m — <strong>{isRec ? 'REGISTRO simulado (dato)' : 'INTERPOLACIÓN lineal (estimación, no es un registro)'}</strong>
          </p>
        </div>
      )}
    </div>
  );
}

function Instruments({ level }: { level: LevelId }) {
  const m = useMech('s7', S7_INIT as unknown as Record<string, unknown>) as unknown as S7Bag;
  const s7 = useStore((s) => s.progress.s7);
  const fits = useMemo(() => referenceFits(), []);
  const kind = s7.params.l5kind;
  const [ref, setRef] = useState(false);
  if (level === 'l3') return <IntervalPick level={level} />;
  return (
    <div className="space-y-2" aria-label="Instrumentos del riel">
      {level === 'l5' && (
        <div className="flex gap-2 flex-wrap" role="group" aria-label="Familia del modelo">
          {(['lin', 'quad'] as const).map((k) => (
            <Btn key={k} kind={kind === k ? 'primary' : 'ghost'} disabled={m.waiting} onClick={() => {
              patchS7((s) => ({ ...s, params: { ...s.params, l5kind: k } }));
              setMech('s7', { lock: lockFor('l5', k) });
              if (k === 'lin') setModel({ ...m.q, a: 0 }); else setModel({ ...m.q, a: m.q.a === 0 ? 0.05 : m.q.a });
              touch();
            }}>{k === 'lin' ? 'Modelo lineal (recta)' : 'Modelo cuadrático (parábola)'}</Btn>
          ))}
        </div>
      )}
      {(['a', 'b', 'c'] as const).filter((k) => !(level === 'l1' && k !== 'c') && !(level === 'l2' && k === 'a') && !(level === 'l5' && k === 'a' && kind === 'lin')).map((k) => <ParamControl key={k} k={k} level={level} />)}
      {level === 'l4' && (
        <div className="space-y-1 rounded-lg bg-white/5 p-2">
          <IntervalPick level={level} />
          <TangentPick />
          <Btn onClick={() => { setModel({ ...EX_QUAD }); touch(); }} className="!min-h-[36px]">Volver al ejemplo −0,10x² + 0,60x + 2,00</Btn>
        </div>
      )}
      {level === 'l5' && (
        <div className="space-y-1 rounded-lg bg-white/5 p-2">
          <p className="text-sm">Ajustes de <strong>referencia</strong> por mínimos cuadrados (calculados por código a partir de los siete registros):</p>
          <p className="text-xs text-[#F3EEE0]/75">Recta: {formulaText(fits.lin)} → EAM {fmt2(fits.maeLin)} m · Parábola: {formulaText(fits.quad)} → EAM {fmt2(fits.maeQuad)} m. Un menor error sobre estos siete registros no demuestra que el modelo prediga mejor el río real.</p>
          <div className="flex gap-2 flex-wrap">
            <Btn className="!min-h-[36px]" disabled={m.waiting || m.touched < 1} onClick={() => { setRef(true); setModel({ a: 0, b: Math.round(fits.lin.b * 100) / 100, c: Math.round(fits.lin.c * 100) / 100 }); patchS7((s) => ({ ...s, params: { ...s.params, l5kind: 'lin' } })); setMech('s7', { lock: lockFor('l5', 'lin') }); touch(); }}>Cargar recta de referencia</Btn>
            <Btn className="!min-h-[36px]" disabled={m.waiting || m.touched < 1} onClick={() => { setRef(true); setModel({ a: Math.round(fits.quad.a * 100) / 100, b: Math.round(fits.quad.b * 100) / 100, c: Math.round(fits.quad.c * 100) / 100 }); patchS7((s) => ({ ...s, params: { ...s.params, l5kind: 'quad' } })); setMech('s7', { lock: lockFor('l5', 'quad') }); touch(); }}>Cargar parábola de referencia</Btn>
          </div>
          {m.touched < 1 && <p className="text-xs text-[#F3EEE0]/70">Primero haz tu propio intento moviendo los reguladores; luego podrás comparar con la referencia (valores redondeados a centésimas).</p>}
          {ref && <p className="text-xs text-[#F3EEE0]/70">Los parámetros cargados están redondeados a 0,01; por eso su error difiere ligeramente del valor exacto.</p>}
        </div>
      )}
    </div>
  );
}
function TangentPick() {
  const m = useMech('s7', S7_INIT as unknown as Record<string, unknown>) as unknown as S7Bag;
  const t = m.tan;
  return (
    <div className="space-y-1">
      <label className="flex items-center gap-2 text-sm"><span>Punto para la pendiente instantánea (x)</span>
        <input type="range" min={0} max={6} step={0.5} value={t ?? 3} onChange={(e) => { setMech('s7', { tan: Number(e.target.value) }); touch(); }} className="flex-1 h-8 accent-[#fff]" aria-label="Punto de la tangente" />
        <output className="w-10 text-right tabular-nums">{fmtDay(t ?? 3)}</output></label>
      {Math.abs(m.q.a) < 1e-9 && <p className="text-xs text-[#F3EEE0]/70">Con a = 0 la función ya no es cuadrática: es una recta y su pendiente es la misma en todos los puntos.</p>}
      {t !== null && (
        <p className="text-sm rounded bg-black/25 p-1.5">
          <strong>Pendiente instantánea</strong> en x = {fmtDay(t)}: h′(x) = 2a·x + b = <strong>{fmtRate2(slopeAt(m.q, t))}</strong> (tangente, línea blanca).
          {m.a !== null && m.b !== null && m.a !== m.b && <> <strong>Tasa media</strong> del intervalo [{m.a}, {m.b}]: <strong>{fmtRate2(meanRateQ(m.q, m.a, m.b))}</strong> (secante, línea naranja). <em>No son lo mismo: la tasa media describe un intervalo, la pendiente instantánea un punto.</em></>}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ propiedades del modelo (observación) ------------------------------------------------------------------ */
function Properties({ q, level }: { q: Quad; level: LevelId }) {
  const kind = kindOf(q);
  const v = vertex(q);
  const ex = extremaInDomain(q);
  const mono = monotonicIntervals(q);
  const e = modelErrors(OFFICIAL_CM, q);
  return (
    <ul className="text-sm space-y-0.5 rounded-lg bg-black/25 p-2" aria-label="Propiedades del modelo">
      <li>Tipo: <strong>{kind === 'constante' ? 'función constante' : kind === 'lineal' ? 'función lineal/afín' : 'función cuadrática'}</strong>{kind === 'constante' ? ' · tasa de variación 0' : kind === 'lineal' ? ` · pendiente ${fmtRate2(q.b)} constante` : ''}</li>
      {kind === 'cuadratica' && v && (level === 'l4' || level === 'l5') && <>
        <li>Concavidad: <strong>hacia {concavity(q) === 'abajo' ? 'abajo (∩, hay máximo)' : 'arriba (∪, hay mínimo)'}</strong></li>
        <li>Vértice: <strong>({fmtDay(Math.round(v.x * 1000) / 1000)}; {fmt2(v.y)})</strong> · eje de simetría x = {fmtDay(Math.round(axisOfSymmetry(q)! * 1000) / 1000)}{mirrorX(q, 1) !== null && ` (imagen del día 1: día ${fmtDay(Math.round(mirrorX(q, 1)! * 1000) / 1000)})`}</li>
      </>}
      {kind !== 'cuadratica' && level === 'l4' && <li className="text-[#ffe28a]">Con a = 0 no hay vértice ni simetría: es una recta.</li>}
      <li>En días 0 a 6: máximo <strong>{fmt2(ex.max.y)} m</strong> (día {fmtDay(Math.round(ex.max.x * 1000) / 1000)}) · mínimo <strong>{fmt2(ex.min.y)} m</strong> (día {fmtDay(Math.round(ex.min.x * 1000) / 1000)})</li>
      {level !== 'l1' && <li>Intervalos: {mono.map((t, i) => <span key={i} style={{ color: TREND_COLOR[t.trend] }}>{TREND_SYMBOL[t.trend]} {TREND_WORD[t.trend]} de {fmtDay(Math.round(t.from * 1000) / 1000)} a {fmtDay(Math.round(t.to * 1000) / 1000)}{i < mono.length - 1 ? '; ' : ''}</span>)}</li>}
      {level === 'l5' && <li>Error absoluto medio (EAM): <strong>{fmt2(mae(e))} m</strong> · error máximo {fmt2(maxAbsError(e))} m <span className="text-[#F3EEE0]/70">(modelo − dato; ▲ naranja = el modelo sobreestima, cian = subestima)</span></li>}
    </ul>
  );
}

/* ------------------------------------------------------------------ ayuda de SINU-01 ------------------------------------------------------------------ */
function HelpBox({ id }: { id: LevelId }) {
  const [text, setText] = useState('');
  const stage = useStore((s) => s.progress.s7.help[id] ?? 0);
  return (
    <div className="rounded-xl border border-[#E8B763]/50 bg-[#E8B763]/10 p-2 space-y-1">
      <div className="flex items-center gap-2 flex-wrap">
        <Btn onClick={() => setText(requestHelp(id).text)}><Icon name="drone" size={16} /> Pedir ayuda a SINU-01</Btn>
        <span className="text-xs text-[#F3EEE0]/75">Ayuda escalonada: preguntas → concepto → ejemplo distinto (etapa {stage}/3). No te doy la respuesta directa.</span>
      </div>
      {text && <p aria-live="polite">{text}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ rúbrica de cuatro criterios ------------------------------------------------------------------ */
export function RubricBox({ value, onChange, title = 'Rúbrica de revisión (docente o autoevaluación)' }: { value: readonly (0 | 1 | 2 | null)[]; onChange: (i: number, v: 0 | 1 | 2) => void; title?: string }) {
  const total = rubricTotal(value);
  return (
    <fieldset className="rounded-xl bg-black/25 p-3 space-y-2">
      <legend className="font-semibold px-1">{title}</legend>
      <p className="text-xs text-[#F3EEE0]/75">La aplicación NO califica el texto ni cuenta palabras: tú (o tu docente) eliges el nivel de cada criterio leyendo la explicación.</p>
      {RUBRIC4.map((c, i) => (
        <div key={c.id} role="radiogroup" aria-label={c.name} className="space-y-1">
          <div className="text-sm font-semibold">{c.name}</div>
          <div className="grid sm:grid-cols-3 gap-1">
            {c.levels.map((d, lv) => (
              <label key={lv} className={`flex gap-2 items-start rounded-lg border-2 px-2 py-1.5 text-xs cursor-pointer min-h-[44px] ${value[i] === lv ? 'border-[#E8B763] bg-[#E8B763]/20' : 'border-white/20 bg-white/5'}`}>
                <input type="radio" name={`rb-${c.id}`} checked={value[i] === lv} onChange={() => onChange(i, lv as 0 | 1 | 2)} className="mt-0.5 accent-[#E8B763]" />
                <span><strong>{lv} punto{lv === 1 ? '' : 's'}</strong> · {d}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
      <p className="text-sm">Total: <strong>{total === null ? 'faltan criterios por valorar' : `${total} / ${RUBRIC_MAX}`}</strong></p>
    </fieldset>
  );
}

/* ------------------------------------------------------------------ tareas de aplicación ------------------------------------------------------------------ */
const parseNum = parseModelNumber;
function TaskCard({ task, level }: { task: ApplyTask; level: LevelId }) {
  const rec = useStore((s) => s.progress.s7.task[task.id]);
  const done = !!rec?.done;
  const [txt, setTxt] = useState('');
  const [sel, setSel] = useState<number | null>(null);
  const [cls, setCls] = useState<(number | null)[]>([null, null, null]);
  const [multi, setMulti] = useState<number[]>([]);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: '' });
  const attempt = (ok: boolean, hint: string, okText: string) => {
    patchS7((s) => (ok ? recordTaskAttempt(s, task.id, true) : tagError(recordTaskAttempt(s, task.id, false), level, task.tag)));
    audio.sfx(ok ? 'ok' : 'err');
    setFb({ ok, text: ok ? okText : hint });
    say(ok ? `Bien. ${okText}` : hint, { topic: 's7', priority: 2, key: `t:${task.id}:${rec?.attempts ?? 0}`, cooldown: 2500 });
  };
  const check = () => {
    if (task.type === 'build') {
      const q = (getMech('s7', S7_INIT as unknown as Record<string, unknown>) as unknown as S7Bag).q;
      const r = task.check(q);
      attempt(r.ok, r.hint + ' Ajusta los reguladores y vuelve a comprobar.', `Riel construido: ${formulaText(q)}. Compruébalo en la tabla y en el riel 3D.`);
    } else if (task.type === 'num') {
      const v = parseNum(txt);
      if (!Number.isFinite(v)) { setFb({ ok: false, text: 'Escribe un número (puedes usar coma decimal).' }); return; }
      const r = checkNum(task, v);
      attempt(r.ok, r.special ?? ERR_GENERIC, task.explain);
    } else if (task.type === 'select') {
      if (sel === null) return;
      attempt(sel === task.answer, 'Todavía no: compara con la tabla de registros y vuelve a mirar el signo y el tamaño de cada variación.', task.explain);
    } else if (task.type === 'classify') {
      const r = checkClassify(task, cls);
      attempt(r.ok, `Hay ${r.wrong.filter(Boolean).length} clasificación(es) por revisar (marcadas). Pregúntate: ¿está dentro o fuera de los días 0 a 6? ¿se usa el dato tal cual o se estima?`, task.explain);
      if (!r.ok) setFb({ ok: false, text: `Revisa: ${r.wrong.map((w, i) => (w ? `«${task.items[i].text}»` : null)).filter(Boolean).join(' · ')}. Pregúntate si está dentro o fuera de los días 0 a 6 y si se usa el dato tal cual o se estima.` });
    } else {
      const r = checkMulti(task, multi);
      attempt(r.ok, r.bad > 0 ? `Alguna opción marcada no aporta información sobre el río real: ${multi.filter((i) => !task.options[i].good).map((i) => task.options[i].why).join(' ')}` : `Marca más información relevante (llevas ${r.goodHit}; necesitas al menos ${task.minGood}).`, task.explain);
    }
  };
  return (
    <div className={`rounded-xl border-2 p-2.5 space-y-2 ${done ? 'border-[#7ee08a]/60 bg-[#1d4a2a]/30' : 'border-white/20 bg-white/5'}`}>
      <p className="font-semibold">{done ? '✓ ' : ''}{task.prompt}</p>
      {task.type === 'build' && !done && <p className="text-xs text-[#F3EEE0]/75">Usa los instrumentos de arriba (o los mandos 3D) y pulsa «Comprobar mi riel».</p>}
      {task.type === 'num' && (
        <label className="flex items-center gap-2 text-sm">Tu resultado
          <input inputMode="decimal" value={txt} disabled={done} onChange={(e) => setTxt(e.target.value)} placeholder="p. ej. 0,25" className="w-28 min-h-[44px] rounded-lg bg-[#071b1d] border-2 border-white/25 px-2 text-center" aria-label="Respuesta numérica" /> <span>{task.unit}</span>
        </label>
      )}
      {task.type === 'select' && <div className="grid grid-cols-2 gap-1.5">{task.options.map((o, i) => <button key={o} type="button" disabled={done} aria-pressed={sel === i} onClick={() => setSel(i)} className={`min-h-[44px] rounded-lg border-2 text-sm font-semibold ${sel === i ? 'border-[#E8B763] bg-[#E8B763]/20' : 'border-white/25 bg-white/5'}`}>{o}</button>)}</div>}
      {task.type === 'classify' && task.items.map((it, i) => (
        <label key={i} className="block text-sm">{it.text}
          <select disabled={done} value={cls[i] ?? ''} onChange={(e) => setCls((c) => c.map((v, k) => (k === i ? Number(e.target.value) : v)))} className="mt-1 w-full min-h-[44px] rounded-lg bg-[#071b1d] border-2 border-white/25 px-2">
            <option value="" disabled>elige…</option>{task.options.map((o, k) => <option key={o} value={k}>{o}</option>)}
          </select>
        </label>
      ))}
      {task.type === 'multi' && task.options.map((o, i) => (
        <label key={i} className={`flex gap-2 items-start rounded-lg border-2 px-2 py-1.5 min-h-[44px] text-sm cursor-pointer ${multi.includes(i) ? 'border-[#E8B763] bg-[#E8B763]/15' : 'border-white/20 bg-white/5'}`}>
          <input type="checkbox" disabled={done} checked={multi.includes(i)} onChange={() => setMulti((m) => (m.includes(i) ? m.filter((x) => x !== i) : [...m, i]))} className="mt-0.5 accent-[#E8B763]" /> <span>{o.text}</span>
        </label>
      ))}
      {!done && <Btn kind="primary" onClick={check} disabled={(task.type === 'select' && sel === null) || (task.type === 'classify' && cls.some((c) => c === null)) || (task.type === 'multi' && multi.length === 0)}>{task.type === 'build' ? 'Comprobar mi riel' : 'Comprobar'}</Btn>}
      {fb.text && <p role="status" aria-live="polite" className={`text-sm rounded p-1.5 ${fb.ok ? 'bg-[#1d4a2a]/60' : 'bg-[#5a2a1a]/60'}`}>{fb.text}</p>}
      {done && rec && <p className="text-xs text-[#F3EEE0]/70">{rec.firstTry ? 'Cerrada al primer intento, sin error previo.' : `Completada tras ${rec.wrong} intento(s) por corregir: avanzaste, pero no cuenta como primer intento.`}</p>}
    </div>
  );
}
const ERR_GENERIC = 'Revisa el cálculo con calma: escribe primero qué dos instantes comparas y qué operación relaciona variación, tiempo y tasa.';

/* ------------------------------------------------------------------ panel de un desafío ------------------------------------------------------------------ */
export function S7Panel({ level }: { level: LevelId }) {
  const lv = LEVEL_BY_ID[level];
  const s7 = useStore((s) => s.progress.s7);
  const m = useMech('s7', S7_INIT as unknown as Record<string, unknown>) as unknown as S7Bag;
  const st = levelPhaseState(s7, level);
  // la fase avanza sola al registrar la predicción y al contrastarla; «explicar → aplicar» lo decide el estudiante (no se salta mientras escribe)
  const current: Phase4 = !st.pred ? 'predecir' : !st.observed ? 'observar' : 'explicar';
  const [view, setView] = useState<Phase4>(st.observed && st.explained ? 'aplicar' : current);
  const first = useRef(true);
  const [pick, setPick] = useState<number | null>(null);
  const [contrast, setContrast] = useState<string>('');
  const [expl, setExpl] = useState(s7.explain[level] ?? '');
  const hub = useStore((s) => s.screen === 'hub');
  useFocus(6, 'model');
  // monta/desmonta el estado vivo del escenario (los instrumentos de este desafío)
  useEffect(() => {
    const p = getState().progress.s7;
    const kind = p.params.l5kind;
    let q: Quad;
    if (level === 'l1') q = { a: 0, b: 0, c: p.params.l1.c };
    else if (level === 'l2') q = { ...p.params.l2, a: 0 };
    else if (level === 'l4') q = { ...p.params.l4 };
    else if (level === 'l5') q = { ...p.params.l5, a: kind === 'lin' ? 0 : p.params.l5.a };
    else q = { ...p.params.l2, a: 0 };
    setMech('s7', { active: true, level, q, curve: level === 'l3' ? 'data' : 'model', showData: level === 'l5', a: null, b: null, tan: level === 'l4' ? 3 : null, lock: lockFor(level, kind), waiting: !p.pred[level], touched: 0, riding: false, ver: (getMech('s7', S7_INIT as unknown as Record<string, unknown>) as unknown as S7Bag).ver + 1 });
    patchS7((s) => (s.visited ? s : { ...s, visited: true }));
    return () => { setMech('s7', { active: false, waiting: false, a: null, b: null, tan: null }); };
  }, [level]);
  useEffect(() => { setMech('s7', { waiting: !st.pred }); }, [st.pred]);
  useEffect(() => { if (first.current) { first.current = false; return; } setView(current); }, [current]);
  useEffect(() => { if (m.touched === 1) sayRelation('p' + level); }, [m.touched]);
  const confirmPred = () => {
    if (pick === null) return;
    const ok = pick === lv.predict.correct;
    patchS7((s) => ({ ...s, pred: { ...s.pred, [level]: { choice: pick, ok, contrasted: false, initial: { ...m.q } } } }));
    say('Predicción registrada. No te digo todavía si es correcta: ahora experimenta con los instrumentos y compara.', { topic: 's7', key: 'pred:' + level, priority: 2 });
  };
  const contrastNow = () => {
    const p = getState().progress.s7.pred[level];
    if (!p) return;
    const t = `Tu predicción: «${lv.predict.options[p.choice]}». ${p.ok ? 'Es correcta para la pregunta de referencia.' : 'Revisa la pregunta de referencia.'} ${lv.predict.why} ${m.curve === 'model' ? `Modelo observado: ${formulaText(m.q)}. Compara sus parámetros con los del ejemplo; si los cambiaste, el resultado puede ser distinto.` : 'Los segmentos son interpolaciones, no mediciones.'}`;
    setContrast(t);
    patchS7((s) => ({ ...s, pred: { ...s.pred, [level]: { ...p, contrasted: true, observed: { ...m.q } } } }));
    say(t, { topic: 's7', key: 'contrast:' + level, priority: 3, force: true });
    audio.sfx(p.ok ? 'ok' : 'click');
  };
  const saveExpl = (t: string) => patchS7((s) => ({ ...s, explain: { ...s.explain, [level]: t } }));
  const done = levelDone(s7, level);
  const plan = useMemo(() => (level === 'l3' ? dataPlan(OFFICIAL_CM, 's7', 'Registros simulados (riel de datos)') : modelPlan(m.q, 's7', kindOf(m.q) === 'cuadratica' ? 'Modelo cuadrático' : kindOf(m.q) === 'lineal' ? 'Modelo lineal' : 'Modelo constante', formulaText(m.q))), [level, m.q.a, m.q.b, m.q.c]);
  const sm = s7Summary(s7);
  const next = LEVELS7[LEVEL_IDS.indexOf(level) + 1];
  const showExp = view !== 'predecir';
  return (
    <Shell title={`Desafío ${lv.n} · ${lv.title}`} subtitle={`${lv.short} — estación opcional y formativa (no modifica tu evaluación)`} dock>
      <nav aria-label="Desafíos de la estación 7" className="flex gap-1 flex-wrap">
        {LEVELS7.map((l) => {
          const open = levelUnlocked(s7, l.id) && canOpenPanel('s7_' + l.id, getState().progress);
          return <button key={l.id} type="button" disabled={!open} aria-current={l.id === level} onClick={() => openPanel('s7_' + l.id)} className={`min-h-[40px] px-2.5 rounded-lg border-2 text-sm font-semibold disabled:opacity-40 ${l.id === level ? 'border-[#b48cff] bg-[#b48cff]/25' : 'border-white/25 bg-white/5'}`}>{levelDone(s7, l.id) ? '✓' : open ? '' : '🔒'} {l.n}</button>;
        })}
      </nav>
      <ol className="grid grid-cols-4 gap-1 text-[11px] sm:text-xs" aria-label="Ciclo: predecir, observar, explicar, aplicar">
        {PHASES.map((p) => {
          const reached = p.id === 'predecir' || (p.id === 'observar' && st.pred) || (p.id === 'explicar' && st.observed) || (p.id === 'aplicar' && st.explained);
          const ok = p.id === 'predecir' ? st.pred : p.id === 'observar' ? st.observed : p.id === 'explicar' ? st.explained : st.applied;
          return <li key={p.id}><button type="button" disabled={!reached} aria-current={view === p.id} onClick={() => setView(p.id)} className={`w-full min-h-[40px] rounded-md border font-semibold ${view === p.id ? 'bg-[#b48cff] text-[#1a1030] border-[#b48cff]' : 'bg-white/10 border-white/25'} disabled:opacity-40`}>{ok ? '✓ ' : ''}{p.label}</button></li>;
        })}
      </ol>

      {view === 'predecir' && (
        <section className="space-y-2" aria-label="Predecir">
          <p className="font-semibold">{lv.predict.q}</p>
          {st.pred ? <p className="rounded bg-black/25 p-2 text-sm">Predicción registrada: «{lv.predict.options[s7.pred[level].choice]}». Sigue con «Observar».</p> : (
            <>
              <div className="grid gap-1.5">
                {lv.predict.options.map((o, i) => (
                  <label key={i} className={`flex gap-2 items-start rounded-lg border-2 px-3 py-2 min-h-[44px] cursor-pointer ${pick === i ? 'border-[#E8B763] bg-[#E8B763]/20' : 'border-white/25 bg-white/5'}`}>
                    <input type="radio" name={'pred' + level} checked={pick === i} onChange={() => setPick(i)} className="mt-1 accent-[#E8B763]" /> <span>{o}</span>
                  </label>
                ))}
              </div>
              <Btn kind="primary" disabled={pick === null} onClick={confirmPred}>Registrar predicción</Btn>
              <p className="text-xs text-[#F3EEE0]/75">Puedes equivocarte: después lo comprobarás experimentando. Todavía no se muestra ningún resultado.</p>
            </>
          )}
        </section>
      )}

      {showExp && (
        <section className="space-y-2" aria-label="Instrumentos y resultados">
          <p className="text-sm rounded bg-[#b48cff]/15 border border-[#b48cff]/40 p-2"><strong>{m.curve === 'data' ? 'Riel de DATOS' : 'Riel de MODELO'}:</strong> {m.curve === 'data' ? 'ámbar; une con segmentos rectos los siete registros simulados.' : 'violeta; es una función matemática abstracta, no registros del río. Los valores negativos representan alturas relativas al cero del modelo.'}{level === 'l5' ? ' Los puntos ámbar son los datos simulados.' : ''}</p>
          <p className="text-center text-lg font-bold text-[#d9c4ff]" aria-live="polite">{m.curve === 'data' ? 'Datos simulados por tramos' : formulaText(m.q)}</p>
          <FnGraph q={m.curve === 'data' ? null : m.q} curve={m.curve} data={m.showData} marks={{ a: m.a, b: m.b }} tangent={level === 'l4' ? m.tan : null} vertexOn={level === 'l4'} errors={level === 'l5'} />
          {view === 'observar' && <p className="text-sm">{lv.observe}</p>}
          <Instruments level={level} />
          {m.curve === 'data' ? <DataTable /> : <ValueTable q={m.q} level={level} />}
          {m.curve === 'model' && <Properties q={m.q} level={level} />}
          <details className="rounded-lg bg-black/20 p-2 text-sm">
            <summary className="cursor-pointer font-semibold min-h-[32px]">Vagoneta trazadora (modo sin vehículo, también en 3D con la vagoneta de la mesa)</summary>
            <div className="mt-2"><TracerSim plan={plan} /></div>
          </details>
          <details className="rounded-lg bg-black/20 p-2 text-sm">
            <summary className="cursor-pointer font-semibold min-h-[32px]">Representación textual de los datos</summary>
            <p className="mt-1">{m.curve === 'data' ? describeGraph(OFFICIAL_CM) : describeFn(m.q)}</p>
          </details>
          {view === 'observar' && !st.observed && (
            <div className="space-y-1">
              <Btn kind="primary" disabled={m.touched < 1} onClick={contrastNow}>Contrastar mi predicción con lo observado</Btn>
              {m.touched < 1 && <p className="text-xs text-[#ffe28a]">Experimenta al menos una vez con los instrumentos antes de contrastar.</p>}
            </div>
          )}
          {(st.observed || contrast) && <p className="rounded-lg bg-[#1d4a2a]/40 border border-[#7ee08a]/50 p-2 text-sm" aria-live="polite">{contrast || `Tu predicción: «${lv.predict.options[s7.pred[level]?.choice ?? 0]}». ${s7.pred[level]?.ok ? 'Correcta para la referencia.' : 'Revisa la referencia.'} ${lv.predict.why} ${s7.pred[level]?.observed && level !== 'l3' ? 'Modelo observado: ' + formulaText(s7.pred[level].observed!) : ''}`}</p>}
        </section>
      )}

      {view === 'explicar' && (
        <section className="space-y-2" aria-label="Explicar">
          <p className="font-semibold">{lv.explainPrompt}</p>
          <div className="flex gap-1.5 flex-wrap">{lv.starters.map((t) => <button key={t} type="button" onClick={() => { const v = (expl ? expl + ' ' : '') + t; setExpl(v); saveExpl(v); }} className="min-h-[40px] px-2 rounded-lg border border-white/25 bg-white/10 text-xs">{t}</button>)}</div>
          <textarea value={expl} onChange={(e) => { setExpl(e.target.value); saveExpl(e.target.value); }} maxLength={600} rows={5} placeholder="Escribe con tus palabras…" aria-label="Tu explicación" className="w-full rounded-xl bg-[#071b1d] border-2 border-white/25 focus:border-[#E8B763] p-3 text-[16px] outline-none" />
          <p className="text-xs text-[#F3EEE0]/75">{expl.trim().length}/600 · Mínimo {EXPLAIN_MIN} caracteres para continuar. La explicación NO se califica automáticamente: es evidencia de tu razonamiento.</p>
          {level === 'l5' && (
            <label className="block text-sm">Reflexión sobre los límites de los datos y de los modelos
              <textarea value={s7.reflection} onChange={(e) => patchS7((s) => ({ ...s, reflection: e.target.value }))} maxLength={600} rows={3} placeholder="¿Qué no puedo concluir con siete registros simulados?" className="mt-1 w-full rounded-xl bg-[#071b1d] border-2 border-white/25 p-2 text-[16px] outline-none" />
            </label>
          )}
          {st.explained && <Btn kind="primary" onClick={() => setView('aplicar')}>Pasar a aplicar</Btn>}
        </section>
      )}

      {view === 'aplicar' && (
        <section className="space-y-2" aria-label="Aplicar">
          <p className="text-sm text-[#F3EEE0]/80">Aplica lo que viste. Cada tarea se comprueba por código; si no sale, SINU-01 te orienta sin dar la respuesta.</p>
          {lv.apply.map((t) => <TaskCard key={t.id} task={t} level={level} />)}
          {st.applied && (
            <div className="rounded-xl bg-[#1d4a2a]/50 border border-[#7ee08a] p-3 space-y-2">
              <strong>Desafío {lv.n} completado{done ? '' : ' (falta algún paso)'}.</strong>
              <p className="text-sm">Recuerda que «completado» no significa «correcto al primer intento»: el detalle de cada tarea está arriba.</p>
              {level === 'l5' && <RubricBox value={s7.rubric} onChange={(i, v) => patchS7((s) => ({ ...s, rubric: s.rubric.map((x, k) => (k === i ? v : x)) }))} />}
              {next ? <Btn kind="ok" onClick={() => openPanel('s7_' + next.id)}>Siguiente desafío: {next.title}</Btn> : <p className="text-sm">¡Completaste los cinco desafíos de la estación 7!</p>}
            </div>
          )}
        </section>
      )}
      <HelpBox id={level} />
      <details className="rounded-lg bg-black/20 p-2 text-xs">
        <summary className="cursor-pointer font-semibold min-h-[32px]">Resumen formativo de la estación 7 (independiente de tu evaluación)</summary>
        <p className="mt-1">Desafíos completados {sm.levelsDone}/{sm.levelsTotal} · tareas {sm.tasksDone}/{sm.tasksTotal} · al primer intento sin error previo {sm.firstTry} · con reintentos {sm.retried} · predicciones que coincidieron {sm.predictionsRight}/{sm.predictionsMade} · ayudas pedidas {sm.helpRequests}.</p>
        <Btn className="mt-1 !min-h-[36px]" onClick={() => { void navigator.clipboard?.writeText(s7ReportText(getState().progress.s7)); say('Resumen de la estación 7 copiado para tu docente.', { topic: 's7', key: 's7-copy', cooldown: 3000 }); }}>Copiar resumen para el docente</Btn>
        {hub && <p className="mt-1">Modo accesible 2D: todas las actividades y los datos están disponibles en texto, tablas y controles de teclado.</p>}
      </details>
    </Shell>
  );
}
void interpAtCm; void meanRateQ; void maeOf; void FN_DOMAIN; void DAYS;
