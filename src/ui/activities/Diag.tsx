import { useMemo, useRef, useState } from 'react';
import { DAYS, DAYS_SHORT, fmtM, describeGraph, intervalName } from '../../data/riverData';
import {
  LEVEL_LABEL, SKILL_NAMES, TASK_KINDS, buildPhase, checkAnswer, describeAnswer, levelOf, phaseLevels,
  type Level, type Phase, type TaskRecord, type TaskSpec,
} from '../../data/assessment';
import { getState, markDone, patchProgress, say, useStore, type Progress } from '../../core/state';
import { audio } from '../../audio/audio';
import { Btn, Icon, Shell } from '../components';

type Ans = { value?: number; interval?: number; statement?: number; evidence?: number[] };

const HINT: Record<string, string> = {
  compare: 'Alinea mentalmente los dos niveles con la regla: la diferencia es lo que sobra en el depósito más alto.',
  locate: 'Primero busca la columna del día; después sube hasta la altura del valor en el eje vertical.',
  interval: 'Fíjate en los tramos donde la línea baja y compara cuánto baja cada uno.',
  conclusion: 'Una conclusión válida se puede comprobar con un dato concreto (día y valor) de la gráfica.',
};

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

/* ---------------------------------- registro ---------------------------------- */
const taught = (p: Progress) => ['s1_sensor', 's1_ruler', 's1_records', 's1_terminal', 's2_axes'].some((id) => (p.items[id]?.checks ?? 0) > 0);

function register(phase: Phase, t: TaskSpec, ans: Ans, hints: number, evidence?: number[]) {
  const ok = checkAnswer(t, ans);
  patchProgress((p) => {
    const cur = p.diag[phase][t.kind];
    const rec: TaskRecord = cur
      ? { ...cur }
      : { firstAnswer: describeAnswer(t, ans), firstCorrect: ok, attempts: 0, correct: false, hints: 0, evidence, afterInstruction: phase === 'pre' ? taught(p) : undefined };
    rec.attempts += 1;
    rec.hints = Math.max(rec.hints, hints);
    if (ok) rec.correct = true;
    return { diag: { ...p.diag, [phase]: { ...p.diag[phase], [t.kind]: rec } } };
  });
  return ok;
}
function giveUp(phase: Phase, t: TaskSpec) {
  patchProgress((p) => {
    const cur = p.diag[phase][t.kind];
    if (!cur) return {};
    return { diag: { ...p.diag, [phase]: { ...p.diag[phase], [t.kind]: { ...cur, correct: true, assisted: true } } } };
  });
}

