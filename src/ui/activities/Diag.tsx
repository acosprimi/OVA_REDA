import { Fragment, useMemo, useRef, useState } from 'react';
import { DAYS, DAYS_SHORT, fmtM, describeGraph, intervalName } from '../../data/riverData';
import {
  LEVEL_LABEL, SKILL_NAMES, TASK_KINDS, buildPhase, checkAnswer, describeAnswer, levelOf, phaseLevels,
  type Level, type Phase, type TaskRecord, type TaskSpec,
} from '../../data/assessment';
import { getState, markDone, patchProgress, say, useStore, type Progress } from '../../core/state';
import { audio } from '../../audio/audio';
import { Btn, Icon, Shell } from '../components';

type Ans = { value?: number; interval?: number; statement?: number; evidence?: number[] };

/* ---------------------------------- gráfico base ---------------------------------- */
const W = 440;
const H = 250;
const PAD = { l: 52, r: 16, t: 14, b: 40 };
const Y0 = 150;
const Y1 = 450;
const sx = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / 6;
const sy = (cm: number) => PAD.t + ((Y1 - cm) / (Y1 - Y0)) * (H - PAD.t - PAD.b);

function Axes() {
  return (
    <g>
      {[150, 200, 250, 300, 350, 400, 450].map((v) => (
        <g key={v}>
          <line x1={PAD.l} x2={W - PAD.r} y1={sy(v)} y2={sy(v)} stroke="#ffffff" strokeOpacity={0.14} />
          <text x={PAD.l - 6} y={sy(v) + 4} textAnchor="end" fontSize={11} fill="#F3EEE0">{fmtM(v, { unit: false })}</text>
        </g>
      ))}
      {DAYS_SHORT.map((d, i) => (
        <g key={d}>
          <line x1={sx(i)} x2={sx(i)} y1={PAD.t} y2={H - PAD.b} stroke="#ffffff" strokeOpacity={0.07} />
          <text x={sx(i)} y={H - PAD.b + 16} textAnchor="middle" fontSize={12} fill="#F3EEE0">{d}</text>
        </g>
      ))}
      <text x={12} y={H / 2} fontSize={11} fill="#E8B763" transform={`rotate(-90 12 ${H / 2})`} textAnchor="middle">Nivel (m)</text>
      <text x={W / 2} y={H - 4} fontSize={11} fill="#E8B763" textAnchor="middle">Día</text>
    </g>
  );
}

/* ---------------------------------- tareas ---------------------------------- */
function CompareTask({ t, onChange, disabled }: { t: TaskSpec; onChange: (a: Ans) => void; disabled: boolean }) {
  const [sel, setSel] = useState(0);
  const a = t.levels[t.a!];
  const b = t.levels[t.b!];
  const ty = (cm: number) => 20 + ((450 - cm) / 330) * 170;
  const set = (v: number) => {
    const n = Math.max(0, Math.min(300, v));
    setSel(n);
    onChange({ value: n });
  };
  return (
    <div className="grid md:grid-cols-[1fr_16rem] gap-4 items-center">
      <svg viewBox="0 0 340 230" className="w-full max-h-72 rounded-xl bg-[#071b1d] border border-white/15" role="img" aria-label={`Dos depósitos: uno con ${fmtM(a)} y otro con ${fmtM(b)}. La marca ámbar mide la diferencia que elijas.`}>
        {[[70, a, DAYS[t.a!]], [210, b, DAYS[t.b!]]].map(([x, v, name]) => (
          <g key={name as string}>
            <rect x={x as number} y={20} width={64} height={170} rx={6} fill="#0b1a1c" stroke="#9aa5a8" strokeWidth={3} />
            <rect x={(x as number) + 3} y={ty(v as number)} width={58} height={190 - ty(v as number) - 3} fill="#2fa7b3" opacity={0.85} />
            <text x={(x as number) + 32} y={ty(v as number) - 5} textAnchor="middle" fontSize={13} fontWeight={700} fill="#F3EEE0">{fmtM(v as number)}</text>
            <text x={(x as number) + 32} y={208} textAnchor="middle" fontSize={12} fill="#F3EEE0">{name as string}</text>
          </g>
        ))}
        {/* línea de referencia del nivel bajo y marca de diferencia sobre el depósito alto */}
        <line x1={134} x2={210} y1={ty(b)} y2={ty(b)} stroke="#ffffff" strokeDasharray="4 4" strokeOpacity={0.6} />
        <line x1={52} x2={52} y1={ty(b)} y2={ty(b + sel)} stroke="#E8B763" strokeWidth={5} />
        <line x1={46} x2={140} y1={ty(b + sel)} y2={ty(b + sel)} stroke="#E8B763" strokeWidth={2} strokeDasharray="6 3" />
        <line x1={46} x2={58} y1={ty(b)} y2={ty(b)} stroke="#E8B763" strokeWidth={3} />
        <text x={46} y={ty(b + sel) - 6} textAnchor="end" fontSize={12} fontWeight={700} fill="#E8B763">{fmtM(sel)}</text>
      </svg>
      <div className="space-y-2">
        <label className="block font-semibold" htmlFor="diffslider">Diferencia medida: <output className="text-[#E8B763] tabular-nums">{fmtM(sel)}</output></label>
        <input id="diffslider" type="range" min={0} max={300} step={10} value={sel} disabled={disabled} onChange={(e) => set(Number(e.target.value))} className="w-full h-9 accent-[#E8B763]" />
        <div className="flex gap-2">
          <Btn disabled={disabled} onClick={() => set(sel - 10)} title="Bajar 0,1 m"><Icon name="minus" size={16} /> 0,1</Btn>
          <Btn disabled={disabled} onClick={() => set(sel + 10)} title="Subir 0,1 m"><Icon name="plus" size={16} /> 0,1</Btn>
        </div>
        <p className="text-sm text-[#F3EEE0]/75">Alternativa en texto: depósito {DAYS[t.a!].toLowerCase()} = {fmtM(a)}; depósito {DAYS[t.b!].toLowerCase()} = {fmtM(b)}.</p>
      </div>
    </div>
  );
}

