import { useEffect, useMemo, useState } from 'react';
import { DAYS, DAYS_SHORT, EXPERIMENTS, OFFICIAL_CM, SLIDER_MAX, SLIDER_MIN, SLIDER_STEP, computeStats, fmtM, intervalName, officialLevels, variations } from '../../data/riverData';
import { closePanel, logS4, markDone, patchProgress, recordCheck, say, useStore } from '../../core/state';
import { TracerSim } from '../Tracer';
import { dataPlan } from '../../data/tracer';
import { audio } from '../../audio/audio';
import { Btn, Choice, Feedback, Hints, Icon, LineGraph, Shell, StatsTable } from '../components';
import { game } from '../../game/session';
import { setMech, useFocus, useMech } from '../../core/mech';
import { stepValves } from '../../core/lab';

/** Lo que muestran HOY los datos experimentales (evidencia para contrastar una predicción). */
export function resultText(levels: readonly number[]): string {
  const v = variations(levels);
  const st = computeStats(levels);
  const signs = v.map((x, i) => `${DAYS_SHORT[i]}→${DAYS_SHORT[i + 1]} ${fmtM(x, { sign: true, unit: false })}`).join(' · ');
  return `Variaciones (m): ${signs}. Máximo ${fmtM(st.max)} (${st.maxIdx.map((i) => DAYS_SHORT[i]).join(' y ')}), mínimo ${fmtM(st.min)}, rango ${fmtM(st.range)}, variación neta ${fmtM(st.net, { sign: true })}.`;
}