export function DiagPanel({ phase }: { phase: Phase }) {
  const p = useStore((s) => s.progress);
  const tasks = useMemo(() => buildPhase(phase), [phase]);
  const rec = p.diag[phase];
  const first = Math.max(0, tasks.findIndex((t) => !rec[t.kind]?.correct));
  const allDone = tasks.every((t) => rec[t.kind]?.correct);
  const [idx, setIdx] = useState(allDone ? tasks.length : first);
  const [ans, setAns] = useState<Ans>({});
  const [hints, setHints] = useState(0);
  const [ev, setEv] = useState<number[]>([]);
  const [stmt, setStmt] = useState<number | null>(null);
  const [itv, setItv] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const itemId = phase === 'pre' ? 's1_diag' : 's6_post';
  const t = tasks[idx];
  const r = t ? rec[t.kind] : undefined;
  const attempted = !!r;
  const solved = !!r?.correct;

  const current = (): Ans => {
    if (!t) return {};
    if (t.kind === 'interval') return { interval: itv ?? undefined };
    if (t.kind === 'conclusion') return { statement: stmt ?? undefined, evidence: ev };
    return ans;
  };
  const ready = !!t && (t.kind === 'interval' ? itv !== null : t.kind === 'conclusion' ? stmt !== null && ev.length > 0 : ans.value !== undefined);

  const submit = () => {
    if (!t) return;
    const a = current();
    const ok = register(phase, t, a, hints, a.evidence);
    audio.sfx(ok ? 'ok' : 'click');
    const txt = ok
      ? `Respuesta registrada. ${t.explain}`
      : `Tu respuesta quedó registrada como punto de partida; no pasa nada. ${t.explain} Puedes intentarlo otra vez.`;
    setMsg({ ok, text: txt });
    say(txt, { topic: 'diag', priority: 2, key: `diag:${phase}:${t.kind}:${r?.attempts ?? 0}`, cooldown: 0 });
  };
  const goNext = () => {
    const n = idx + 1;
    setMsg(null); setAns({}); setHints(0); setEv([]); setStmt(null); setItv(null);
    if (n >= tasks.length) {
      setIdx(tasks.length);
      markDone(itemId);
      audio.sfx('medal');
      const lv = phaseLevels(getRec());
      const need = Object.entries(lv).filter(([, v]) => v === 'apoyo').map(([k]) => SKILL_NAMES[k as keyof typeof SKILL_NAMES].toLowerCase());
      const ok = Object.entries(lv).filter(([, v]) => v === 'seguro').map(([k]) => SKILL_NAMES[k as keyof typeof SKILL_NAMES].toLowerCase());
      say(phase === 'pre'
        ? `Gracias. Este es tu punto de partida, no una nota. ${need.length ? `Te daré más ejemplos en: ${need.join(', ')}.` : ''} ${ok.length ? `Iré más rápido en: ${ok.join(', ')}.` : ''} Ahora exploremos los instrumentos de la base.`
        : 'Verificación final completada. Compara con tu punto de partida en el informe.', { topic: 'diag', priority: 2 });
    } else setIdx(n);
  };
  const getRec = () => getState().progress.diag[phase];
  return (
    <Shell title={phase === 'pre' ? 'Terminal de diagnóstico · punto de partida' : 'Verificación final · retos equivalentes'}
      subtitle={phase === 'pre' ? 'Sin nota: tu primera respuesta nos ayuda a saber cómo acompañarte. SINU-01 adaptará sus pistas.' : 'Cuatro retos equivalentes a los del inicio con otra semana de datos simulados.'} wide>
      <div className="flex gap-2 items-center" role="list" aria-label="Progreso de los cuatro retos">
        {tasks.map((k, i) => (
          <span key={k.kind} role="listitem" className={`flex-1 h-2 rounded ${rec[k.kind]?.correct ? 'bg-[#7ee08a]' : i === idx ? 'bg-[#E8B763]' : 'bg-white/20'}`} aria-label={`Reto ${i + 1} ${rec[k.kind]?.correct ? 'completado' : i === idx ? 'actual' : 'pendiente'}`} />
        ))}
      </div>
      {t ? (
        <>
          <div>
            <h3 className="text-lg font-bold">Reto {idx + 1} de 4 · {t.title}</h3>
            <p>{t.prompt}</p>
          </div>
          {t.kind === 'compare' && <CompareTask key={idx} t={t} disabled={solved} onChange={setAns} />}
          {t.kind === 'locate' && <LocateTask key={idx} t={t} disabled={solved} onChange={setAns} />}
          {t.kind === 'interval' && <GraphSelect t={t} mode="interval" selInterval={itv} selDays={[]} onInterval={(i) => !solved && setItv(i)} onDay={() => undefined} disabled={solved} />}
          {t.kind === 'conclusion' && (
            <>
              <GraphSelect t={t} mode="days" selInterval={null} selDays={ev} onInterval={() => undefined} onDay={(i) => !solved && setEv((e) => (e.includes(i) ? e.filter((x) => x !== i) : [...e, i]))} disabled={solved} />
              <fieldset className="space-y-2" disabled={solved}>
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
            {!solved && <Btn kind="primary" disabled={!ready} onClick={submit}>Registrar respuesta</Btn>}
            {!solved && <Btn onClick={() => { setHints((h) => Math.min(1, h + 1)); setMsg({ ok: false, text: HINT[t.kind] }); say(HINT[t.kind], { topic: 'diag', priority: 1 }); }}><Icon name="bulb" /> Pista</Btn>}
            {attempted && !solved && (r!.attempts >= 2) && <Btn onClick={() => { giveUp(phase, t); say('Está bien: la solución quedó explicada. Avancemos.', { topic: 'diag', priority: 1 }); }}>Ver la solución y continuar</Btn>}
            {solved && <Btn kind="primary" onClick={goNext}>{idx === tasks.length - 1 ? 'Ver mi resumen' : 'Siguiente reto'} <Icon name="right" size={16} /></Btn>}
          </div>
          {msg && <div role="status" className={`rounded-xl border-2 p-3 ${msg.ok ? 'border-[#7ee08a] bg-[#1d4a2a]/40' : 'border-[#E8B763]/60 bg-[#E8B763]/10'}`}>{msg.text}</div>}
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
      <h3 className="text-lg font-bold">{phase === 'pre' ? 'Tu punto de partida' : 'Verificación final y comparación con el inicio'}</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead><tr className="border-b border-white/30"><th className="py-1 pr-2">Reto</th><th>Primera respuesta</th><th>¿Primer intento?</th><th>Intentos</th><th>Pistas</th><th>Apoyo sugerido</th></tr></thead>
          <tbody>
            {tasks.map((t, i) => {
              const r = rec[t.kind];
              const lv = levelOf(r);
              return (
                <tr key={t.kind} className="border-b border-white/10 align-top">
                  <td className="py-1 pr-2">{i + 1}. {t.title}</td>
                  <td className="pr-2">{r?.firstAnswer ?? '—'}</td>
                  <td>{r ? (r.firstCorrect ? 'Sí' : 'Aún no') : '—'}</td>
                  <td>{r?.attempts ?? 0}</td><td>{r?.hints ?? 0}</td>
                  <td>{lv ? <span className={`px-2 py-0.5 rounded text-xs font-bold ${lvlColor[lv]}`}>{LEVEL_LABEL[lv]}</span> : '—'}</td>
                </tr>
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
void TASK_KINDS; void intervalName;
