import { useEffect, useState } from 'react';
import { CLAIM, DAYS, OFFICIAL_CM, fmtM, weekSummary } from '../../data/riverData';
import { LEVEL_LABEL } from '../../data/assessment';
import { TASK_KINDS } from '../../data/assessment';
import { getState, closePanel, computeReport, markDone, patchProgress, recordCheck, say, setState, useStore, GRADED, isDone, CHALLENGES, resetProgress, stationComplete } from '../../core/state';
import { audio } from '../../audio/audio';
import { Btn, Choice, Feedback, Hints, Icon, LineGraph, Shell } from '../components';
import { game } from '../../game/session';

export function ClaimPanel() {
  const done = useStore((s) => !!s.progress.items.s6_claim?.done);
  const [verdict, setVerdict] = useState<string | null>(null);
  const [ev, setEv] = useState<string[]>([]);
  const [concl, setConcl] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [fb, setFb] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: 'Analiza la afirmación usando la gráfica y las variaciones. Después elige la evidencia y construye tu conclusión.' });
  const evid = [
    { v: 'net', ok: true, label: 'El domingo (2,7 m) fue 0,3 m mayor que el lunes (2,4 m): hubo un aumento neto de 0,3 m.' },
    { v: 'dec', ok: true, label: 'Hubo tres intervalos con disminución: miércoles→jueves, viernes→sábado y sábado→domingo.' },
    { v: 'all', ok: true, label: 'La tendencia depende de todos los intervalos, no solo de comparar el primer y el último día.' },
    { v: 'nodec', ok: false, label: 'El nivel nunca disminuyó durante la semana.' },
    { v: 'two', ok: false, label: 'Comparar solo lunes y domingo basta para describir toda la semana.' },
    { v: 'sun', ok: false, label: 'El nivel máximo se registró el domingo.' },
  ];
  const checkVerdict = () => {
    const ok = verdict === 'incorrecta';
    recordCheck('s6_claim', ok);
    audio.sfx(ok ? 'ok' : 'err');
    setFb({ ok, text: ok ? 'Buena decisión: la afirmación no está respaldada por todos los datos. Ahora justifica con evidencia.' : 'Revisa los tramos de la gráfica: ¿el nivel subió en todos?' });
    if (ok) setStep(1);
  };
  const checkEv = () => {
    const ok = evid.every((e) => e.ok === ev.includes(e.v));
    recordCheck('s6_claim', ok);
    audio.sfx(ok ? 'ok' : 'err');
    setFb({ ok, text: ok ? 'Evidencia correcta: reconoces el aumento neto y también las disminuciones intermedias.' : 'Elige solo afirmaciones verdaderas que se relacionen con la conclusión. Revisa los intervalos de la gráfica.' });
    if (ok) setStep(2);
  };
  const checkConcl = () => {
    const ok = concl === 'c';
    recordCheck('s6_claim', ok);
    audio.sfx(ok ? 'ok' : 'err');
    if (ok) {
      patchProgress(() => ({ claim: { verdict: 'incorrecta', evidence: ev } }));
      markDone('s6_claim');
      setFb({ ok, text: 'Conclusión científica completa. Revisa tu informe final en la otra consola.' });
      say('Argumento validado. El observatorio se ilumina: entrega tu informe.');
    } else setFb({ ok, text: 'Tu conclusión debe reconocer el aumento neto de 0,3 m y también las tres disminuciones.' });
  };
  return (
    <Shell title="Consola de argumentación" subtitle="Argumentar con datos" wide>
      <blockquote className="rounded-xl border-l-4 border-[#E8B763] bg-black/25 p-3 text-lg italic">“{CLAIM}”</blockquote>
      <LineGraph levels={[...OFFICIAL_CM]} showVars compact title="Datos de la semana" />
      {step === 0 && (
        <div className="space-y-2">
          <Choice value={verdict} onChange={setVerdict} label="1 · ¿La afirmación es correcta?" options={[{ v: 'correcta', label: 'Es correcta' }, { v: 'incorrecta', label: 'Es incorrecta' }, { v: 'nose', label: 'No se puede saber' }]} />
          <Btn kind="primary" disabled={!verdict} onClick={checkVerdict}>Comprobar</Btn>
        </div>
      )}
      {step === 1 && (
        <div className="space-y-2">
          <h3 className="font-semibold">2 · Selecciona toda la evidencia que respalda tu decisión</h3>
          {evid.map((e) => (
            <label key={e.v} className="flex items-start gap-3 min-h-[44px] px-3 py-2 rounded-lg border-2 border-white/25 bg-white/5 cursor-pointer">
              <input type="checkbox" className="w-5 h-5 mt-1 accent-[#E8B763]" checked={ev.includes(e.v)} onChange={() => setEv(ev.includes(e.v) ? ev.filter((x) => x !== e.v) : [...ev, e.v])} />{e.label}
            </label>
          ))}
          <Btn kind="primary" disabled={!ev.length} onClick={checkEv}>Comprobar evidencia</Btn>
        </div>
      )}
      {step === 2 && (
        <div className="space-y-2">
          <Choice value={concl} onChange={setConcl} label="3 · Elige la conclusión mejor argumentada" options={[
            { v: 'a', label: 'La afirmación es correcta porque el domingo fue mayor que el lunes.' },
            { v: 'b', label: 'La afirmación es incorrecta porque el nivel siempre bajó.' },
            { v: 'c', label: 'La afirmación es incorrecta: hubo un aumento neto de 0,3 m, pero también tres intervalos de disminución, por lo que no fue creciente toda la semana.' },
          ]} />
          <Btn kind="primary" disabled={!concl} onClick={checkConcl}>Validar conclusión</Btn>
        </div>
      )}
      <Feedback ok={fb.ok} text={fb.text} />
      {done && <p className="text-[#7ee08a] font-semibold">Argumentación completada.</p>}
      <Hints id="s6_claim" hints={['Una tendencia creciente toda la semana exigiría que cada intervalo fuera un aumento.', 'Cuenta los intervalos con variación negativa.', 'Domingo − lunes = +0,3 m solo describe el cambio neto, no los tramos intermedios.']} />
    </Shell>
  );
}