export function LabPanel({ focus }: { focus: number | null }) {
  const p = useStore((s) => s.progress);
  const m = useMech('s4', { active: false, locked: false, sel: 0, inflow: Array(7).fill(false), drain: Array(7).fill(false) });
  const levels = p.exp;
  const [sel, setSel] = useState<number | null>(null);
  const [pickPred, setPickPred] = useState<number | null>(null);
  const [expl, setExpl] = useState('');
  const plan = useMemo(() => dataPlan(levels, 's4', 'Circuito experimental (datos simulados)'), [levels.join(',')]);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Elige un experimento guiado o explora libremente. Gira las válvulas y los reguladores de los depósitos (en el panel o directamente en el escenario). Estos son datos EXPERIMENTALES: los oficiales no se modifican.' });
  const ex = sel !== null ? EXPERIMENTS[sel] : null;
  const predicted = ex ? p.expPred[ex.id] !== undefined : true;
  const exDone = ex ? !!p.items[ex.id]?.done : false;
  const locked = ex !== null && !predicted;
  useFocus(3, 'lab');
  useEffect(() => {
    setMech('s4', { active: true, inflow: Array(7).fill(false), drain: Array(7).fill(false), sel: focus ?? 0 });
    // sin escenario 3D (modo accesible) la física de las válvulas corre aquí
    const id = !game ? window.setInterval(() => stepValves(0.05), 50) : undefined;
    return () => { if (id) window.clearInterval(id); setMech('s4', { active: false, inflow: Array(7).fill(false), drain: Array(7).fill(false) }); };
  }, [focus]);
  useEffect(() => { setMech('s4', { locked }); }, [locked]);
  const setLevel = (i: number, v: number) => patchProgress((pr) => ({ exp: pr.exp.map((x, k) => (k === i ? Math.max(SLIDER_MIN, Math.min(SLIDER_MAX, v)) : x)) }));
  const toggle = (kind: 'inflow' | 'drain', i: number) => {
    const arr: boolean[] = [...(m[kind] ?? Array(7).fill(false))];
    arr[i] = !arr[i];
    setMech('s4', { [kind]: arr, sel: i });
    audio.sfx('click');
  };
  const restore = () => {
    patchProgress(() => ({ exp: officialLevels() }));
    setMech('s4', { inflow: Array(7).fill(false), drain: Array(7).fill(false) });
    audio.sfx('click');
    setFb({ ok: null, text: 'Datos experimentales restaurados a los valores originales del ejercicio.' });
  };
  const confirmPred = () => {
    if (!ex || pickPred === null) return;
    patchProgress((pr) => ({ expPred: { ...pr.expPred, [ex.id]: pickPred }, expPredOk: { ...pr.expPredOk, [ex.id]: pickPred === ex.correct } }));
    setFb({ ok: null, text: 'Predicción registrada (no te digo todavía si es correcta). Ahora experimenta: abre válvulas, gira reguladores y observa depósitos, gráfica, tabla y riel experimental.' });
  };
  const verify = () => {
    if (!ex) return;
    const ok = ex.check(levels);
    recordCheck(ex.id, ok);
    audio.sfx(ok ? 'ok' : 'err');
    const predOk = p.expPredOk[ex.id];
    const predText = ex.options[p.expPred[ex.id]];
    logS4({ ex: ex.id, title: ex.title, pred: p.expPred[ex.id] ?? null, predText: predText ?? '(sin predicción)', predOk: predOk ?? null, values: [...levels], result: `${ok ? 'Condición cumplida' : 'Condición aún no cumplida'}. ${resultText(levels)}`, explanation: expl.trim(), at: Date.now() });
    if (ok) {
      markDone(ex.id);
      setFb({
        ok,
        text: `¡Lo lograste! ${predOk ? 'Tu predicción fue correcta.' : `Tu predicción («${predText}») no se sostuvo: lo que acabas de construir la contradice.`} Lo que mostró tu experimento — ${resultText(levels)} ${ex.explain}`,
      });
      say(`Experimento completado: ${ex.title}. ${predOk ? 'Tu predicción era correcta.' : 'Tu predicción no coincidió con lo observado, y justamente por eso experimentar sirve.'}`, { topic: 'lab', priority: 2 });
    } else setFb({ ok, text: `Todavía no se cumple la condición. Ahora mismo — ${resultText(levels)} Compara con la meta del experimento y ajusta válvulas o reguladores.` });
  };
  const doneCount = EXPERIMENTS.filter((e) => p.items[e.id]?.done).length;
  return (
    <Shell title="Laboratorio hidrológico" subtitle="Válvulas y reguladores: simulación matemática, no un modelo físico del río" dock>
      <div className="space-y-2">
        <h3 className="font-bold text-[#E8B763]">Experimentos ({doneCount}/5)</h3>
        <div className="grid grid-cols-1 gap-1.5">
          {EXPERIMENTS.map((e, i) => (
            <button key={e.id} type="button" onClick={() => { setSel(i); setPickPred(null); setFb({ ok: null, text: e.goal }); }} aria-pressed={sel === i}
              className={`w-full text-left min-h-[44px] px-3 py-1.5 rounded-lg border-2 text-sm ${sel === i ? 'border-[#E8B763] bg-[#E8B763]/20' : 'border-white/25 bg-white/5'}`}>
              <span className="mr-2">{p.items[e.id]?.done ? '✓' : `${i + 1}.`}</span>{e.title}
            </button>
          ))}
          <button type="button" onClick={() => { setSel(null); setFb({ ok: null, text: 'Exploración libre: modifica cualquier depósito.' }); }} aria-pressed={sel === null}
            className={`w-full text-left min-h-[44px] px-3 py-1.5 rounded-lg border-2 text-sm ${sel === null ? 'border-[#50C8C3] bg-[#50C8C3]/15' : 'border-white/25 bg-white/5'}`}>Explorar libremente</button>
        </div>
      </div>
      {ex && (
        <div className="rounded-xl bg-black/25 p-3 space-y-2">
          <h3 className="font-bold">{ex.title}</h3>
          <p className="text-sm">{ex.goal}</p>
          {!predicted ? (
            <>
              <Choice value={pickPred} onChange={setPickPred} label={`Predicción: ${ex.predictionQ}`} options={ex.options.map((o, i) => ({ v: i, label: o }))} />
              <Btn kind="primary" disabled={pickPred === null} onClick={confirmPred}>Confirmar predicción</Btn>
              <p className="text-xs text-[#F3EEE0]/75">Puedes equivocarte: la idea es comprobarlo experimentando.</p>
            </>
          ) : (
            <p className="text-sm">Tu predicción: <em>{ex.options[p.expPred[ex.id]]}</em> {exDone ? `— ${p.expPredOk[ex.id] ? 'acertaste' : 'no coincidió con el experimento'}` : '(se contrastará con tu experimento)'}</p>
          )}
        </div>
      )}
      {ex && predicted && (
        <label className="block text-sm">Explica con tus palabras qué observaste y por qué (se guarda en la bitácora; no se califica automáticamente)
          <textarea value={expl} onChange={(e) => setExpl(e.target.value)} maxLength={400} rows={3} className="mt-1 w-full rounded-xl bg-[#071b1d] border-2 border-white/25 p-2 text-[16px] outline-none" placeholder="Predije… y observé… porque…" />
        </label>
      )}
      <div className="rounded-xl bg-black/20 p-3 space-y-2" aria-label="Válvulas y reguladores de nivel">
        <h3 className="font-bold">Válvulas y reguladores{locked && <span className="text-[#ff9a6a] font-normal text-sm"> · primero registra tu predicción</span>}</h3>
        <p className="text-xs text-[#F3EEE0]/75">Entrada abierta: +0,1 m cada ¼ de segundo. Desagüe abierto: −0,1 m. Con las dos abiertas se compensan. También puedes tocar las válvulas y los botones +/− en el escenario.</p>
        {DAYS.map((d, i) => (
          <div key={d} className={`rounded-lg px-1.5 py-1 space-y-1 ${(focus === i || m.sel === i) ? 'bg-[#E8B763]/15' : ''}`}>
            <div className="flex items-center gap-1.5">
              <label htmlFor={`reg${i}`} className="w-10 text-sm font-semibold">{d.slice(0, 3)}</label>
              <Btn disabled={locked} className="!px-2 !min-h-[36px]" onClick={() => setLevel(i, levels[i] - SLIDER_STEP)} title={`Bajar ${d}`}><Icon name="minus" size={16} /></Btn>
              <input id={`reg${i}`} type="range" disabled={locked} min={SLIDER_MIN} max={SLIDER_MAX} step={SLIDER_STEP} value={levels[i]} onChange={(e) => setLevel(i, Number(e.target.value))} className="flex-1 h-7 accent-[#50C8C3]" aria-valuetext={fmtM(levels[i])} />
              <Btn disabled={locked} className="!px-2 !min-h-[36px]" onClick={() => setLevel(i, levels[i] + SLIDER_STEP)} title={`Subir ${d}`}><Icon name="plus" size={16} /></Btn>
              <output className="w-12 text-right font-bold tabular-nums text-sm">{fmtM(levels[i], { unit: false })}</output>
            </div>
            <div className="flex gap-1.5 pl-11">
              <button type="button" disabled={locked} aria-pressed={!!m.inflow?.[i]} onClick={() => toggle('inflow', i)} className={`min-h-[34px] px-2 rounded-md border-2 text-xs font-semibold disabled:opacity-40 ${m.inflow?.[i] ? 'border-[#50C8C3] bg-[#50C8C3]/30' : 'border-white/25 bg-white/5'}`}>Entrada {m.inflow?.[i] ? 'abierta' : 'cerrada'}</button>
              <button type="button" disabled={locked} aria-pressed={!!m.drain?.[i]} onClick={() => toggle('drain', i)} className={`min-h-[34px] px-2 rounded-md border-2 text-xs font-semibold disabled:opacity-40 ${m.drain?.[i] ? 'border-[#ff9a6a] bg-[#ff9a6a]/30' : 'border-white/25 bg-white/5'}`}>Desagüe {m.drain?.[i] ? 'abierto' : 'cerrado'}</button>
            </div>
          </div>
        ))}
      </div>
      <div className="space-y-2">
        <LineGraph levels={levels} yMin={100} yMax={500} yStep={50} showVars compact title="Gráfica experimental (se actualiza al instante)">
          {({ sx, sy }) => (
            <polyline fill="none" stroke="#ffffff" strokeOpacity={0.35} strokeDasharray="3 6" strokeWidth={2} points={OFFICIAL_CM.map((v, i) => `${sx(i)},${sy(v)}`).join(' ')} />
          )}
        </LineGraph>
        <p className="text-xs text-[#F3EEE0]/70">Línea punteada: datos oficiales de referencia (no modificables): {OFFICIAL_CM.map((v) => fmtM(v, { unit: false })).join(' · ')} m. Tramo de mayor cambio hoy: {intervalName(variations(levels).reduce((b, v, i, a) => (Math.abs(v) > Math.abs(a[b]) ? i : b), 0))}.</p>
        <StatsTable levels={levels} />
      </div>
      <details className="rounded-lg bg-black/20 p-2 text-sm">
        <summary className="cursor-pointer font-semibold min-h-[36px]">Trazador de funciones sobre tus datos experimentales (modo sin vehículo)</summary>
        <div className="mt-2"><TracerSim plan={plan} /></div>
      </details>
      <details className="rounded-lg bg-black/20 p-2 text-sm" open={p.s4Log.length > 0}>
        <summary className="cursor-pointer font-semibold min-h-[36px]">Bitácora del laboratorio ({p.s4Log.length}): predicciones, valores, resultados y explicaciones</summary>
        {p.s4Log.length === 0 ? <p className="mt-1 text-[#F3EEE0]/75">Aún no hay registros: se guardan al comprobar cada experimento.</p> : (
          <ul className="mt-1 space-y-1.5">{p.s4Log.map((e) => (
            <li key={e.ex} className="rounded bg-black/25 p-1.5"><strong>{e.title}</strong><br />Predicción: «{e.predText}» {e.predOk === null ? '' : e.predOk ? '(coincidió)' : '(no coincidió)'}<br />Valores (m): {e.values.map((v) => fmtM(v, { unit: false })).join(' · ')}<br />Resultado: {e.result}<br />Tu explicación: {e.explanation || '(sin texto)'}</li>
          ))}</ul>
        )}
      </details>
      {ex && <Btn kind="primary" disabled={locked} onClick={verify}>Comprobar experimento</Btn>}
      <Feedback ok={fb.ok} text={fb.text} />
      <div className="flex gap-2 flex-wrap">
        <Btn onClick={restore}>Restaurar datos originales</Btn>
        {game ? <Btn kind="ok" onClick={() => { closePanel(); game?.startLabRide(); }}><Icon name="play" /> Recorrer circuito modificado</Btn> : <p className="text-xs text-[#F3EEE0]/75">Modo accesible 2D: el recorrido en la vagoneta de pruebas requiere el modo 3D; aquí tienes la gráfica, la tabla y las variaciones que lo describen.</p>}
      </div>
      {ex && <Hints key={ex.id} id={ex.id} hints={['Observa la tabla de resultados: cada propiedad se actualiza al mover un depósito.', ex.hint, 'Revisa las variaciones de cada tramo en la gráfica: signo ▲ aumenta, ▼ disminuye, = no cambia.']} />}
    </Shell>
  );
}