function LocateTask({ t, onChange, disabled }: { t: TaskSpec; onChange: (a: Ans) => void; disabled: boolean }) {
  const [v, setV] = useState(150);
  const ref = useRef<SVGSVGElement>(null);
  const day = t.day!;
  const set = (cm: number) => {
    const n = Math.max(150, Math.min(450, Math.round(cm / 10) * 10));
    setV(n);
    onChange({ value: n });
  };
  const fromPointer = (e: React.PointerEvent) => {
    if (disabled || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const y = ((e.clientY - r.top) / r.height) * H;
    set(Y1 - ((y - PAD.t) / (H - PAD.t - PAD.b)) * (Y1 - Y0));
  };
  const others = t.levels.map((cm, i) => ({ cm, i })).filter((p) => p.i !== day);
  return (
    <div className="space-y-2">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full max-h-80 rounded-xl bg-[#071b1d] border border-white/15 touch-none" role="img"
        aria-label={`Gráfica sin el punto de ${DAYS[day]}. Usa el control deslizante o los botones para ubicar ${fmtM(t.answerCm)}.`}
        onPointerMove={(e) => e.buttons === 1 && fromPointer(e)} onPointerDown={fromPointer}>
        <Axes />
        {others.map((p) => <circle key={p.i} cx={sx(p.i)} cy={sy(p.cm)} r={5} fill="#50C8C3" />)}
        <rect x={sx(day) - 18} y={PAD.t} width={36} height={H - PAD.t - PAD.b} fill="#E8B763" opacity={0.12} />
        <line x1={PAD.l} x2={sx(day)} y1={sy(v)} y2={sy(v)} stroke="#E8B763" strokeDasharray="5 4" />
        <circle cx={sx(day)} cy={sy(v)} r={11} fill="#E8B763" stroke="#fff" strokeWidth={3} />
        <text x={sx(day) + 16} y={sy(v) + 4} fontSize={12} fontWeight={700} fill="#E8B763">{fmtM(v)}</text>
      </svg>
      <div className="flex items-center gap-3 flex-wrap">
        <label htmlFor="locslider" className="font-semibold">Altura del punto de {DAYS[day].toLowerCase()}:</label>
        <input id="locslider" type="range" min={150} max={450} step={10} value={v} disabled={disabled} onChange={(e) => set(Number(e.target.value))} className="flex-1 min-w-[10rem] h-9 accent-[#E8B763]" aria-valuetext={fmtM(v)} />
        <Btn disabled={disabled} onClick={() => set(v - 10)} title="Bajar 0,1 m"><Icon name="down" size={16} /></Btn>
        <Btn disabled={disabled} onClick={() => set(v + 10)} title="Subir 0,1 m"><Icon name="up" size={16} /></Btn>
        <output className="font-bold tabular-nums text-[#E8B763] w-20">{fmtM(v)}</output>
      </div>
    </div>
  );
}

function GraphSelect({ t, mode, selInterval, selDays, onInterval, onDay, disabled }: {
  t: TaskSpec; mode: 'interval' | 'days'; selInterval: number | null; selDays: number[]; onInterval: (i: number) => void; onDay: (i: number) => void; disabled: boolean;
}) {
  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-h-80 rounded-xl bg-[#071b1d] border border-white/15" role="img" aria-label={describeGraph(t.levels, 'Gráfica de la tarea')}>
        <Axes />
        {t.levels.slice(1).map((v, i) => {
          const on = mode === 'interval' && selInterval === i;
          return (
            <g key={i}>
              <line x1={sx(i)} y1={sy(t.levels[i])} x2={sx(i + 1)} y2={sy(v)} stroke={on ? '#E8B763' : '#50C8C3'} strokeWidth={on ? 7 : 3} strokeLinecap="round" />
              {mode === 'interval' && (
                <line x1={sx(i)} y1={sy(t.levels[i])} x2={sx(i + 1)} y2={sy(v)} stroke="transparent" strokeWidth={22} className={disabled ? '' : 'cursor-pointer'} onClick={() => !disabled && onInterval(i)} />
              )}
            </g>
          );
        })}
        {t.levels.map((v, i) => {
          const on = selDays.includes(i);
          return (
            <g key={i} onClick={() => mode === 'days' && !disabled && onDay(i)} className={mode === 'days' && !disabled ? 'cursor-pointer' : ''}>
              <circle cx={sx(i)} cy={sy(v)} r={mode === 'days' ? 12 : 6} fill={on ? '#E8B763' : '#122D30'} stroke={on ? '#fff' : '#50C8C3'} strokeWidth={3} />
              <text x={sx(i)} y={sy(v) - 14} textAnchor="middle" fontSize={11} fill="#F3EEE0">{fmtM(v, { unit: false })}</text>
            </g>
          );
        })}
      </svg>
      {mode === 'interval' ? (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Elegir tramo (alternativa en botones)">
          {t.levels.slice(1).map((_, i) => (
            <button key={i} type="button" disabled={disabled} aria-pressed={selInterval === i} onClick={() => onInterval(i)}
              className={`min-h-[44px] px-3 rounded-lg border-2 text-sm ${selInterval === i ? 'border-[#E8B763] bg-[#E8B763]/25' : 'border-white/25 bg-white/5'}`}>
              {DAYS_SHORT[i]} → {DAYS_SHORT[i + 1]}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Elegir días de evidencia (alternativa en botones)">
          {DAYS.map((d, i) => (
            <button key={d} type="button" disabled={disabled} aria-pressed={selDays.includes(i)} onClick={() => onDay(i)}
              className={`min-h-[44px] px-3 rounded-lg border-2 text-sm ${selDays.includes(i) ? 'border-[#E8B763] bg-[#E8B763]/25' : 'border-white/25 bg-white/5'}`}>
              {selDays.includes(i) ? '✓ ' : ''}{d.slice(0, 3)} {fmtM(t.levels[i], { unit: false })}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function RateTask({ t, onChange, disabled }: { t: TaskSpec; onChange: (a: Ans) => void; disabled: boolean }) {
  const [v, setV] = useState(0);
  const a = t.a!;
  const b = t.b!;
  const days = b - a;
  const set = (n: number) => {
    const c = Math.max(-60, Math.min(60, Math.round(n / 5) * 5));
    setV(c);
    onChange({ value: c });
  };
  const fmtR = (cm: number) => `${cm > 0 ? '+' : cm < 0 ? '−' : ''}${(Math.abs(cm) / 100).toFixed(2).replace('.', ',')} m/día`;
  const endCm = t.levels[a] + v * days;
  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-h-80 rounded-xl bg-[#071b1d] border border-white/15" role="img"
        aria-label={`Gráfica con el intervalo de ${DAYS[a]} (${fmtM(t.levels[a])}) a ${DAYS[b]} (${fmtM(t.levels[b])}), ${days} días. La línea ámbar muestra el cambio que produciría la tasa elegida.`}>
        <Axes />
        <polyline fill="none" stroke="#50C8C3" strokeOpacity={0.5} strokeWidth={2} points={t.levels.map((cm, i) => `${sx(i)},${sy(cm)}`).join(' ')} />
        {t.levels.map((cm, i) => <circle key={i} cx={sx(i)} cy={sy(cm)} r={i === a || i === b ? 7 : 4} fill={i === a || i === b ? '#E8B763' : '#50C8C3'} />)}
        <line x1={sx(a)} y1={sy(t.levels[a])} x2={sx(b)} y2={sy(Math.max(Y0, Math.min(Y1, endCm)))} stroke="#E8B763" strokeWidth={4} strokeDasharray="7 4" />
        <line x1={sx(a)} y1={sy(t.levels[a])} x2={sx(b)} y2={sy(t.levels[a])} stroke="#fff" strokeOpacity={0.5} strokeDasharray="3 4" />
        <text x={(sx(a) + sx(b)) / 2} y={sy(t.levels[a]) + 16} textAnchor="middle" fontSize={11} fill="#F3EEE0">{days} días</text>
      </svg>
      <div className="flex items-center gap-3 flex-wrap">
        <label htmlFor="rateslider" className="font-semibold">Tasa media elegida:</label>
        <input id="rateslider" type="range" min={-60} max={60} step={5} value={v} disabled={disabled} onChange={(e) => set(Number(e.target.value))} className="flex-1 min-w-[10rem] h-9 accent-[#E8B763]" aria-valuetext={fmtR(v)} />
        <Btn disabled={disabled} onClick={() => set(v - 5)} title="Disminuir 0,05 m/día"><Icon name="minus" size={16} /></Btn>
        <Btn disabled={disabled} onClick={() => set(v + 5)} title="Aumentar 0,05 m/día"><Icon name="plus" size={16} /></Btn>
        <output className="font-bold tabular-nums text-[#E8B763] w-28">{fmtR(v)}</output>
      </div>
      <p className="text-sm text-[#F3EEE0]/75">La línea ámbar muestra a dónde llegaría el nivel si cambiara esa cantidad cada día durante {days} días.</p>
    </div>
  );
}

/* ---------------------------------- registro ---------------------------------- */
const taught = (p: Progress) => ['s1_sensor', 's1_ruler', 's1_records', 's1_terminal', 's2_axes'].some((id) => (p.items[id]?.checks ?? 0) > 0);

/** Texto de la respuesta correcta (solo se muestra en el resumen, al terminar). */
function correctText(t: TaskSpec): string {
  if (t.kind === 'interval') return intervalName(t.answerCm);
  if (t.kind === 'conclusion') return `«${t.statements![t.answerCm].text}» · evidencia: ${t.statements![t.answerCm].evidence.map((i) => DAYS[i]).join(', ')}`;
  return describeAnswer(t, { value: t.answerCm });
}

/**
 * V3 · Registra la PRIMERA (y única) respuesta del reto, sin ayuda y sin corregir.
 * Devuelve true si se acertó, pero la interfaz no lo comunica hasta el resumen final.
 */
export function registerAnswer(phase: Phase, t: TaskSpec, ans: Ans): boolean {
  const ok = checkAnswer(t, ans);
  patchProgress((p) => {
    if (p.diag[phase][t.kind]?.answered) return {};
    const rec: TaskRecord = {
      firstAnswer: describeAnswer(t, ans), firstCorrect: ok, attempts: 1, correct: ok, hints: 0, evidence: ans.evidence, answered: true,
      wrongAnswers: ok ? 0 : 1, afterInstruction: phase === 'pre' ? taught(p) : undefined,
    };
    return { diag: { ...p.diag, [phase]: { ...p.diag[phase], [t.kind]: rec } } };
  });
  return ok;
}

export function DiagPanel({ phase }: { phase: Phase }) {
  const p = useStore((s) => s.progress);
  const tasks = useMemo(() => buildPhase(phase), [phase]);
  const rec = p.diag[phase];
  const idx = tasks.findIndex((t) => !rec[t.kind]?.answered); // -1 = todos respondidos
  const [ans, setAns] = useState<Ans>({});
  const [ev, setEv] = useState<number[]>([]);
  const [stmt, setStmt] = useState<number | null>(null);
  const [itv, setItv] = useState<number | null>(null);
  const itemId = phase === 'pre' ? 's1_diag' : 's6_post';
  const t = idx >= 0 ? tasks[idx] : undefined;

  const current = (): Ans => {
    if (!t) return {};
    if (t.kind === 'interval') return { interval: itv ?? undefined };
    if (t.kind === 'conclusion') return { statement: stmt ?? undefined, evidence: ev };
    return ans;
  };
  const ready = !!t && (t.kind === 'interval' ? itv !== null : t.kind === 'conclusion' ? stmt !== null && ev.length > 0 : ans.value !== undefined);

  const submit = () => {
    if (!t) return;
    registerAnswer(phase, t, current());
    audio.sfx('click');
    setAns({}); setEv([]); setStmt(null); setItv(null);
    const last = idx === tasks.length - 1;
    if (last) {
      // V3 · la finalización se registra AL RESOLVER EL ÚLTIMO RETO, no al pulsar «Ver mi resumen»: cerrar el panel no bloquea la expedición.
      markDone(itemId);
      audio.sfx('medal');
      const lv = phaseLevels(getState().progress.diag[phase]);
      const need = Object.entries(lv).filter(([, v]) => v === 'apoyo').map(([k]) => SKILL_NAMES[k as keyof typeof SKILL_NAMES].toLowerCase());
      const ok = Object.entries(lv).filter(([, v]) => v === 'seguro').map(([k]) => SKILL_NAMES[k as keyof typeof SKILL_NAMES].toLowerCase());
      say(phase === 'pre'
        ? `Gracias, quedó registrado tu punto de partida. No es una nota. ${need.length ? `Te daré más ejemplos y pistas en: ${need.join(', ')}.` : ''} ${ok.length ? `Iré más rápido en: ${ok.join(', ')}.` : ''} Ya puedes usar los instrumentos de la base.`
        : 'Verificación final registrada. Compara con tu punto de partida en el informe.', { topic: 'diag', priority: 3 });
    } else say(`Respuesta registrada. Reto ${idx + 2} de ${tasks.length}.`, { topic: 'diag', priority: 1, key: `diag-next-${phase}-${idx}`, cooldown: 0 });
  };
  const answeredCount = tasks.filter((k) => rec[k.kind]?.answered).length;
  return (
    <Shell title={phase === 'pre' ? 'Terminal de diagnóstico · punto de partida' : 'Verificación final · retos equivalentes'}
      subtitle={phase === 'pre' ? 'Sin nota y sin ayudas: tu primera respuesta nos dice cómo acompañarte. No se muestran soluciones hasta terminar los cinco retos.' : 'Cinco retos equivalentes a los del inicio, con otra semana de datos simulados. Sin ayudas hasta terminar.'} wide>
      <div className="flex gap-2 items-center" role="list" aria-label="Progreso de los retos">
        {tasks.map((k, i) => (
          <span key={k.kind} role="listitem" className={`flex-1 h-2 rounded ${rec[k.kind]?.answered ? 'bg-[#7ee08a]' : i === idx ? 'bg-[#E8B763]' : 'bg-white/20'}`} aria-label={`Reto ${i + 1} ${rec[k.kind]?.answered ? 'respondido' : i === idx ? 'actual' : 'pendiente'}`} />
        ))}
      </div>
      {t ? (
        <>
          <div>
            <h3 className="text-lg font-bold">Reto {idx + 1} de {tasks.length} · {t.title}</h3>
            <p>{t.prompt}</p>
          </div>
          {t.kind === 'compare' && <CompareTask key={`${phase}${idx}`} t={t} disabled={false} onChange={setAns} />}
          {t.kind === 'locate' && <LocateTask key={`${phase}${idx}`} t={t} disabled={false} onChange={setAns} />}
          {t.kind === 'rate' && <RateTask key={`${phase}${idx}`} t={t} disabled={false} onChange={setAns} />}
          {t.kind === 'interval' && <GraphSelect t={t} mode="interval" selInterval={itv} selDays={[]} onInterval={setItv} onDay={() => undefined} disabled={false} />}
          {t.kind === 'conclusion' && (
            <>
              <GraphSelect t={t} mode="days" selInterval={null} selDays={ev} onInterval={() => undefined} onDay={(i) => setEv((e) => (e.includes(i) ? e.filter((x) => x !== i) : [...e, i]))} disabled={false} />
              <fieldset className="space-y-2">
                <legend className="font-semibold">¿Qué conclusión respaldan los datos?</legend>
                {t.statements!.map((s, i) => (
                  <label key={i} className={`flex gap-3 items-start rounded-lg border-2 p-3 min-h-[48px] cursor-pointer ${stmt === i ? 'border-[#E8B763] bg-[#E8B763]/15' : 'border-white/25 bg-white/5'}`}>
                    <input type="radio" name="concl" className="mt-1 w-5 h-5 accent-[#E8B763]" checked={stmt === i} onChange={() => setStmt(i)} /><span>{s.text}</span>
                  </label>
                ))}
              </fieldset>
            </>
          )}
          <div className="flex gap-2 flex-wrap items-center">
            <Btn kind="primary" disabled={!ready} onClick={submit}>{idx === tasks.length - 1 ? 'Registrar y terminar' : 'Registrar y continuar'} <Icon name="right" size={16} /></Btn>
            <span className="text-sm text-[#F3EEE0]/75">{answeredCount}/{tasks.length} respondidos · tu primera respuesta es la que cuenta; no hay pistas ni correcciones todavía.</span>
          </div>
        </>
      ) : (
        <Summary phase={phase} />
      )}
    </Shell>
  );
}
const lvlColor: Record<Level, string> = { apoyo: 'bg-[#ff9a6a] text-[#3a1204]', desarrollo: 'bg-[#E8B763] text-[#122D30]', seguro: 'bg-[#7ee08a] text-[#0d2a14]' };

export function Summary({ phase }: { phase: Phase }) {
  const p = useStore((s) => s.progress);
  const rec = p.diag[phase];
  const tasks = buildPhase(phase);
  const pre = p.diag.pre;
  return (
    <div className="space-y-3">
      <h3 className="text-lg font-bold">{phase === 'pre' ? 'Tu punto de partida · ahora sí, las soluciones' : 'Verificación final y comparación con el inicio'}</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead><tr className="border-b border-white/30"><th className="py-1 pr-2">Reto</th><th>Primera respuesta</th><th>¿Acierto?</th><th>Intentos</th><th>Pistas</th><th>Apoyo sugerido</th></tr></thead>
          <tbody>
            {tasks.map((t, i) => {
              const r = rec[t.kind];
              const lv = levelOf(r);
              return (
                <Fragment key={t.kind}>
                <tr className="border-b border-white/10 align-top">
                  <td className="py-1 pr-2">{i + 1}. {t.title}</td>
                  <td className="pr-2">{r?.firstAnswer ?? '—'}</td>
                  <td>{r ? (r.firstCorrect ? 'Sí' : 'No') : '—'}</td>
                  <td>{r?.attempts ?? 0}</td><td>{r?.hints ?? 0}</td>
                  <td>{lv ? <span className={`px-2 py-0.5 rounded text-xs font-bold ${lvlColor[lv]}`}>{LEVEL_LABEL[lv]}</span> : '—'}</td>
                </tr>
                {r?.answered && (
                  <tr className="border-b border-white/10 bg-black/20"><td colSpan={6} className="py-1.5 px-2 text-xs">
                    <strong>Respuesta esperada:</strong> {correctText(t)}. <strong>Por qué:</strong> {t.explain}
                  </td></tr>
                )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {phase === 'post' && (
        <div className="rounded-xl bg-black/25 p-3 text-sm space-y-1">
          <strong>Comparación con el diagnóstico inicial (misma estructura, otros datos):</strong>
          <ul className="list-disc pl-5">
            {tasks.map((t) => {
              const a = levelOf(pre[t.kind]);
              const b = levelOf(rec[t.kind]);
              return <li key={t.kind}>{t.title}: {a ? LEVEL_LABEL[a] : 'sin diagnóstico previo'} → {b ? LEVEL_LABEL[b] : '—'}</li>;
            })}
          </ul>
        </div>
      )}
      <p className="text-sm text-[#F3EEE0]/80">
        {phase === 'pre'
          ? 'Esto describe cómo empezaste, no tu capacidad ni una calificación. SINU-01 usará estos resultados para decidir cuántos ejemplos darte en cada habilidad.'
          : 'Dos mediciones breves no demuestran por sí solas que se adquirió una competencia: son evidencia para reflexionar y para conversar con tu docente.'}
      </p>
      {phase === 'pre' && !!tasks.length && rec.compare?.afterInstruction && <p className="text-sm text-[#E8B763]">Nota: parte del diagnóstico se hizo después de usar instrumentos de enseñanza, por lo que puede reflejar lo ya practicado.</p>}
    </div>
  );
}
void TASK_KINDS;