export function ReportBody({ compact = false }: { compact?: boolean }) {
  const p = useStore((s) => s.progress);
  const r = computeReport(p);
  const names: Record<string, string> = { s5_c1: 'Baliza de altura máxima', s5_c2: 'Sensor de nivel mínimo', s5_c3: 'Cambio de vía', s5_c4: 'Puente hidráulico', s5_c5: 'Calibración del núcleo' };
  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-black/30 p-3"><div className="text-2xl font-black text-[#E8B763]">{r.status}</div><div className="text-sm">Estado de la expedición</div></div>
        <div className="rounded-xl bg-black/30 p-3"><div className="text-3xl font-black text-[#50C8C3]">{r.firstTry.clean}/{r.firstTry.done}</div><div className="text-sm">Actividades cerradas sin error previo (precisión al primer intento)</div></div>
        <div className="rounded-xl bg-black/30 p-3"><div className="text-3xl font-black">{r.doneCount}/{r.total}</div><div className="text-sm">Actividades completadas · {r.retries} reintentos · {r.hints} pistas</div></div>
      </div>
      <p className="text-sm text-[#F3EEE0]/75">{r.statusNote} El porcentaje de intentos correctos no es lo mismo que dominar una habilidad.</p>
      <section className="rounded-xl bg-black/25 p-3 space-y-1" aria-label="Indicadores separados">
        <h3 className="font-bold text-[#E8B763]">Indicadores por separado (ninguno equivale por sí solo al dominio)</h3>
        <ul className="text-sm list-disc pl-5 space-y-0.5">
          <li><strong>Diagnóstico inicial</strong> (punto de partida, sin ayuda): {r.breakdown.diagnosticPre.done ? `${r.breakdown.diagnosticPre.firstCorrect}/${r.breakdown.diagnosticPre.total} retos acertados en la primera y única respuesta` : 'sin completar'}.</li>
          <li><strong>Precisión al primer intento</strong> en las actividades de práctica: {r.breakdown.firstAttemptPractice.clean}/{r.breakdown.firstAttemptPractice.done} cerradas sin error previo.</li>
          <li><strong>Respuestas incorrectas</strong>: {r.breakdown.incorrectAnswers} en total · <strong>actividades con reintento</strong>: {r.breakdown.activitiesRetried}.</li>
          <li><strong>Pistas utilizadas</strong>: {r.breakdown.hintsUsed}.</li>
          <li><strong>Desempeño final</strong> (verificación equivalente, sin ayuda): {r.breakdown.finalVerification.done ? `${r.breakdown.finalVerification.firstCorrect}/${r.breakdown.finalVerification.total} retos` : 'sin completar'}{r.breakdown.improved.length ? ` · avanzó en: ${r.breakdown.improved.join(', ')}` : ''}{r.breakdown.toReview.length ? ` · por repasar: ${r.breakdown.toReview.join(', ')}` : ''}.</li>
        </ul>
        <p className="text-xs text-[#F3EEE0]/75">Haber terminado una actividad tras varios intentos muestra perseverancia, no dominio: el dominio se lee en la verificación final y en la argumentación escrita, que queda disponible para revisión docente.</p>
      </section>
      <section>
        <h3 className="font-bold text-[#E8B763] mb-1">Diagnóstico inicial y verificación final</h3>
        {r.diag.rows.length === 0 ? <p className="text-sm">Aún no hay datos: completa el diagnóstico de la Base Sinú y la verificación del Observatorio.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm border-collapse">
            <thead><tr className="border-b border-white/30"><th className="py-1">Habilidad</th><th>Punto de partida</th><th>Verificación final</th><th>Lectura</th></tr></thead>
            <tbody>{r.diag.rows.map((x) => <tr key={x.skill} className="border-b border-white/10"><td className="py-1">{x.name}</td><td>{x.pre ? LEVEL_LABEL[x.pre] : '—'}</td><td>{x.post ? LEVEL_LABEL[x.post] : '—'}</td><td>{x.change}</td></tr>)}</tbody>
          </table></div>
        )}
        <p className="text-sm mt-1">Retos acertados al primer intento: diagnóstico <strong>{r.diag.preDone ? `${r.diag.preFirst}/${TASK_KINDS.length}` : '—'}</strong> · verificación final <strong>{r.diag.postDone ? `${r.diag.postFirst}/${TASK_KINDS.length}` : '—'}</strong>. Son evidencia de una sesión, no una calificación.</p>
      </section>
      <section>
        <h3 className="font-bold text-[#E8B763] mb-1">Desafíos de calibración</h3>
        <table className="w-full text-left text-sm border-collapse">
          <thead><tr className="border-b border-white/30"><th className="py-1">Desafío</th><th>Estado</th><th>Primer intento</th><th>Reintentos</th><th>Pistas</th></tr></thead>
          <tbody>
            {CHALLENGES.map((id) => { const it = p.items[id]; return (
              <tr key={id} className="border-b border-white/10"><td className="py-1">{names[id]}</td><td>{it?.done ? 'Completado' : 'Pendiente'}</td><td>{it?.done ? (it.wrong === 0 ? 'Sí' : 'No') : '—'}</td><td>{it?.wrong ?? 0}</td><td>{it?.hints ?? 0}</td></tr>
            ); })}
          </tbody>
        </table>
        <p className="text-sm mt-1">Correctos al primer intento: <strong>{r.challengeFirstTry}/5</strong> · Reintentos totales: <strong>{r.retries}</strong> · Pistas usadas: <strong>{r.hints}</strong></p>
      </section>
      <section>
        <h3 className="font-bold text-[#E8B763] mb-1">Comprobaciones correctas por habilidad (descriptivo)</h3>
        <ul className="space-y-1.5">
          {r.skills.map((s) => (
            <li key={s.id} className="flex items-center gap-3">
              <div className="flex-1"><div className="text-sm">{s.name}</div><div className="h-2 rounded bg-white/15 overflow-hidden"><div className="h-full bg-[#50C8C3]" style={{ width: `${s.accuracy ?? 0}%` }} /></div></div>
              <span className="w-28 text-right text-sm">{s.accuracy === null ? 'sin datos' : `${s.accuracy}% de comprobaciones`}</span>
              {s.reinforce && <span className="text-xs px-2 py-0.5 rounded bg-[#ff9a6a] text-[#3a1204] font-bold">Reforzar</span>}
            </li>
          ))}
        </ul>
      </section>
      {!compact && (
        <section>
          <h3 className="font-bold text-[#E8B763] mb-1">Medallas</h3>
          <ul className="grid sm:grid-cols-2 gap-2">
            {r.medals.map((m) => (
              <li key={m.id} className={`flex gap-3 items-start rounded-lg p-2 border ${m.earned ? 'border-[#E8B763] bg-[#E8B763]/15' : 'border-white/15 opacity-60'}`}>
                <span className={m.earned ? 'text-[#E8B763]' : 'text-white/50'}><Icon name="medal" size={26} /></span>
                <div><strong>{m.name}</strong> <span className="text-xs">({m.earned ? 'obtenida' : 'pendiente'})</span><div className="text-sm text-[#F3EEE0]/80">{m.why}</div></div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="text-sm">
        <h3 className="font-bold text-[#E8B763] mb-1">Aspectos por reforzar</h3>
        {r.reinforce.length === 0 ? <p>{r.complete ? 'Ninguno según tus acciones registradas.' : 'Se calculará con tus acciones cuando completes las actividades.'}</p> : <ul className="list-disc pl-5">{r.reinforce.map((x) => <li key={x.skill}><strong>{x.name}</strong>: {x.reason}.</li>)}</ul>}
      </section>
    </div>
  );
}

export function ReportPanel() {
  const p = useStore((s) => s.progress);
  const ready = isDone(p, 's6_claim') && isDone(p, 's6_explain') && isDone(p, 's6_post');
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    const r = computeReport(getState().progress);
    say(`Este es tu informe. Completaste ${r.doneCount} de ${r.total} actividades, con ${r.retries} reintentos y ${r.hints} pistas. Estos indicadores describen tu sesión; no son una nota definitiva.`, { topic: 'report', key: 'report-open', cooldown: 60000 });
  }, []);
  const all = GRADED.every((id) => isDone(p, id));
  return (
    <Shell title="Informe científico final" subtitle="Aprendiendo a interpretar los niveles del río Sinú (datos simulados)" wide>
      <div className="rounded-xl bg-black/25 p-3 text-sm space-y-1">
        <p><strong>Resumen de la semana simulada (calculado de los datos):</strong> {weekSummary()}</p>
        <p>Estos datos son ficticios y no corresponden a mediciones reales del río Sinú.</p>
      </div>
      <ReportBody />
      <div className="flex gap-3 flex-wrap">
        {ready && !isDone(p, 's6_report') && <Btn kind="primary" onClick={() => { markDone('s6_report'); audio.sfx('medal'); say('¡Informe entregado! Expedición completada.'); }}>Entregar informe</Btn>}
        {isDone(p, 's6_report') && <span className="text-[#7ee08a] font-semibold self-center">Informe entregado{all ? ' · expedición completa' : ''}.</span>}
        <Btn onClick={() => { closePanel(); setState({ screen: 'map' }); }}>Repetir actividades (mapa)</Btn>
        <Btn kind="danger" onClick={() => setConfirm(true)}>Nueva expedición</Btn>
      </div>
      {confirm && (
        <div role="alertdialog" className="rounded-xl border-2 border-[#ff9a6a] bg-[#5a2a1a]/60 p-3 space-y-2">
          <p>Se borrará tu progreso guardado y empezarás desde la Base Sinú. ¿Continuar?</p>
          <div className="flex gap-2"><Btn kind="danger" onClick={() => { closePanel(); resetProgress(); game?.resetExpedition(); }}>Sí, nueva expedición</Btn><Btn onClick={() => setConfirm(false)}>Cancelar</Btn></div>
        </div>
      )}
      {!ready && <p className="text-[#ff9a6a]">Para entregar el informe completa la argumentación, tu explicación con evidencias y la verificación final. Mientras tanto ves tu avance real.</p>}
    </Shell>
  );
}
void DAYS; void fmtM; void stationComplete;
