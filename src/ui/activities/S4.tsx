import { useState } from 'react';
import { DAYS, EXPERIMENTS, OFFICIAL_CM, SLIDER_MAX, SLIDER_MIN, SLIDER_STEP, fmtM, officialLevels } from '../../data/riverData';
import { closePanel, markDone, patchProgress, recordCheck, say, useStore } from '../../core/state';
import { audio } from '../../audio/audio';
import { Btn, Choice, Feedback, Hints, Icon, LineGraph, Shell, StatsTable } from '../components';
import { game } from '../../game/game';

export function LabPanel({ focus }: { focus: number | null }) {
  const p = useStore((s) => s.progress);
  const levels = p.exp;
  const [sel, setSel] = useState<number | null>(null);
  const [pickPred, setPickPred] = useState<number | null>(null);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Elige un experimento guiado o explora libremente. Estos son datos EXPERIMENTALES: los oficiales no se modifican.' });
  const ex = sel !== null ? EXPERIMENTS[sel] : null;
  const predicted = ex ? p.expPred[ex.id] !== undefined : true;
  const exDone = ex ? !!p.items[ex.id]?.done : false;
  const setLevel = (i: number, v: number) => patchProgress((pr) => ({ exp: pr.exp.map((x, k) => (k === i ? Math.max(SLIDER_MIN, Math.min(SLIDER_MAX, v)) : x)) }));
  const restore = () => {
    patchProgress(() => ({ exp: officialLevels() }));
    audio.sfx('click');
    setFb({ ok: null, text: 'Datos experimentales restaurados a los valores originales del ejercicio.' });
  };
  const confirmPred = () => {
    if (!ex || pickPred === null) return;
    patchProgress((pr) => ({ expPred: { ...pr.expPred, [ex.id]: pickPred }, expPredOk: { ...pr.expPredOk, [ex.id]: pickPred === ex.correct } }));
    setFb({ ok: null, text: 'Predicción registrada. Ahora modifica los depósitos para comprobarla.' });
  };
  const verify = () => {
    if (!ex) return;
    const ok = ex.check(levels);
    recordCheck(ex.id, ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) {
      markDone(ex.id);
      const pr = p.expPredOk[ex.id];
      setFb({ ok, text: `¡Lo lograste! Tu predicción fue ${pr ? 'correcta' : 'incorrecta'}. ${ex.explain}` });
      say(`Experimento completado: ${ex.title}.`);
    } else setFb({ ok, text: 'Todavía no se cumple la condición. Observa la gráfica, las variaciones y la tabla de resultados, y ajusta los depósitos.' });
  };
  const doneCount = EXPERIMENTS.filter((e) => p.items[e.id]?.done).length;
  const locked = ex !== null && !predicted;
  return (
    <Shell title="Mesa holográfica · Laboratorio hidrológico" subtitle="Simulación matemática: no es un modelo físico del comportamiento del río" wide>
      <div className="grid lg:grid-cols-[250px_1fr] gap-4">
        <div className="space-y-2">
          <h3 className="font-bold text-[#E8B763]">Experimentos ({doneCount}/5)</h3>
          {EXPERIMENTS.map((e, i) => (
            <button key={e.id} type="button" onClick={() => { setSel(i); setPickPred(null); setFb({ ok: null, text: e.goal }); }} aria-pressed={sel === i}
              className={`w-full text-left min-h-[48px] px-3 py-2 rounded-lg border-2 ${sel === i ? 'border-[#E8B763] bg-[#E8B763]/20' : 'border-white/25 bg-white/5'}`}>
              <span className="mr-2">{p.items[e.id]?.done ? '✓' : `${i + 1}.`}</span>{e.title}
            </button>
          ))}
          <button type="button" onClick={() => { setSel(null); setFb({ ok: null, text: 'Exploración libre: modifica cualquier depósito.' }); }} aria-pressed={sel === null}
            className={`w-full text-left min-h-[48px] px-3 py-2 rounded-lg border-2 ${sel === null ? 'border-[#50C8C3] bg-[#50C8C3]/15' : 'border-white/25 bg-white/5'}`}>Explorar libremente</button>
          <Btn className="w-full" onClick={restore}>Restaurar datos originales</Btn>
          {game ? <Btn className="w-full" kind="ok" onClick={() => { closePanel(); game?.startLabRide(); }}><Icon name="play" /> Recorrer circuito modificado</Btn> : <p className="text-xs text-[#F3EEE0]/75">Modo accesible 2D: el recorrido en vagoneta no está disponible; usa la gráfica, las variaciones y la tabla de resultados, que contienen la misma información.</p>}
          <p className="text-xs text-[#F3EEE0]/70">Datos oficiales (no modificables): {OFFICIAL_CM.map((v) => fmtM(v, { unit: false })).join(' · ')} m</p>
        </div>
        <div className="space-y-3">
          {ex && (
            <div className="rounded-xl bg-black/25 p-3 space-y-2">
              <h3 className="font-bold">{ex.title}</h3>
              <p>{ex.goal}</p>
              {!predicted ? (
                <>
                  <Choice value={pickPred} onChange={setPickPred} label={`Predicción: ${ex.predictionQ}`} options={ex.options.map((o, i) => ({ v: i, label: o }))} />
                  <Btn kind="primary" disabled={pickPred === null} onClick={confirmPred}>Confirmar predicción</Btn>
                </>
              ) : (
                <p className="text-sm">Tu predicción: <em>{ex.options[p.expPred[ex.id]]}</em> {exDone ? `— ${p.expPredOk[ex.id] ? 'acertaste' : 'no coincidió'}` : '(se comprobará al terminar)'}</p>
              )}
            </div>
          )}
          <div className="grid xl:grid-cols-2 gap-3">
            <div className="rounded-xl bg-black/20 p-3 space-y-1.5" aria-label="Reguladores de nivel">
              <h3 className="font-bold">Reguladores (7 depósitos){locked && <span className="text-[#ff9a6a] font-normal text-sm"> · primero registra tu predicción</span>}</h3>
              {DAYS.map((d, i) => (
                <div key={d} className={`flex items-center gap-2 rounded-lg px-1 ${focus === i ? 'bg-[#E8B763]/15' : ''}`}>
                  <label htmlFor={`reg${i}`} className="w-20 text-sm font-semibold">{d.slice(0, 3)}</label>
                  <Btn disabled={locked} className="!px-2 !min-h-[40px]" onClick={() => setLevel(i, levels[i] - SLIDER_STEP)} title={`Bajar ${d}`}><Icon name="minus" size={16} /></Btn>
                  <input id={`reg${i}`} type="range" disabled={locked} min={SLIDER_MIN} max={SLIDER_MAX} step={SLIDER_STEP} value={levels[i]} onChange={(e) => setLevel(i, Number(e.target.value))} className="flex-1 h-8 accent-[#50C8C3]" aria-valuetext={fmtM(levels[i])} />
                  <Btn disabled={locked} className="!px-2 !min-h-[40px]" onClick={() => setLevel(i, levels[i] + SLIDER_STEP)} title={`Subir ${d}`}><Icon name="plus" size={16} /></Btn>
                  <output className="w-16 text-right font-bold tabular-nums">{fmtM(levels[i], { unit: false })}</output>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <LineGraph levels={levels} yMin={100} yMax={500} yStep={50} showVars compact title="Gráfica experimental">
                {({ sx, sy }) => (
                  <polyline fill="none" stroke="#ffffff" strokeOpacity={0.35} strokeDasharray="3 6" strokeWidth={2} points={OFFICIAL_CM.map((v, i) => `${sx(i)},${sy(v)}`).join(' ')} />
                )}
              </LineGraph>
              <p className="text-xs text-[#F3EEE0]/70">Línea punteada: datos oficiales de referencia.</p>
              <StatsTable levels={levels} />
            </div>
          </div>
          {ex && <Btn kind="primary" disabled={locked} onClick={verify}>Comprobar experimento</Btn>}
          <Feedback ok={fb.ok} text={fb.text} />
          {ex && <Hints key={ex.id} id={ex.id} hints={['Observa la tabla de resultados: cada propiedad se actualiza al mover un depósito.', ex.hint, 'Revisa las variaciones de cada tramo en la gráfica: signo ▲ aumenta, ▼ disminuye, ■ sin variación.']} />}
        </div>
      </div>
    </Shell>
  );
}
