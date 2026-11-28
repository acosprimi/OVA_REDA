/**
 * V4 · Estación 7 · Gráfica bidimensional interactiva + tabla + fórmula.
 * Riel, gráfica, tabla y fórmula comparten la MISMA fuente (los parámetros): se actualizan juntas.
 * Convención de color: cian = datos simulados, ámbar = modelo matemático, blanco punteado = interpolación.
 */
import { useMemo, useRef, useState } from 'react';
import { DAYS_SHORT } from '../../data/riverData';
import { classifyIntervals, describeFn, fmtNum, interpPiecewise, sampleFn, slopeAt, vertex, type FnParams } from '../../data/functions';

const C_DATA = '#50C8C3';
const C_MODEL = '#E8B763';
const C_UP = '#50C8C3';
const C_DOWN = '#ff9a6a';

export function ModelGraph({ params, data, marker, showTangent = false, showMirror = false, selInterval, onInterval, onCursor, cursor }: {
  params: FnParams | null;
  data: readonly number[] | null; // metros
  marker?: number | null; // día actual de la vagoneta del modelo
  showTangent?: boolean; // tangente (pendiente instantánea) en el marcador
  showMirror?: boolean; // eje de simetría del vértice
  selInterval?: number | null;
  onInterval?: (i: number | null) => void;
  onCursor?: (d: number) => void;
  cursor?: number | null;
}) {
  const W = 660, H = 320, ml = 58, mr = 16, mt = 20, mb = 44;
  const all: number[] = [...(data ?? [])];
  if (params) for (const q of sampleFn(params, 0, 6, 0.5)) all.push(q.y);
  if (!all.length) all.push(2, 3);
  const lo = Math.min(...all) - 0.35;
  const hi = Math.max(...all) + 0.35;
  const sx = (d: number) => ml + (d * (W - ml - mr)) / 6;
  const sy = (m: number) => mt + ((hi - m) * (H - mt - mb)) / (hi - lo);
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState(false);
  const modelPts = useMemo(() => (params ? sampleFn(params, 0, 6, 0.08) : []), [params]);
  const intervals = useMemo(() => (params ? classifyIntervals(sampleFn(params, 0, 6, 1)) : []), [params]);
  const v = params ? vertex(params) : null;
  const pick = (e: React.PointerEvent) => {
    if (!onCursor || !svgRef.current) return;
    const r = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    onCursor(Math.max(0, Math.min(6, Math.round(((x - ml) / (W - ml - mr)) * 6 * 4) / 4)));
  };
  const ticks: number[] = [];
  for (let t = Math.ceil(lo * 2) / 2; t <= hi; t += 0.5) ticks.push(Math.round(t * 100) / 100);
  const path = modelPts.map((q, i) => `${i ? 'L' : 'M'}${sx(q.x).toFixed(1)},${sy(q.y).toFixed(1)}`).join('');
  const tanLen = 1.2;
  return (
    <div className="space-y-2">
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={params ? `Gráfica de ${describeFn(params)} entre los días 0 y 6${data ? ' con los siete registros simulados' : ''}` : 'Gráfica sin modelo'}
        className={`w-full rounded-xl bg-[#071b1d] border border-white/20 ${onCursor ? 'cursor-crosshair touch-none' : ''}`}
        onPointerDown={(e) => { if (onCursor) { setDrag(true); (e.target as Element).setPointerCapture?.(e.pointerId); pick(e); } }}
        onPointerMove={(e) => drag && pick(e)} onPointerUp={() => setDrag(false)} onPointerCancel={() => setDrag(false)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={ml} x2={W - mr} y1={sy(t)} y2={sy(t)} stroke="#fff" strokeOpacity={0.1} />
            <text x={ml - 7} y={sy(t) + 4} textAnchor="end" fontSize="12" fill="#F3EEE0">{fmtNum(t, 1)}</text>
          </g>
        ))}
        {DAYS_SHORT.map((d, i) => (
          <g key={d}>
            <line x1={sx(i)} x2={sx(i)} y1={mt} y2={H - mb} stroke="#fff" strokeOpacity={0.08} />
            <text x={sx(i)} y={H - mb + 18} textAnchor="middle" fontSize="13" fill="#F3EEE0" fontWeight={600}>{d}</text>
            <text x={sx(i)} y={H - 6} textAnchor="middle" fontSize="10" fill="#F3EEE0" opacity={0.6}>{i}</text>
          </g>
        ))}
        {/* zonas de intervalo seleccionables */}
        {onInterval && Array.from({ length: 6 }, (_, i) => (
          <rect key={'z' + i} x={sx(i)} y={mt} width={sx(i + 1) - sx(i)} height={H - mt - mb} fill={selInterval === i ? '#E8B76322' : 'transparent'} stroke={selInterval === i ? '#E8B763' : 'transparent'} strokeDasharray="4 3"
            className="cursor-pointer" onClick={() => onInterval(selInterval === i ? null : i)} role="button" aria-label={`Intervalo día ${i} a ${i + 1}`} />
        ))}
        <line x1={ml} x2={ml} y1={mt - 4} y2={H - mb} stroke="#E8B763" strokeWidth={2.5} />
        <line x1={ml} x2={W - mr} y1={H - mb} y2={H - mb} stroke="#E8B763" strokeWidth={2.5} />
        <text transform={`translate(13 ${(H - mb + mt) / 2}) rotate(-90)`} textAnchor="middle" fontSize="12" fill="#E8B763">Altura (m)</text>
        {v && showMirror && <line x1={sx(v.x)} x2={sx(v.x)} y1={mt} y2={H - mb} stroke="#9fe8e4" strokeDasharray="6 4" strokeWidth={1.6} />}
        {path && <path d={path} fill="none" stroke={C_MODEL} strokeWidth={4} strokeLinecap="round" />}
        {data && data.map((m, i) => (
          <g key={'d' + i}>
            {i < data.length - 1 && <line x1={sx(i)} y1={sy(data[i])} x2={sx(i + 1)} y2={sy(data[i + 1])} stroke={C_DATA} strokeWidth={2.4} strokeDasharray="7 4" opacity={0.85} />}
            <circle cx={sx(i)} cy={sy(m)} r={6.5} fill={C_DATA} stroke="#071b1d" strokeWidth={2} />
          </g>
        ))}
        {/* tasas por intervalo del modelo */}
        {intervals.map((iv, i) => (
          <text key={'r' + i} x={(sx(iv.x0) + sx(iv.x1)) / 2} y={Math.max(mt + 12, (sy(params ? (evalY(params, iv.x0) + evalY(params, iv.x1)) / 2 : 2)) - 10)} textAnchor="middle" fontSize="11.5" fontWeight={700}
            fill={Math.abs(iv.rate) < 1e-9 ? C_MODEL : iv.rate > 0 ? C_UP : C_DOWN} stroke="#071b1d" strokeWidth={3} paintOrder="stroke">
            {iv.rate > 1e-9 ? '▲' : iv.rate < -1e-9 ? '▼' : '■'}{fmtNum(iv.rate, 2)}
          </text>
        ))}
        {v && params?.kind === 'cuadratica' && (
          <g>
            <circle cx={sx(v.x)} cy={sy(v.y)} r={6} fill="none" stroke="#9fe8e4" strokeWidth={2.5} />
            <text x={sx(v.x) + 10} y={sy(v.y) - 10} fontSize="12" fill="#9fe8e4" stroke="#071b1d" strokeWidth={3} paintOrder="stroke" fontWeight={700}>vértice ({fmtNum(v.x, 1)}; {fmtNum(v.y, 2)})</text>
          </g>
        )}
        {showTangent && marker !== null && marker !== undefined && params && (() => {
          const m = slopeAt(params, marker);
          const y0 = evalY(params, marker);
          return (
            <g>
              <line x1={sx(marker - tanLen)} y1={sy(y0 - m * tanLen)} x2={sx(Math.min(6, marker + tanLen))} y2={sy(y0 + m * Math.min(tanLen, 6 - marker))} stroke="#7ee08a" strokeWidth={2.6} strokeDasharray="2 3" />
              <circle cx={sx(marker)} cy={sy(y0)} r={5.5} fill="#7ee08a" stroke="#071b1d" strokeWidth={2} />
            </g>
          );
        })()}
        {marker !== null && marker !== undefined && !showTangent && <line x1={sx(marker)} x2={sx(marker)} y1={mt} y2={H - mb} stroke="#7ee08a" strokeWidth={2} strokeDasharray="5 4" />}
        {cursor !== null && cursor !== undefined && data && (
          <g>
            <line x1={sx(cursor)} x2={sx(cursor)} y1={mt} y2={H - mb} stroke="#fff" strokeOpacity={0.55} strokeDasharray="2 3" />
            <circle cx={sx(cursor)} cy={sy(interpPiecewise([...data], cursor))} r={5} fill="none" stroke="#fff" strokeWidth={2.4} />
            <text x={sx(cursor) + 8} y={sy(interpPiecewise([...data], cursor)) - 9} fontSize="12" fill="#fff" stroke="#071b1d" strokeWidth={3} paintOrder="stroke" fontWeight={700}>
              {fmtNum(interpPiecewise([...data], cursor), 2)} m (interpolación)
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

const evalY = (p: FnParams, x: number) => (p.kind === 'cuadratica' ? p.a * x * x + p.b * x + p.c : p.kind === 'lineal' ? p.b * x + p.c : p.c);

/** Tabla de valores del modelo (y de los datos si existen) con las tasas por intervalo. */
export function ModelTable({ params, data }: { params: FnParams | null; data: readonly number[] | null }) {
  const rows = Array.from({ length: 7 }, (_, i) => i);
  const iv = params ? classifyIntervals(sampleFn(params, 0, 6, 1)) : [];
  return (
    <table className="w-full text-xs border-collapse">
      <thead>
        <tr className="border-b border-white/25">
          <th className="py-1 text-left">Día (x)</th>
          {rows.map((d) => <th key={d} className="text-center">{d}<div className="font-normal text-[#F3EEE0]/60">{DAYS_SHORT[d]}</div></th>)}
        </tr>
      </thead>
      <tbody>
        {params && (
          <tr className="border-b border-white/10">
            <td className="py-1 text-[#E8B763] font-semibold">Modelo h(x)</td>
            {rows.map((d) => <td key={d} className="text-center tabular-nums">{fmtNum(evalY(params, d), 2)}</td>)}
          </tr>
        )}
        {data && (
          <tr className="border-b border-white/10">
            <td className="py-1 text-[#50C8C3] font-semibold">Datos (sim.)</td>
            {rows.map((d) => <td key={d} className="text-center tabular-nums">{fmtNum(data[d], 2)}</td>)}
          </tr>
        )}
        {params && (
          <tr>
            <td className="py-1 text-[#F3EEE0]/75">Tasa del intervalo</td>
            {rows.map((d) => (
              <td key={d} className="text-center tabular-nums">
                {d < 6 ? <span style={{ color: Math.abs(iv[d].rate) < 1e-9 ? '#E8B763' : iv[d].rate > 0 ? C_UP : C_DOWN }}>{iv[d].rate > 1e-9 ? '▲' : iv[d].rate < -1e-9 ? '▼' : '■'}{fmtNum(iv[d].rate, 2)}</span> : '—'}
              </td>
            ))}
          </tr>
        )}
      </tbody>
    </table>
  );
}

/** Lectura de la fórmula con todos sus elementos (solo presentación; los cálculos usan functions.ts). */
export function FormulaCard({ params }: { params: FnParams | null }) {
  if (!params) return null;
  const v = vertex(params);
  return (
    <div className="rounded-xl bg-black/30 border border-white/15 p-2.5 text-sm space-y-0.5" aria-live="polite">
      <div className="text-lg font-black text-[#E8B763] tabular-nums">{describeFn(params)}</div>
      {params.kind === 'cuadratica' && params.a !== 0 && v && (
        <div className="text-[#F3EEE0]/85">Vértice ({fmtNum(v.x, 2)}; {fmtNum(v.y, 2)}) · eje de simetría x = {fmtNum(v.x, 2)} · abre hacia {params.a < 0 ? 'abajo (a &lt; 0)' : 'arriba (a &gt; 0)'}</div>
      )}
      {params.kind === 'cuadratica' && params.a === 0 && (
        <div className="text-[#9fe8e4]">Con a = 0 el término cuadrático desaparece: la función se comporta como lineal (caso degenerado).</div>
      )}
      {params.kind === 'lineal' && <div className="text-[#F3EEE0]/85">Pendiente b = {fmtNum(params.b, 2)} m/día (tasa media en cualquier intervalo) · altura inicial c = {fmtNum(params.c, 2)} m</div>}
      {params.kind === 'constante' && <div className="text-[#F3EEE0]/85">Altura constante c = {fmtNum(params.c, 2)} m · pendiente y tasa = 0 en todo el dominio</div>}
    </div>
  );
}
